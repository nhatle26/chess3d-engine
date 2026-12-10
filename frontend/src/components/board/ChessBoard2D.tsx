"use client";

import { type CSSProperties, useState } from "react";
import { Chessboard, type PieceDropHandlerArgs, type SquareHandlerArgs } from "react-chessboard";
import type { TurnColor } from "@/types/game";

export interface ChessBoard2DProps {
  fen: string;
  turn?: TurnColor;
  boardOrientation?: TurnColor;
  isCheck?: boolean;
  lastMove?: string | null;
  legalMoves?: string[];
  disabled?: boolean;
  onMove: (uciMove: string) => void;
  onIllegalMove?: (uciMove: string) => void;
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

export function getLegalTargetsFromSquare(legalMoves: string[], sourceSquare: string): string[] {
  const targets = new Set<string>();
  for (const move of legalMoves) {
    if (move.startsWith(sourceSquare) && move.length >= 4) {
      targets.add(move.slice(2, 4));
    }
  }
  return Array.from(targets);
}

export function buildSquareStyles(
  fen: string,
  turn: TurnColor,
  isCheck: boolean,
  lastMove: string | null,
  selectedSquare: string | null = null,
  legalTargets: string[] = [],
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

  if (selectedSquare) {
    styles[selectedSquare] = {
      backgroundColor: "rgba(56, 189, 248, 0.45)",
    };
    for (const target of legalTargets) {
      styles[target] = {
        ...styles[target],
        background:
          "radial-gradient(circle, rgba(14, 165, 233, 0.65) 22%, transparent 25%)",
      };
    }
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
  legalMoves = [],
  disabled = false,
  onMove,
  onIllegalMove,
}: ChessBoard2DProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);

  const findMatchingMove = (from: string, to: string): string | null => {
    const exact = legalMoves.find((m) => m === `${from}${to}` || m === `${from}${to}q`);
    if (exact) {
      return exact;
    }
    return legalMoves.find((m) => m.startsWith(`${from}${to}`)) ?? null;
  };

  const handlePieceDrop = ({ piece, sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean => {
    setSelectedSquare(null);
    if (disabled || !targetSquare || sourceSquare === targetSquare) {
      return false;
    }

    const uciMove = buildUciMove(piece.pieceType, sourceSquare, targetSquare);
    if (legalMoves.length > 0 && !legalMoves.includes(uciMove)) {
      onIllegalMove?.(uciMove);
      return false;
    }

    onMove(uciMove);
    return true;
  };

  const handleSquareClick = ({ square }: SquareHandlerArgs): void => {
    if (disabled) {
      return;
    }

    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }
      const matched = findMatchingMove(selectedSquare, square);
      if (matched) {
        setSelectedSquare(null);
        onMove(matched);
        return;
      }
    }

    const hasMovesFromSquare = legalMoves.some((m) => m.startsWith(square));
    setSelectedSquare(hasMovesFromSquare ? square : null);
  };

  const legalTargets = selectedSquare ? getLegalTargetsFromSquare(legalMoves, selectedSquare) : [];
  const squareStyles = buildSquareStyles(
    fen,
    turn,
    isCheck,
    lastMove,
    selectedSquare,
    legalTargets,
  );

  return (
    <div className="w-full max-w-[min(78vh,820px)] overflow-hidden rounded-xl border border-slate-300 shadow-2xl dark:border-slate-700/80">
      <Chessboard
        options={{
          id: "chess-ai-2d-board",
          position: fen,
          boardOrientation,
          allowDragging: !disabled,
          showNotation: true,
          animationDurationInMs: 180,
          squareStyles,
          darkSquareStyle: { backgroundColor: "#769656" },
          lightSquareStyle: { backgroundColor: "#eeeed2" },
          onPieceDrop: handlePieceDrop,
          onSquareClick: handleSquareClick,
        }}
      />
    </div>
  );
}
