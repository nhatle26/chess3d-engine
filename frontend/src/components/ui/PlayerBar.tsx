"use client";

import { Badge } from "@/components/ui/primitives";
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

      {isActiveTurn && (
        <Badge tone={isAiTurn && isAiThinking ? "warning" : "sky"}>{turnLabel}</Badge>
      )}
    </div>
  );
}
