"use client";

import { type CSSProperties, useState } from "react";
import { Chessboard, type PieceDropHandlerArgs, type SquareHandlerArgs } from "react-chessboard";
import { type PromotionPiece, PromotionPicker } from "@/components/board/PromotionPicker";
import type { MoveClassification, TurnColor } from "@/types/game";

export interface ChessBoard2DProps {
  fen: string;
  turn?: TurnColor;
  boardOrientation?: TurnColor;
  isCheck?: boolean;
  lastMove?: string | null;
  suggestedMove?: string | null;
  moveClassification?: MoveClassification | null;
  legalMoves?: string[];
  showNotation?: boolean;
  immersive?: boolean;
  disabled?: boolean;
  onMove: (uciMove: string) => void;
  onIllegalMove?: (uciMove: string) => void;
}

const CLASSIFICATION_BADGE: Record<
  MoveClassification,
  { symbol: string; label: string; bg: string }
> = {
  brilliant: { symbol: "!!", label: "Nước thiên tài", bg: "bg-cyan-500 text-slate-950" },
  great: { symbol: "!", label: "Nước tuyệt vời", bg: "bg-blue-600 text-white" },
  best: { symbol: "★", label: "Nước tốt nhất", bg: "bg-emerald-600 text-white" },
  good: { symbol: "✓", label: "Nước hay", bg: "bg-teal-600 text-white" },
  inaccuracy: { symbol: "?!", label: "Thiếu chính xác", bg: "bg-amber-400 text-slate-950" },
  mistake: { symbol: "?", label: "Sai lầm", bg: "bg-orange-500 text-white" },
  blunder: { symbol: "??", label: "Sai nghiêm trọng", bg: "bg-rose-600 text-white" },
};

function getSquareOverlayPosition(
  square: string,
  boardOrientation: TurnColor,
): { leftPct: number; topPct: number } | null {
  if (square.length < 2) {
    return null;
  }
  const fileIndex = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rankIndex = Number(square[1]) - 1;
  if (fileIndex < 0 || rankIndex < 0 || rankIndex > 7) {
    return null;
  }
  const col = boardOrientation === "black" ? 7 - fileIndex : fileIndex;
  const row = boardOrientation === "black" ? rankIndex : 7 - rankIndex;
  return {
    leftPct: ((col + 1) / 8) * 100,
    topPct: (row / 8) * 100,
  };
}

export function buildUciMove(
  sourceSquare: string,
  targetSquare: string,
  promotion?: PromotionPiece,
): string {
  return `${sourceSquare}${targetSquare}${promotion ?? ""}`;
}

export function getPromotionOptions(
  legalMoves: string[],
  sourceSquare: string,
  targetSquare: string,
): PromotionPiece[] {
  const prefix = `${sourceSquare}${targetSquare}`;
  const order: PromotionPiece[] = ["q", "r", "b", "n"];
  return order.filter((piece) => legalMoves.includes(`${prefix}${piece}`));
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
  suggestedMove: string | null = null,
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

  if (suggestedMove && suggestedMove.length >= 4) {
    const sugFrom = suggestedMove.slice(0, 2);
    const sugTo = suggestedMove.slice(2, 4);
    const sugHighlight: CSSProperties = {
      backgroundColor: "rgba(16, 185, 129, 0.34)",
    };
    styles[sugFrom] = sugHighlight;
    styles[sugTo] = sugHighlight;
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
  suggestedMove = null,
  moveClassification = null,
  legalMoves = [],
  showNotation = true,
  immersive = false,
  disabled = false,
  onMove,
  onIllegalMove,
}: ChessBoard2DProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    options: PromotionPiece[];
  } | null>(null);

  const attemptMove = (from: string, to: string): boolean => {
    const promoOptions = getPromotionOptions(legalMoves, from, to);
    if (promoOptions.length > 0) {
      setPendingPromotion({ from, to, options: promoOptions });
      return false;
    }

    const uciMove = buildUciMove(from, to);
    if (legalMoves.length > 0 && !legalMoves.includes(uciMove)) {
      onIllegalMove?.(uciMove);
      return false;
    }

    onMove(uciMove);
    return true;
  };

  const handlePieceDrop = ({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean => {
    setSelectedSquare(null);
    if (disabled || !targetSquare || sourceSquare === targetSquare) {
      return false;
    }
    return attemptMove(sourceSquare, targetSquare);
  };

  const handleSquareClick = ({ square }: SquareHandlerArgs): void => {
    if (disabled || pendingPromotion) {
      return;
    }

    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }
      const hasMove = legalMoves.some((m) => m.startsWith(`${selectedSquare}${square}`));
      if (hasMove) {
        const from = selectedSquare;
        setSelectedSquare(null);
        attemptMove(from, square);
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
    suggestedMove,
  );
  const arrows =
    suggestedMove && suggestedMove.length >= 4
      ? [
          {
            startSquare: suggestedMove.slice(0, 2),
            endSquare: suggestedMove.slice(2, 4),
            color: "#10b981",
          },
        ]
      : [];

  const containerClass = immersive
    ? "relative aspect-square w-[min(74vh,88vw)] max-w-[760px] overflow-hidden rounded-2xl border-4 border-amber-950/80 shadow-[0_18px_50px_rgba(15,23,42,0.18)] dark:border-stone-800 dark:shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
    : "relative w-full max-w-[min(78vh,820px)] overflow-hidden rounded-xl border border-slate-300 shadow-2xl dark:border-slate-700/80";

  const destSquare = lastMove && lastMove.length >= 4 ? lastMove.slice(2, 4) : null;
  const badgePos =
    moveClassification && destSquare
      ? getSquareOverlayPosition(destSquare, boardOrientation)
      : null;
  const badgeMeta = moveClassification ? CLASSIFICATION_BADGE[moveClassification] : null;

  return (
    <div className={containerClass}>
      <Chessboard
        options={{
          id: "chess-ai-2d-board",
          position: fen,
          boardOrientation,
          allowDragging: !disabled && !pendingPromotion,
          showNotation,
          animationDurationInMs: 180,
          squareStyles,
          arrows,
          darkSquareStyle: { backgroundColor: "#769656" },
          lightSquareStyle: { backgroundColor: "#eeeed2" },
          darkSquareNotationStyle: { color: "#f8f6e8", fontWeight: 600 },
          lightSquareNotationStyle: { color: "#4b5e36", fontWeight: 600 },
          onPieceDrop: handlePieceDrop,
          onSquareClick: handleSquareClick,
        }}
      />
      {badgePos && badgeMeta && (
        <div
          aria-label={badgeMeta.label}
          title={badgeMeta.label}
          className={`pointer-events-none absolute z-10 flex h-6 w-6 -translate-x-[85%] translate-y-[12%] items-center justify-center rounded-full text-[11px] font-extrabold shadow-md ring-2 ring-white sm:h-7 sm:w-7 sm:text-xs ${badgeMeta.bg}`}
          style={{ left: `${badgePos.leftPct}%`, top: `${badgePos.topPct}%` }}
        >
          {badgeMeta.symbol}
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
