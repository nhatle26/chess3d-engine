"use client";

import type { CSSProperties } from "react";
import { Chessboard, type PieceDropHandlerArgs } from "react-chessboard";
import type { TurnColor } from "@/types/game";

export interface ChessBoard2DProps {
  fen: string;
  turn?: TurnColor;
  boardOrientation?: TurnColor;
  isCheck?: boolean;
  lastMove?: string | null;
  disabled?: boolean;
  onMove: (uciMove: string) => void;
}

export function buildUciMove(
  pieceType: string,
  sourceSquare: string,
  targetSquare: string,
): string {
  const isPawn = pieceType.toLowerCase().endsWith("p");
  const isPromotionRank = targetSquare.endsWith("8") || targetSquare.endsWith("1");
  return isPawn && isPromotionRank
    ? `${sourceSquare}${targetSquare}q`
    : `${sourceSquare}${targetSquare}`;
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

export function findKingSquare(fen: string, turn: TurnColor): string | null {
  const placement = fen.split(" ")[0];
  if (!placement) {
    return null;
  }
  const targetKing = turn === "white" ? "K" : "k";
  const ranks = placement.split("/");
  if (ranks.length !== 8) {
    return null;
  }

  for (let rankIndex = 0; rankIndex < 8; rankIndex += 1) {
    let fileIndex = 0;
    for (const ch of ranks[rankIndex]) {
      const emptyCount = Number(ch);
      if (Number.isInteger(emptyCount) && emptyCount >= 1 && emptyCount <= 8) {
        fileIndex += emptyCount;
      } else {
        if (ch === targetKing && fileIndex < 8) {
          return `${FILES[fileIndex]}${8 - rankIndex}`;
        }
        fileIndex += 1;
      }
    }
  }
  return null;
}

export function buildSquareStyles(
  fen: string,
  turn: TurnColor,
  isCheck: boolean,
  lastMove: string | null,
): Record<string, CSSProperties> {
  const styles: Record<string, CSSProperties> = {};

  if (lastMove && lastMove.length >= 4) {
    const fromSquare = lastMove.slice(0, 2);
    const toSquare = lastMove.slice(2, 4);
    const lastMoveHighlight: CSSProperties = {
      backgroundColor: "rgba(250, 204, 21, 0.35)",
    };
    styles[fromSquare] = lastMoveHighlight;
    styles[toSquare] = lastMoveHighlight;
  }

  if (isCheck) {
    const kingSquare = findKingSquare(fen, turn);
    if (kingSquare) {
      styles[kingSquare] = {
        background:
          "radial-gradient(circle, rgba(239, 68, 68, 0.9) 0%, rgba(239, 68, 68, 0.5) 55%, transparent 80%)",
      };
    }
  }

  return styles;
}

export function ChessBoard2D({
  fen,
  turn = "white",
  boardOrientation = "white",
  isCheck = false,
  lastMove = null,
  disabled = false,
  onMove,
}: ChessBoard2DProps) {
  const handlePieceDrop = ({ piece, sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean => {
    if (disabled || !targetSquare || sourceSquare === targetSquare) {
      return false;
    }
    const uciMove = buildUciMove(piece.pieceType, sourceSquare, targetSquare);
    onMove(uciMove);
    return true;
  };

  const squareStyles = buildSquareStyles(fen, turn, isCheck, lastMove);

  return (
    <div className="w-full max-w-[560px] overflow-hidden rounded-xl border border-slate-700/80 shadow-2xl">
      <Chessboard
        options={{
          id: "chess-ai-2d-board",
          position: fen,
          boardOrientation,
          allowDragging: !disabled,
          showNotation: true,
          animationDurationInMs: 180,
          squareStyles,
          darkSquareStyle: { backgroundColor: "#4b7399" },
          lightSquareStyle: { backgroundColor: "#eae9d2" },
          onPieceDrop: handlePieceDrop,
        }}
      />
    </div>
  );
}
