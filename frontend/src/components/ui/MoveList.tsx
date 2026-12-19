"use client";

import { useEffect, useRef } from "react";
import type { MoveClassification, MoveRecord, MoveReviewItem } from "@/types/game";

export interface MoveListProps {
  moves: MoveRecord[];
  activePly: number | null;
  reviewMoves?: MoveReviewItem[];
  onSelectPly: (ply: number) => void;
}

const REVIEW_BADGE_META: Record<
  MoveClassification,
  { symbol: string; colorClass: string; title: string }
> = {
  brilliant: {
    symbol: "!!",
    colorClass: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300",
    title: "Thiên tài",
  },
  great: {
    symbol: "!",
    colorClass: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
    title: "Tuyệt vời",
  },
  best: {
    symbol: "★",
    colorClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    title: "Tốt nhất",
  },
  good: {
    symbol: "✓",
    colorClass: "bg-teal-500/15 text-teal-700 dark:text-teal-300",
    title: "Hay",
  },
  inaccuracy: {
    symbol: "?!",
    colorClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    title: "Thiếu chính xác",
  },
  mistake: {
    symbol: "?",
    colorClass: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
    title: "Sai lầm",
  },
  blunder: {
    symbol: "??",
    colorClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    title: "Sai nghiêm trọng",
  },
};

interface MovePair {
  moveNumber: number;
  white: { move: MoveRecord; ply: number };
  black?: { move: MoveRecord; ply: number };
}

function groupMoves(moves: MoveRecord[]): MovePair[] {
  const pairs: MovePair[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({
      moveNumber: i / 2 + 1,
      white: { move: moves[i], ply: i + 1 },
      black: moves[i + 1] ? { move: moves[i + 1], ply: i + 2 } : undefined,
    });
  }
  return pairs;
}

export function MoveList({ moves, activePly, reviewMoves = [], onSelectPly }: MoveListProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pairs = groupMoves(moves);
  const reviewMap = new Map<number, MoveReviewItem>(reviewMoves.map((m) => [m.ply, m]));

  useEffect(() => {
    const el = containerRef.current;
    if (el && activePly === null) {
      el.scrollTop = el.scrollHeight;
    }
  }, [moves.length, activePly]);

  if (pairs.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-5 text-center text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
        Chưa có nước đi nào.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Danh sách nước đi"
      className="max-h-52 overflow-y-auto overscroll-contain rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-950/60"
    >
      <div className="grid grid-cols-[2.25rem_1fr_1fr] items-center gap-1">
        {pairs.map((pair) => {
          const whiteSelected = activePly === pair.white.ply;
          const blackSelected = pair.black !== undefined && activePly === pair.black.ply;
          return (
            <div key={pair.moveNumber} className="contents">
              <span className="px-1.5 py-0.5 text-right font-mono text-xs font-medium text-slate-500 dark:text-slate-400">
                {pair.moveNumber}.
              </span>
              <button
                type="button"
                aria-current={whiteSelected ? "step" : undefined}
                onClick={() => onSelectPly(pair.white.ply)}
                className={`flex cursor-pointer items-center justify-between gap-1 rounded px-2 py-0.5 text-left font-mono text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  whiteSelected
                    ? "bg-sky-600 font-semibold text-white"
                    : "text-slate-800 hover:bg-slate-200/80 dark:text-slate-200 dark:hover:bg-slate-800/60"
                }`}
              >
                <span>{pair.white.move.san}</span>
                {(() => {
                  const cls = reviewMap.get(pair.white.ply)?.classification;
                  const meta = cls ? REVIEW_BADGE_META[cls] : undefined;
                  return meta ? (
                    <span
                      title={meta.title}
                      className={`shrink-0 rounded px-1 py-0.5 font-sans text-[10px] leading-none font-extrabold ${
                        whiteSelected ? "bg-white/20 text-white" : meta.colorClass
                      }`}
                    >
                      {meta.symbol}
                    </span>
                  ) : null;
                })()}
              </button>
              {pair.black ? (
                <button
                  type="button"
                  aria-current={blackSelected ? "step" : undefined}
                  onClick={() => onSelectPly(pair.black!.ply)}
                  className={`flex cursor-pointer items-center justify-between gap-1 rounded px-2 py-0.5 text-left font-mono text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    blackSelected
                      ? "bg-sky-600 font-semibold text-white"
                      : "text-slate-800 hover:bg-slate-200/80 dark:text-slate-200 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <span>{pair.black.move.san}</span>
                  {(() => {
                    const cls = reviewMap.get(pair.black.ply)?.classification;
                    const meta = cls ? REVIEW_BADGE_META[cls] : undefined;
                    return meta ? (
                      <span
                        title={meta.title}
                        className={`shrink-0 rounded px-1 py-0.5 font-sans text-[10px] leading-none font-extrabold ${
                          blackSelected ? "bg-white/20 text-white" : meta.colorClass
                        }`}
                      >
                        {meta.symbol}
                      </span>
                    ) : null;
                  })()}
                </button>
              ) : (
                <span />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
