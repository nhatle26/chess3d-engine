"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useState } from "react";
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
        if (lower === "p" || lower === "n" || lower === "b" || lower === "r" || lower === "q" || lower === "k") {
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

function PieceMesh({
  piece,
  position,
  onSelect,
}: {
  piece: BoardPiece;
  position: [number, number, number];
  onSelect: () => void;
}) {
  const materialColor = piece.color === "white" ? "#f1ede4" : "#252a34";
  const accentColor = piece.color === "white" ? "#d6cfc0" : "#3b4252";

  return (
    <group
      position={[position[0], 0.08, position[2]]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Base */}
      <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.36, 0.14, 24]} />
        <meshStandardMaterial color={materialColor} roughness={0.35} metalness={0.1} />
      </mesh>

      {piece.kind === "p" && (
        <>
          <mesh position={[0, 0.28, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.24, 0.3, 20]} />
            <meshStandardMaterial color={materialColor} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.5, 0]} castShadow>
            <sphereGeometry args={[0.16, 20, 20]} />
            <meshStandardMaterial color={materialColor} roughness={0.3} />
          </mesh>
        </>
      )}

      {piece.kind === "r" && (
        <>
          <mesh position={[0, 0.36, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.26, 0.44, 20]} />
            <meshStandardMaterial color={materialColor} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <cylinderGeometry args={[0.27, 0.24, 0.12, 8]} />
            <meshStandardMaterial color={accentColor} roughness={0.35} />
          </mesh>
        </>
      )}

      {piece.kind === "n" && (
        <>
          <mesh position={[0, 0.32, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.25, 0.36, 20]} />
            <meshStandardMaterial color={materialColor} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.58, 0.04]} rotation={[0.35, 0, 0]} castShadow>
            <boxGeometry args={[0.22, 0.32, 0.34]} />
            <meshStandardMaterial color={materialColor} roughness={0.3} />
          </mesh>
        </>
      )}

      {piece.kind === "b" && (
        <>
          <mesh position={[0, 0.38, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.25, 0.48, 20]} />
            <meshStandardMaterial color={materialColor} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.7, 0]} castShadow>
            <coneGeometry args={[0.16, 0.24, 20]} />
            <meshStandardMaterial color={materialColor} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.85, 0]} castShadow>
            <sphereGeometry args={[0.06, 16, 16]} />
            <meshStandardMaterial color={accentColor} roughness={0.3} />
          </mesh>
        </>
      )}

      {piece.kind === "q" && (
        <>
          <mesh position={[0, 0.44, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.27, 0.6, 24]} />
            <meshStandardMaterial color={materialColor} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.78, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.16, 0.05, 12, 24]} />
            <meshStandardMaterial color={accentColor} roughness={0.25} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.88, 0]} castShadow>
            <sphereGeometry args={[0.09, 16, 16]} />
            <meshStandardMaterial color={materialColor} roughness={0.25} />
          </mesh>
        </>
      )}

      {piece.kind === "k" && (
        <>
          <mesh position={[0, 0.48, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.28, 0.68, 24]} />
            <meshStandardMaterial color={materialColor} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.88, 0]} castShadow>
            <boxGeometry args={[0.08, 0.24, 0.08]} />
            <meshStandardMaterial color={accentColor} roughness={0.25} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.92, 0]} castShadow>
            <boxGeometry args={[0.2, 0.07, 0.08]} />
            <meshStandardMaterial color={accentColor} roughness={0.25} metalness={0.2} />
          </mesh>
        </>
      )}
    </group>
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
      <Canvas shadows camera={{ position: [0, 7.5, 7.2], fov: 42 }}>
        <ambientLight intensity={0.65} />
        <directionalLight position={[6, 12, 8]} intensity={1.15} castShadow />
        <directionalLight position={[-6, 8, -6]} intensity={0.35} />

        {/* Wooden board base */}
        <mesh position={[0, -0.14, 0]} receiveShadow>
          <boxGeometry args={[8.5, 0.28, 8.5]} />
          <meshStandardMaterial color="#1e293b" roughness={0.7} />
        </mesh>

        {/* 64 squares */}
        {squares.map((square) => {
          const fileIndex = FILES.indexOf(square[0] as (typeof FILES)[number]);
          const rankIndex = Number(square[1]) - 1;
          const isLight = (fileIndex + rankIndex) % 2 === 1;
          const [x, , z] = squareToWorldPosition(square, boardOrientation);

          let color = isLight ? "#eae9d2" : "#4b7399";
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
              <boxGeometry args={[0.99, 0.08, 0.99]} />
              <meshStandardMaterial color={color} roughness={0.6} />
            </mesh>
          );
        })}

        {/* Pieces */}
        {pieces.map((piece) => {
          const pos = squareToWorldPosition(piece.square, boardOrientation);
          return (
            <PieceMesh
              key={`${piece.square}-${piece.color}-${piece.kind}`}
              piece={piece}
              position={pos}
              onSelect={() => handleSquareClick(piece.square)}
            />
          );
        })}

        <OrbitControls
          enablePan={false}
          minDistance={5.5}
          maxDistance={15}
          maxPolarAngle={Math.PI / 2.2}
        />
      </Canvas>

      <div className="pointer-events-none absolute right-3 bottom-2.5 left-3 flex justify-between rounded bg-slate-950/75 px-2.5 py-1 text-[11px] text-slate-300">
        <span>Kéo để xoay · Cuộn để zoom</span>
        <span>
          {selectedSquare ? `Đang chọn: ${selectedSquare}` : "Click quân rồi click ô để đi"}
        </span>
      </div>
    </div>
  );
}
