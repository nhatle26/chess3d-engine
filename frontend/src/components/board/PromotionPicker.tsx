"use client";

import { useEffect } from "react";
import type { TurnColor } from "@/types/game";

export type PromotionPiece = "q" | "r" | "b" | "n";

export interface PromotionPickerProps {
  turn: TurnColor;
  targetSquare: string;
  options: PromotionPiece[];
  onSelect: (piece: PromotionPiece) => void;
  onCancel: () => void;
}

const PIECE_META: Record<PromotionPiece, { label: string; white: string; black: string }> = {
  q: { label: "Hậu", white: "♕", black: "♛" },
  r: { label: "Xe", white: "♖", black: "♜" },
  b: { label: "Tượng", white: "♗", black: "♝" },
  n: { label: "Mã", white: "♘", black: "♞" },
};

export function PromotionPicker({
  turn,
  targetSquare,
  options,
  onSelect,
  onCancel,
}: PromotionPickerProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chọn quân phong cấp tại ${targetSquare}`}
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/45 backdrop-blur-[1px]"
      onClick={onCancel}
    >
      <div
        className="flex flex-col items-center gap-2 rounded-xl border border-slate-300 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Phong cấp tại {targetSquare}
        </span>
        <div className="flex items-center gap-2">
          {options.map((piece) => {
            const meta = PIECE_META[piece];
            return (
              <button
                key={piece}
                type="button"
                aria-label={`Phong ${meta.label}`}
                title={meta.label}
                onClick={() => onSelect(piece)}
                className="flex h-12 w-12 cursor-pointer flex-col items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-2xl text-slate-900 transition hover:border-sky-500 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-sky-400 dark:hover:bg-slate-700"
              >
                <span>{turn === "white" ? meta.white : meta.black}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer rounded px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          Hủy
        </button>
      </div>
    </div>
  );
}
