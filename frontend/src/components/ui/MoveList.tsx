"use client";

import { useEffect, useRef } from "react";
import type { MoveRecord } from "@/types/game";

export interface MoveListProps {
  moves: MoveRecord[];
  activePly: number | null;
  onSelectPly: (ply: number) => void;
}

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

export function MoveList({ moves, activePly, onSelectPly }: MoveListProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pairs = groupMoves(moves);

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
      className="max-h-52 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-950/60"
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
                onClick={() => onSelectPly(pair.white.ply)}
                className={`cursor-pointer rounded px-2 py-0.5 text-left font-mono text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  whiteSelected
                    ? "bg-sky-600 font-semibold text-white"
                    : "text-slate-800 hover:bg-slate-200/80 dark:text-slate-200 dark:hover:bg-slate-800/60"
                }`}
              >
                {pair.white.move.san}
              </button>
              {pair.black ? (
                <button
                  type="button"
                  onClick={() => onSelectPly(pair.black!.ply)}
                  className={`cursor-pointer rounded px-2 py-0.5 text-left font-mono text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    blackSelected
                      ? "bg-sky-600 font-semibold text-white"
                      : "text-slate-800 hover:bg-slate-200/80 dark:text-slate-200 dark:hover:bg-slate-800/60"
                  }`}
                >
                  {pair.black.move.san}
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
