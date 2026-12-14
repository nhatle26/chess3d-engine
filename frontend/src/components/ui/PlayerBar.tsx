"use client";

import { Badge } from "@/components/ui/primitives";
import { formatClockTime } from "@/lib/labels";
import type { TurnColor } from "@/types/game";

export interface PlayerBarProps {
  color: TurnColor;
  name: string;
  capturedPieces: string[];
  materialAdvantage: number;
  isActiveTurn: boolean;
  isAiTurn: boolean;
  isAiThinking: boolean;
  isPve: boolean;
  timeRemainingSeconds?: number | null;
}

export function PlayerBar({
  color,
  name,
  capturedPieces,
  materialAdvantage,
  isActiveTurn,
  isAiTurn,
  isAiThinking,
  isPve,
  timeRemainingSeconds = null,
}: PlayerBarProps) {
  const turnLabel = !isPve
    ? "Tới lượt"
    : isAiTurn
      ? isAiThinking
        ? "Máy đang nghĩ..."
        : "Tới lượt"
      : "Lượt của bạn";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
      <div className="flex min-w-0 flex-wrap items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
        <span
          aria-hidden="true"
          className={`h-3 w-3 shrink-0 rounded-sm border border-slate-500 ${
            color === "white" ? "bg-white" : "bg-slate-800"
          }`}
        />
        <span className="truncate">{name}</span>
        {capturedPieces.length > 0 && (
          <span
            aria-label="Quân đã bắt"
            className="text-xs tracking-tight text-slate-500 dark:text-slate-400"
          >
            {capturedPieces.join("")}
          </span>
        )}
        {materialAdvantage > 0 && (
          <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
            +{materialAdvantage}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {timeRemainingSeconds !== null && (
          <span
            aria-label={`Thời gian còn lại của ${color === "white" ? "Trắng" : "Đen"}`}
            className={`rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${
              isActiveTurn && timeRemainingSeconds <= 30
                ? "border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300"
                : isActiveTurn
                  ? "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200"
                  : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {formatClockTime(timeRemainingSeconds)}
          </span>
        )}
        {isActiveTurn && (
          <Badge tone={isAiTurn && isAiThinking ? "warning" : "sky"}>{turnLabel}</Badge>
        )}
      </div>
    </div>
  );
}
