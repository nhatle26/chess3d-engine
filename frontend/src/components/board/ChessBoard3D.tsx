"use client";

import { ContactShadows, OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  buildUciMove,
  findKingSquare,
  getLegalTargetsFromSquare,
  getPromotionOptions,
} from "@/components/board/ChessBoard2D";
import { type PromotionPiece, PromotionPicker } from "@/components/board/PromotionPicker";
import type { MoveClassification, TurnColor } from "@/types/game";

export type PieceKind = "p" | "n" | "b" | "r" | "q" | "k";

export interface BoardPiece {
  square: string;
  kind: PieceKind;
  color: TurnColor;
}

export interface ChessBoard3DProps {
  fen: string;
  turn?: TurnColor;
  boardOrientation?: TurnColor;
  isCheck?: boolean;
  lastMove?: string | null;
  suggestedMove?: string | null;
  moveClassification?: MoveClassification | null;
  legalMoves?: string[];
  theme?: "dark" | "light";
  immersive?: boolean;
  active?: boolean;
  showCoordinates?: boolean;
  cameraAngleStep?: number;
  disabled?: boolean;
  onMove: (uciMove: string) => void;
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

const MODEL_PATHS: Record<PieceKind, string> = {
  p: "/models/pawn.glb",
  r: "/models/rook.glb",
  n: "/models/knight.glb",
  b: "/models/bishop.glb",
  q: "/models/queen.glb",
  k: "/models/king.glb",
};

export function parseFenPieces(fen: string): BoardPiece[] {
  const placement = fen.split(" ")[0];
  if (!placement) {
    return [];
  }
  const ranks = placement.split("/");
  if (ranks.length !== 8) {
    return [];
  }

  const pieces: BoardPiece[] = [];
  for (let rankIndex = 0; rankIndex < 8; rankIndex += 1) {
    let fileIndex = 0;
    for (const ch of ranks[rankIndex]) {
      const emptyCount = Number(ch);
      if (Number.isInteger(emptyCount) && emptyCount >= 1 && emptyCount <= 8) {
        fileIndex += emptyCount;
      } else if (fileIndex < 8) {
        const lower = ch.toLowerCase();
        if (
          lower === "p" ||
          lower === "n" ||
          lower === "b" ||
          lower === "r" ||
          lower === "q" ||
          lower === "k"
        ) {
          pieces.push({
            square: `${FILES[fileIndex]}${8 - rankIndex}`,
            kind: lower,
            color: ch === ch.toUpperCase() ? "white" : "black",
          });
        }
        fileIndex += 1;
      }
    }
  }
  return pieces;
}

export function squareToWorldPosition(
  square: string,
  boardOrientation: TurnColor = "white",
): [number, number, number] {
  const file = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rank = Number(square[1]) - 1;
  if (file < 0 || rank < 0 || rank > 7) {
    return [0, 0, 0];
  }
  if (boardOrientation === "black") {
    return [3.5 - file, 0, rank - 3.5];
  }
  return [file - 3.5, 0, 3.5 - rank];
}

const WHITE_PIECE_MATERIAL = new THREE.MeshStandardMaterial({
  color: "#f6efe2",
  roughness: 0.25,
  metalness: 0.06,
});

const BLACK_PIECE_MATERIAL = new THREE.MeshStandardMaterial({
  color: "#574c46",
  roughness: 0.34,
  metalness: 0.08,
});

function StauntonPieceModel({
  piece,
  position,
  boardOrientation,
  onSelect,
}: {
  piece: BoardPiece;
  position: [number, number, number];
  boardOrientation: TurnColor;
  onSelect: () => void;
}) {
  const { scene } = useGLTF(MODEL_PATHS[piece.kind]);

  const clonedScene = useMemo(() => {
    const clone = scene.clone(true);
    const material = piece.color === "white" ? WHITE_PIECE_MATERIAL : BLACK_PIECE_MATERIAL;

    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.material = material;
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return clone;
  }, [scene, piece.color]);

  const yaw = useMemo(() => {
    if (piece.kind !== "n") {
      return 0;
    }
    // Face toward the opponent / own pawns (into the board):
    // white knights face -z (0), black knights face +z (Math.PI), flipped when board is black-oriented.
    const baseFacing = piece.color === "white" ? 0 : Math.PI;
    return boardOrientation === "black" ? baseFacing + Math.PI : baseFacing;
  }, [piece.kind, piece.color, boardOrientation]);

  return (
    <primitive
      object={clonedScene}
      position={[position[0], 0.06, position[2]]}
      rotation={[0, yaw, 0]}
      scale={[1.42, 1.42, 1.42]}
      onClick={(e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        onSelect();
      }}
    />
  );
}

function ViewerFollowingLight() {
  const lightRef = useRef<THREE.DirectionalLight | null>(null);
  const dirVec = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }) => {
    if (!lightRef.current) {
      return;
    }
    // Position key light behind and slightly right of the viewer's camera
    // so shadows always fall away from the user's viewing angle.
    dirVec.set(camera.position.x, 0, camera.position.z);
    if (dirVec.lengthSq() < 0.001) {
      dirVec.set(0, 0, 1);
    } else {
      dirVec.normalize();
    }
    const rightX = dirVec.z;
    const rightZ = -dirVec.x;
    lightRef.current.position.set(
      dirVec.x * 7 + rightX * 4,
      12,
      dirVec.z * 7 + rightZ * 4,
    );
  });

  return (
    <directionalLight
      ref={lightRef}
      position={[4, 12, 7]}
      intensity={1.75}
      color="#fff7ed"
      castShadow
      shadow-mapSize={[1024, 1024]}
      shadow-camera-left={-6}
      shadow-camera-right={6}
      shadow-camera-top={6}
      shadow-camera-bottom={-6}
      shadow-bias={-0.0005}
    />
  );
}

