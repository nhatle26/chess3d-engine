"use client";

import { useState } from "react";
import { Badge, Button } from "@/components/ui/primitives";
import type { GameReviewResponse, MoveClassification, MoveReviewItem } from "@/types/game";

export interface GameReviewPanelProps {
  review: GameReviewResponse;
  activePly: number | null;
  onSelectPly: (ply: number) => void;
  onClose: () => void;
}

const CLASSIFICATION_META: Record<
  MoveClassification,
  { symbol: string; label: string; tone: "success" | "sky" | "neutral" | "warning" | "error" }
> = {
  brilliant: { symbol: "!!", label: "Thiên tài", tone: "sky" },
  great: { symbol: "!", label: "Tuyệt vời", tone: "sky" },
  best: { symbol: "★", label: "Tốt nhất", tone: "success" },
  good: { symbol: "✓", label: "Hay", tone: "sky" },
  inaccuracy: { symbol: "?!", label: "Thiếu chính xác", tone: "neutral" },
  mistake: { symbol: "?", label: "Sai lầm", tone: "warning" },
  blunder: { symbol: "??", label: "Nghiêm trọng", tone: "error" },
};

function formatEvalLabel(item: MoveReviewItem): string {
  if (item.mate_in !== null) {
    return item.mate_in > 0 ? `+M${item.mate_in}` : `-M${Math.abs(item.mate_in)}`;
  }
  const pawns = (item.eval_cp / 100).toFixed(2);
  return item.eval_cp >= 0 ? `+${pawns}` : pawns;
}

