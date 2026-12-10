"use client";

import { Button } from "@/components/ui/primitives";
import { formatGameOutcomeTitle } from "@/lib/labels";
import type { GameStateResponse } from "@/types/game";

export interface BoardEndOverlayProps {
  game: GameStateResponse;
  onNewGame: () => void;
  onReviewGame: () => void;
  onClose: () => void;
}

export function BoardEndOverlay({
  game,
  onNewGame,
  onReviewGame,
  onClose,
}: BoardEndOverlayProps) {
  const title = formatGameOutcomeTitle(game);

  return (
    <div
      role="dialog"
      aria-label="Kết quả ván đấu"
      className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
    >
      <div className="relative flex w-full max-w-xs flex-col items-center gap-3 rounded-2xl border border-slate-300 bg-white p-6 text-center shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo kết quả"
          className="absolute top-3 right-3 cursor-pointer rounded px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-200 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          ✕
        </button>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            game.status === "checkmate"
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
          }`}
        >
          {game.result ?? "Kết thúc"}
        </span>

        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h3>

        <div className="mt-1 flex w-full gap-2">
          <Button variant="primary" size="md" className="flex-1" onClick={onNewGame}>
            Ván mới
          </Button>
          <Button variant="secondary" size="md" className="flex-1" onClick={onReviewGame}>
            Xem lại ván
          </Button>
        </div>
      </div>
    </div>
  );
}