function CameraRig({
  cameraAngleStep,
}: {
  cameraAngleStep: number;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  useEffect(() => {
    const presets: [number, number, number][] = [
      [0, 9.4, 9.2],
      [9.2, 9.4, 0],
      [0, 9.4, -9.2],
      [-9.2, 9.4, 0],
    ];
    const targetPos = presets[cameraAngleStep % presets.length];
    camera.position.set(targetPos[0], targetPos[1], targetPos[2]);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, -0.35, 0.35);
      controlsRef.current.update();
    }
  }, [camera, cameraAngleStep]);

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={5.5}
      maxDistance={16}
      maxPolarAngle={Math.PI / 2.2}
    />
  );
}

function CoordinateLabel({
  text,
  position,
}: {
  text: string;
  position: [number, number, number];
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, 64, 64);
      ctx.font = "bold 36px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f5deb3";
      ctx.fillText(text, 32, 34);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, [text]);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[0.38, 0.38]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

const CLASSIFICATION_3D_BADGE: Record<
  MoveClassification,
  { symbol: string; bg: string; fg: string }
> = {
  brilliant: { symbol: "!!", bg: "#06b6d4", fg: "#0f172a" },
  great: { symbol: "!", bg: "#2563eb", fg: "#ffffff" },
  best: { symbol: "★", bg: "#059669", fg: "#ffffff" },
  good: { symbol: "✓", bg: "#0d9488", fg: "#ffffff" },
  inaccuracy: { symbol: "?!", bg: "#facc15", fg: "#0f172a" },
  mistake: { symbol: "?", bg: "#f97316", fg: "#ffffff" },
  blunder: { symbol: "??", bg: "#e11d48", fg: "#ffffff" },
};

function MoveClassificationBadge3D({
  classification,
  position,
}: {
  classification: MoveClassification;
  position: [number, number, number];
}) {
  const meta = CLASSIFICATION_3D_BADGE[classification];
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, 128, 128);
      ctx.beginPath();
      ctx.arc(64, 64, 54, 0, Math.PI * 2);
      ctx.fillStyle = meta.bg;
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();

      ctx.font = "900 54px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = meta.fg;
      ctx.fillText(meta.symbol, 64, 67);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, [meta.bg, meta.fg, meta.symbol]);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  return (
    <sprite position={position} scale={[0.48, 0.48, 1]}>
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  );
}