export function GameReviewPanel({
  review,
  activePly,
  onSelectPly,
  onClose,
}: GameReviewPanelProps) {
  const [selectedFilter, setSelectedFilter] = useState<MoveClassification | null>(null);
  const moves = review.moves;
  if (moves.length === 0) {
    return null;
  }
  const filteredMoves = selectedFilter
    ? moves.filter((m) => m.classification === selectedFilter)
    : [];

  const width = 320;
  const height = 84;
  const midY = height / 2;
  const maxCp = 600;

  const points = moves
    .map((m, idx) => {
      const x = moves.length === 1 ? width / 2 : (idx / (moves.length - 1)) * width;
      const clamped = Math.max(-maxCp, Math.min(maxCp, m.eval_cp));
      const y = midY - (clamped / maxCp) * (midY - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const areaPoints = `0,${midY} ${points} ${width},${midY}`;
  const selectedIndex =
    activePly !== null && activePly >= 1 && activePly <= moves.length
      ? activePly - 1
      : moves.length - 1;
  const selectedMove = moves[selectedIndex];
  const selectedMeta = CLASSIFICATION_META[selectedMove.classification];

  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/70">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
          Phân tích Stockfish
        </span>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Đóng phân tích">
          Đóng
        </Button>
      </div>

      <div className="mb-2.5 grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-white p-2 text-[11px] dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            ["brilliant", "text-cyan-500 dark:text-cyan-400"],
            ["great", "text-blue-500 dark:text-blue-400"],
            ["best", "text-emerald-600 dark:text-emerald-400"],
            ["good", "text-teal-600 dark:text-teal-400"],
            ["inaccuracy", "text-amber-600 dark:text-amber-400"],
            ["mistake", "text-orange-600 dark:text-orange-400"],
            ["blunder", "text-rose-600 dark:text-rose-400"],
          ] as const
        ).map(([key, colorClass]) => {
          const count = review.summary[key] ?? 0;
          if ((key === "brilliant" || key === "great") && count === 0) {
            return null;
          }
          const meta = CLASSIFICATION_META[key];
          const isSelected = selectedFilter === key;
          return (
            <button
              key={key}
              type="button"
              disabled={count === 0}
              aria-pressed={isSelected}
              onClick={() => {
                if (isSelected) {
                  setSelectedFilter(null);
                  return;
                }
                setSelectedFilter(key);
                const firstMatch = moves.find((m) => m.classification === key);
                if (firstMatch) {
                  onSelectPly(firstMatch.ply);
                }
              }}
              className={`flex items-center justify-between rounded px-2 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                count === 0
                  ? "cursor-default bg-slate-50/70 opacity-60 dark:bg-slate-950/40"
                  : isSelected
                    ? "cursor-pointer bg-sky-50 ring-1 ring-sky-500 dark:bg-sky-950/60"
                    : "cursor-pointer bg-slate-50 hover:bg-slate-100 dark:bg-slate-950/70 dark:hover:bg-slate-800/80"
              }`}
              title={count > 0 ? `Bấm để xem các nước ${meta.label}` : undefined}
            >
              <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                <span className={`font-extrabold ${colorClass}`}>{meta.symbol}</span>
                <span>{meta.label}</span>
              </span>
              <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {selectedFilter && filteredMoves.length > 0 && (
        <div className="mb-2.5 rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            <span>
              Các nước {CLASSIFICATION_META[selectedFilter].label.toLowerCase()} ({filteredMoves.length})
            </span>
            <button
              type="button"
              onClick={() => setSelectedFilter(null)}
              className="cursor-pointer text-[11px] font-medium text-sky-600 hover:underline dark:text-sky-400"
            >
              Thu gọn
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filteredMoves.map((m) => {
              const isCurrent = m.ply === selectedMove.ply;
              const moveLabel = `${Math.ceil(m.ply / 2)}.${m.ply % 2 === 1 ? "" : ".."} ${m.san}`;
              return (
                <button
                  key={m.ply}
                  type="button"
                  onClick={() => onSelectPly(m.ply)}
                  className={`cursor-pointer rounded-md border px-2 py-1 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    isCurrent
                      ? "border-sky-500 bg-sky-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  {moveLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="relative overflow-hidden rounded border border-slate-200 bg-slate-900/95 p-1 dark:border-slate-800">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-20 w-full"
          role="img"
          aria-label="Biểu đồ ưu thế từng nước đi"
        >
          <line
            x1={0}
            y1={midY}
            x2={width}
            y2={midY}
            stroke="rgba(148,163,184,0.35)"
            strokeDasharray="3 3"
          />
          <polygon points={areaPoints} fill="rgba(56,189,248,0.18)" />
          <polyline
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2"
            points={points}
          />
          {moves.map((m, idx) => {
            const x = moves.length === 1 ? width / 2 : (idx / (moves.length - 1)) * width;
            const clamped = Math.max(-maxCp, Math.min(maxCp, m.eval_cp));
            const y = midY - (clamped / maxCp) * (midY - 6);
            const isActive = idx === selectedIndex;
            const dotColor =
              m.classification === "brilliant"
                ? "#22d3ee"
                : m.classification === "great"
                  ? "#60a5fa"
                  : m.classification === "blunder"
                    ? "#f43f5e"
                    : m.classification === "mistake"
                      ? "#f59e0b"
                      : isActive
                        ? "#ffffff"
                        : "#38bdf8";
            return (
              <circle
                key={m.ply}
                cx={x}
                cy={y}
                r={isActive ? 4 : 2.2}
                fill={dotColor}
                className="cursor-pointer"
                onClick={() => onSelectPly(m.ply)}
              />
            );
          })}
        </svg>
      </div>

      <div className="mt-2.5 flex flex-col gap-1 rounded border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            Nước {Math.ceil(selectedMove.ply / 2)}.{selectedMove.ply % 2 === 1 ? "" : ".."}{" "}
            {selectedMove.san}
          </span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300">
              {formatEvalLabel(selectedMove)}
            </span>
            <Badge tone={selectedMeta.tone}>
              {selectedMeta.symbol} {selectedMeta.label}
            </Badge>
          </div>
        </div>
        {selectedMove.best_san && selectedMove.classification !== "best" && (
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
            Gợi ý tốt nhất: <strong className="text-sky-600 dark:text-sky-400">{selectedMove.best_san}</strong>{" "}
            (mất {(selectedMove.cp_loss / 100).toFixed(2)} điểm)
          </p>
        )}
      </div>
    </div>
  );
}
