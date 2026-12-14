"use client";

import type { TurnColor } from "@/types/game";

export interface EvalBarProps {
  evalCp: number;
  mateIn?: number | null;
  boardOrientation?: TurnColor;
}

function computeWhitePercent(evalCp: number, mateIn?: number | null): number {
  if (mateIn !== undefined && mateIn !== null) {
    return mateIn > 0 ? 100 : 0;
  }
  const clamped = Math.max(-1500, Math.min(1500, evalCp));
  const sigmoid = 1 / (1 + Math.exp(-0.004 * clamped));
  return Math.max(4, Math.min(96, Math.round(sigmoid * 100)));
}

function formatEvalText(evalCp: number, mateIn?: number | null): string {
  if (mateIn !== undefined && mateIn !== null) {
    return `M${Math.abs(mateIn)}`;
  }
  const val = Math.abs(evalCp / 100);
  if (val < 0.05) {
    return "0.0";
  }
  return val >= 10 ? val.toFixed(0) : val.toFixed(1);
}

export function EvalBar({
  evalCp,
  mateIn = null,
  boardOrientation = "white",
}: EvalBarProps) {
  const whitePct = computeWhitePercent(evalCp, mateIn);
  const blackPct = 100 - whitePct;
  const label = formatEvalText(evalCp, mateIn);
  const whiteWinning = mateIn !== null ? mateIn > 0 : evalCp >= 0;
  const whiteAtBottom = boardOrientation === "white";

  return (
    <div
      role="img"
      aria-label={`Thanh đánh giá ưu thế: ${whiteWinning ? "Trắng" : "Đen"} ${label}`}
      title={`Ưu thế ${whiteWinning ? "Trắng" : "Đen"} (${label})`}
      className="relative flex h-[min(74vh,88vw)] max-h-[760px] w-6 shrink-0 flex-col overflow-hidden rounded-lg border border-slate-400/70 bg-slate-900 shadow-lg select-none dark:border-slate-700"
    >
      {whiteAtBottom ? (
        <>
          <div
            style={{ height: `${blackPct}%` }}
            className="flex items-start justify-center bg-slate-800 pt-1 text-[9px] font-bold text-slate-100 transition-all duration-300"
          >
            {!whiteWinning && <span>{label}</span>}
          </div>
          <div
            style={{ height: `${whitePct}%` }}
            className="flex items-end justify-center bg-slate-100 pb-1 text-[9px] font-bold text-slate-900 transition-all duration-300"
          >
            {whiteWinning && <span>{label}</span>}
          </div>
        </>
      ) : (
        <>
          <div
            style={{ height: `${whitePct}%` }}
            className="flex items-start justify-center bg-slate-100 pt-1 text-[9px] font-bold text-slate-900 transition-all duration-300"
          >
            {whiteWinning && <span>{label}</span>}
          </div>
          <div
            style={{ height: `${blackPct}%` }}
            className="flex items-end justify-center bg-slate-800 pb-1 text-[9px] font-bold text-slate-100 transition-all duration-300"
          >
            {!whiteWinning && <span>{label}</span>}
          </div>
        </>
      )}
    </div>
  );
}