export function ChessBoard3D({
  fen,
  turn = "white",
  boardOrientation = "white",
  isCheck = false,
  lastMove = null,
  suggestedMove = null,
  moveClassification = null,
  legalMoves = [],
  theme = "dark",
  immersive = false,
  active = true,
  showCoordinates = true,
  cameraAngleStep = 0,
  disabled = false,
  onMove,
}: ChessBoard3DProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    options: PromotionPiece[];
  } | null>(null);

  const pieces = parseFenPieces(fen);
  const pieceMap = new Map<string, BoardPiece>(pieces.map((p) => [p.square, p]));
  const checkedKingSquare = isCheck ? findKingSquare(fen, turn) : null;
  const lastFrom = lastMove && lastMove.length >= 4 ? lastMove.slice(0, 2) : null;
  const lastTo = lastMove && lastMove.length >= 4 ? lastMove.slice(2, 4) : null;
  const sugFrom = suggestedMove && suggestedMove.length >= 4 ? suggestedMove.slice(0, 2) : null;
  const sugTo = suggestedMove && suggestedMove.length >= 4 ? suggestedMove.slice(2, 4) : null;
  const legalTargets = useMemo(
    () => (selectedSquare ? getLegalTargetsFromSquare(legalMoves, selectedSquare) : []),
    [legalMoves, selectedSquare],
  );
  const legalTargetSet = useMemo(() => new Set(legalTargets), [legalTargets]);

  const handleSquareClick = (square: string) => {
    if (disabled || pendingPromotion) {
      return;
    }
    const clickedPiece = pieceMap.get(square);

    if (!selectedSquare) {
      if (clickedPiece && clickedPiece.color === turn) {
        setSelectedSquare(square);
      }
      return;
    }

    if (selectedSquare === square) {
      setSelectedSquare(null);
      return;
    }

    if (clickedPiece && clickedPiece.color === turn) {
      setSelectedSquare(square);
      return;
    }

    const from = selectedSquare;
    setSelectedSquare(null);
    const promoOptions = getPromotionOptions(legalMoves, from, square);
    if (promoOptions.length > 0) {
      setPendingPromotion({ from, to: square, options: promoOptions });
      return;
    }

    onMove(buildUciMove(from, square));
  };

  const squares: string[] = [];
  for (let rank = 1; rank <= 8; rank += 1) {
    for (const file of FILES) {
      squares.push(`${file}${rank}`);
    }
  }

  const containerClass = immersive
    ? "relative h-full w-full overflow-hidden bg-transparent"
    : "relative aspect-square w-full max-w-[min(78vh,820px)] overflow-hidden rounded-xl border border-slate-300 bg-slate-200 shadow-2xl dark:border-slate-700/80 dark:bg-slate-700";

  const bgColor = theme === "light" ? "#e2e8f0" : "#0f172a";

  return (
    <div className={containerClass}>
      <Canvas
        shadows
        gl={{ alpha: true }}
        frameloop={active ? "always" : "never"}
        camera={{ position: [0, 9.4, 9.2], fov: 40 }}
      >
        {!immersive && <color attach="background" args={[bgColor]} />}
        <hemisphereLight args={["#ffffff", theme === "light" ? "#94a3b8" : "#334155", theme === "light" ? 1.25 : 0.9]} />
        <ambientLight intensity={theme === "light" ? 0.9 : 0.65} />
        <ViewerFollowingLight />
        <directionalLight position={[-6, 9, -6]} intensity={theme === "light" ? 0.85 : 0.6} color="#e0f2fe" />

        {/* Transparent shadow-catcher tabletop in immersive mode so the page background shows through */}
        {immersive && (
          <mesh position={[0, -0.31, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[48, 48]} />
            <shadowMaterial transparent opacity={theme === "light" ? 0.22 : 0.42} />
          </mesh>
        )}

        {/* Walnut wooden frame */}
        <mesh position={[0, -0.14, 0]} receiveShadow>
          <boxGeometry args={[8.9, 0.28, 8.9]} />
          <meshStandardMaterial color="#4a2e1b" roughness={0.5} metalness={0.05} />
        </mesh>

        {/* Coordinate labels on walnut rim */}
        {showCoordinates &&
          FILES.map((file, idx) => {
            const coord = boardOrientation === "black" ? 3.5 - idx : idx - 3.5;
            return (
              <CoordinateLabel
                key={`file-${file}`}
                text={file.toUpperCase()}
                position={[coord, 0.01, 4.22]}
              />
            );
          })}
        {showCoordinates &&
          Array.from({ length: 8 }, (_, idx) => {
            const rankNum = idx + 1;
            const coord = boardOrientation === "black" ? idx - 3.5 : 3.5 - idx;
            return (
              <CoordinateLabel
                key={`rank-${rankNum}`}
                text={String(rankNum)}
                position={[-4.22, 0.01, coord]}
              />
            );
          })}

        {/* 64 squares */}
        {squares.map((square) => {
          const fileIndex = FILES.indexOf(square[0] as (typeof FILES)[number]);
          const rankIndex = Number(square[1]) - 1;
          const isLight = (fileIndex + rankIndex) % 2 === 1;
          const [x, , z] = squareToWorldPosition(square, boardOrientation);

          let color = isLight ? "#efe2c6" : "#8c5c38";
          if (square === checkedKingSquare) {
            color = "#dc2626";
          } else if (square === selectedSquare) {
            color = "#38bdf8";
          } else if (square === sugFrom || square === sugTo) {
            color = isLight ? "#6ee7b7" : "#059669";
          } else if (square === lastFrom || square === lastTo) {
            color = isLight ? "#fde047" : "#ca8a04";
          }

          return (
            <group key={square} position={[x, 0.02, z]}>
              <mesh
                receiveShadow
                onClick={(e) => {
                  e.stopPropagation();
                  handleSquareClick(square);
                }}
              >
                <boxGeometry args={[0.995, 0.08, 0.995]} />
                <meshStandardMaterial color={color} roughness={0.45} metalness={0.04} />
              </mesh>
              {legalTargetSet.has(square) && (
                <mesh
                  position={[0, 0.045, 0]}
                  rotation={[-Math.PI / 2, 0, 0]}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSquareClick(square);
                  }}
                >
                  <circleGeometry args={[0.16, 20]} />
                  <meshBasicMaterial color="#0ea5e9" transparent opacity={0.85} />
                </mesh>
              )}
            </group>
          );
        })}

        <ContactShadows position={[0, 0.062, 0]} opacity={0.42} scale={9.5} blur={1.6} far={2} frames={1} resolution={256} />

        {/* Staunton GLB Pieces */}
        <Suspense fallback={null}>
          {pieces.map((piece) => {
            const pos = squareToWorldPosition(piece.square, boardOrientation);
            return (
              <StauntonPieceModel
                key={`${piece.square}-${piece.color}-${piece.kind}`}
                piece={piece}
                position={pos}
                boardOrientation={boardOrientation}
                onSelect={() => handleSquareClick(piece.square)}
              />
            );
          })}
        </Suspense>

        {moveClassification && lastTo && (
          <MoveClassificationBadge3D
            classification={moveClassification}
            position={(() => {
              const [x, , z] = squareToWorldPosition(lastTo, boardOrientation);
              return [x + 0.3, 1.35, z - 0.25];
            })()}
          />
        )}

        <CameraRig cameraAngleStep={cameraAngleStep} />
      </Canvas>

      {!immersive && (
        <div className="pointer-events-none absolute right-3 bottom-2.5 left-3 flex justify-between rounded bg-slate-950/75 px-2.5 py-1 text-[11px] text-slate-200">
          <span>Staunton 3D · Kéo để xoay · Cuộn để zoom</span>
          <span>
            {selectedSquare ? `Đang chọn: ${selectedSquare}` : "Click quân rồi click ô để đi"}
          </span>
        </div>
      )}

      {pendingPromotion && (
        <PromotionPicker
          turn={turn}
          targetSquare={pendingPromotion.to}
          options={pendingPromotion.options}
          onSelect={(piece) => {
            const move = buildUciMove(pendingPromotion.from, pendingPromotion.to, piece);
            setPendingPromotion(null);
            onMove(move);
          }}
          onCancel={() => setPendingPromotion(null)}
        />
      )}
    </div>
  );
}

Object.values(MODEL_PATHS).forEach((path) => {
  useGLTF.preload(path);
});
