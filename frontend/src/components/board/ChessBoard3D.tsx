"use client";

import { ContactShadows, OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useMemo, useState } from "react";
import * as THREE from "three";
import { buildUciMove, findKingSquare } from "@/components/board/ChessBoard2D";
import type { TurnColor } from "@/types/game";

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
    const material = new THREE.MeshStandardMaterial({
      color: piece.color === "white" ? "#f4ebd9" : "#27211d",
      roughness: piece.color === "white" ? 0.28 : 0.24,
      metalness: piece.color === "white" ? 0.06 : 0.14,
    });

    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.material = material;
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return clone;
  }, [scene, piece.color]);

  // Face knights toward the opponent's side
  const yaw = useMemo(() => {
    if (piece.kind !== "n") {
      return 0;
    }
    const baseFacing = piece.color === "white" ? Math.PI : 0;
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

export function ChessBoard3D({
  fen,
  turn = "white",
  boardOrientation = "white",
  isCheck = false,
  lastMove = null,
  disabled = false,
  onMove,
}: ChessBoard3DProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);

  const pieces = parseFenPieces(fen);
  const pieceMap = new Map<string, BoardPiece>(pieces.map((p) => [p.square, p]));
  const checkedKingSquare = isCheck ? findKingSquare(fen, turn) : null;
  const lastFrom = lastMove && lastMove.length >= 4 ? lastMove.slice(0, 2) : null;
  const lastTo = lastMove && lastMove.length >= 4 ? lastMove.slice(2, 4) : null;

  const handleSquareClick = (square: string) => {
    if (disabled) {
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

    const movingPiece = pieceMap.get(selectedSquare);
    if (!movingPiece) {
      setSelectedSquare(null);
      return;
    }

    const pieceCode = `${movingPiece.color === "white" ? "w" : "b"}${movingPiece.kind.toUpperCase()}`;
    const uciMove = buildUciMove(pieceCode, selectedSquare, square);
    setSelectedSquare(null);
    onMove(uciMove);
  };

  const squares: string[] = [];
  for (let rank = 1; rank <= 8; rank += 1) {
    for (const file of FILES) {
      squares.push(`${file}${rank}`);
    }
  }

  return (
    <div className="relative h-[480px] w-full max-w-[560px] overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 shadow-2xl sm:h-[540px]">
      <Canvas shadows camera={{ position: [0, 7.6, 7.4], fov: 40 }}>
        <color attach="background" args={["#0b1120"]} />
        <ambientLight intensity={0.55} />
        <directionalLight
          position={[6, 12, 8]}
          intensity={1.35}
          color="#fff7ed"
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <directionalLight position={[-6, 8, -6]} intensity={0.45} color="#bfdbfe" />
        <pointLight position={[0, 6, 0]} intensity={0.4} color="#fef3c7" />

        {/* Walnut wooden frame */}
        <mesh position={[0, -0.14, 0]} receiveShadow>
          <boxGeometry args={[8.7, 0.28, 8.7]} />
          <meshStandardMaterial color="#3b2314" roughness={0.55} metalness={0.05} />
        </mesh>

        {/* 64 squares */}
        {squares.map((square) => {
          const fileIndex = FILES.indexOf(square[0] as (typeof FILES)[number]);
          const rankIndex = Number(square[1]) - 1;
          const isLight = (fileIndex + rankIndex) % 2 === 1;
          const [x, , z] = squareToWorldPosition(square, boardOrientation);

          let color = isLight ? "#ebd9b4" : "#7a4e2d";
          if (square === checkedKingSquare) {
            color = "#dc2626";
          } else if (square === selectedSquare) {
            color = "#38bdf8";
          } else if (square === lastFrom || square === lastTo) {
            color = isLight ? "#facc15" : "#ca8a04";
          }

          return (
            <mesh
              key={square}
              position={[x, 0.02, z]}
              receiveShadow
              onClick={(e) => {
                e.stopPropagation();
                handleSquareClick(square);
              }}
            >
              <boxGeometry args={[0.995, 0.08, 0.995]} />
              <meshStandardMaterial color={color} roughness={0.45} metalness={0.04} />
            </mesh>
          );
        })}

        <ContactShadows position={[0, 0.062, 0]} opacity={0.45} scale={9.5} blur={1.6} far={2} />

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

        <OrbitControls
          enablePan={false}
          minDistance={5.5}
          maxDistance={15}
          maxPolarAngle={Math.PI / 2.2}
        />
      </Canvas>

      <div className="pointer-events-none absolute right-3 bottom-2.5 left-3 flex justify-between rounded bg-slate-950/75 px-2.5 py-1 text-[11px] text-slate-300">
        <span>Staunton 3D · Kéo để xoay · Cuộn để zoom</span>
        <span>
          {selectedSquare ? `Đang chọn: ${selectedSquare}` : "Click quân rồi click ô để đi"}
        </span>
      </div>
    </div>
  );
}

Object.values(MODEL_PATHS).forEach((path) => {
  useGLTF.preload(path);
});
