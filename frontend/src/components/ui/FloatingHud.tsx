"use client";

import { useEffect, type ReactNode } from "react";
import { Badge } from "@/components/ui/primitives";
import { ThemeSwitch } from "@/components/ui/ThemeSwitch";
import { ViewModeSwitch } from "@/components/ui/ViewModeSwitch";
import { formatClockTime } from "@/lib/labels";
import type { MoveClassification, MoveReviewItem, TurnColor } from "@/types/game";

export type HudDrawer = "history" | "settings" | "auth" | null;

export interface HudPlayerInfo {
  color: TurnColor;
  name: string;
  subtitle: string;
  capturedPieces: string[];
  materialAdvantage: number;
  isActiveTurn: boolean;
  isAi: boolean;
  isAiThinking: boolean;
  isPve: boolean;
  timeRemainingSeconds?: number | null;
}

export interface FloatingHudProps {
  topPlayer: HudPlayerInfo;
  bottomPlayer: HudPlayerInfo;
  viewMode: "2d" | "3d";
  onChangeViewMode: (mode: "2d" | "3d") => void;
  showCoordinates: boolean;
  onToggleCoordinates: () => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onRotateOrFlip: () => void;
  moveCount: number;
  replayPly?: number | null;
  isReplayMode: boolean;
  activeReviewMove?: MoveReviewItem | null;
  hasReview?: boolean;
  isReviewing?: boolean;
  onChangeReplayPly?: (ply: number | null) => void;
  onForkFromPly?: (ply: number) => void;
  onAnalyzeGame?: () => void;
  hasOngoingGame: boolean;
  username: string | null;
  estimatedElo?: number | null;
  canUndo?: boolean;
  onUndo?: () => void;
  activeDrawer: HudDrawer;
  onChangeDrawer: (drawer: HudDrawer) => void;
  drawerTitle: string;
  drawerContent: ReactNode;
}

function PlayerHudCard({
  player,
  align = "left",
}: {
  player: HudPlayerInfo;
  align?: "left" | "right";
}) {
  const turnLabel = !player.isPve
    ? "Tới lượt"
    : player.isAi
      ? player.isAiThinking
        ? "Đang nghĩ..."
        : "Tới lượt AI"
      : "Lượt của bạn";

  return (
    <div
      className={`pointer-events-auto flex w-[min(270px,46vw)] flex-col gap-1.5 rounded-2xl border px-3 py-2 shadow-xl backdrop-blur-md transition-all sm:w-[220px] sm:px-3.5 sm:py-2.5 lg:w-[285px] ${
        player.isActiveTurn
          ? "border-sky-400/70 bg-white/90 ring-2 ring-sky-400/25 dark:border-sky-400/50 dark:bg-slate-900/85"
          : "border-slate-300/80 bg-white/80 dark:border-slate-700/70 dark:bg-slate-900/75"
      }`}
    >
      <div
        className={`flex items-center justify-between gap-2 ${
          align === "right" ? "flex-row-reverse" : ""
        }`}
      >
        <div
          className={`flex min-w-0 items-center gap-2.5 ${
            align === "right" ? "flex-row-reverse text-right" : ""
          }`}
        >
          <div
            aria-hidden="true"
            className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] ${
              player.isAi
                ? "border-indigo-400/40 bg-gradient-to-br from-indigo-500/20 via-sky-500/15 to-slate-900/10 text-indigo-600 dark:border-indigo-400/35 dark:from-indigo-500/25 dark:to-slate-900/80 dark:text-indigo-300"
                : player.color === "white"
                  ? "border-amber-200/90 bg-gradient-to-br from-white via-amber-50 to-stone-200 text-slate-800"
                  : "border-slate-600/80 bg-gradient-to-br from-slate-700 to-slate-900 text-amber-100"
            }`}
          >
            {player.isAi ? (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="6" width="14" height="12" rx="3" />
                <path d="M9 10h.01M15 10h.01" strokeWidth="2.4" />
                <path d="M9.5 14.5h5" />
                <path d="M12 6V3m-3 0h6" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v3m-1.5-1.5h3" />
                <path d="M8 9c0-1.7 1.8-3 4-3s4 1.3 4 3c0 1.4-.9 2.6-2 3.3l1 5.7H9l1-5.7C8.9 11.6 8 10.4 8 9z" />
                <path d="M7 20h10" />
              </svg>
            )}
            {player.isActiveTurn && (
              <span
                className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-slate-900 ${
                  player.isAi && player.isAiThinking
                    ? "animate-pulse bg-amber-400"
                    : "bg-emerald-500"
                }`}
              />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold tracking-wide text-slate-900 sm:text-sm dark:text-slate-100">
              {player.name}
            </p>
            <p className="truncate text-[11px] font-medium tabular-nums text-slate-600 dark:text-slate-400">
              {player.subtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {player.timeRemainingSeconds !== undefined && player.timeRemainingSeconds !== null && (
            <span
              aria-label={`Đồng hồ ${player.color === "white" ? "Trắng" : "Đen"}`}
              className={`rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${
                player.isActiveTurn && player.timeRemainingSeconds <= 30
                  ? "border-rose-400 bg-rose-500/15 text-rose-600 dark:text-rose-300"
                  : player.isActiveTurn
                    ? "border-sky-400/60 bg-sky-500/15 text-sky-700 dark:text-sky-200"
                    : "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {formatClockTime(player.timeRemainingSeconds)}
            </span>
          )}
          {player.isActiveTurn && (
            <Badge tone={player.isAi && player.isAiThinking ? "warning" : "sky"} className="shrink-0">
              {turnLabel}
            </Badge>
          )}
        </div>
      </div>

      {(player.capturedPieces.length > 0 || player.materialAdvantage > 0) && (
        <div
          className={`flex items-center gap-1.5 border-t border-slate-200/70 pt-1 text-xs dark:border-slate-700/60 ${
            align === "right" ? "justify-end" : "justify-start"
          }`}
        >
          {player.capturedPieces.length > 0 && (
            <span
              aria-label="Quân đã bắt"
              className="truncate tracking-tight text-slate-600 dark:text-slate-300"
            >
              {player.capturedPieces.join("")}
            </span>
          )}
          {player.materialAdvantage > 0 && (
            <span className="font-mono text-[11px] font-bold text-sky-600 dark:text-sky-300">
              +{player.materialAdvantage}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function FloatingHud({
  topPlayer,
  bottomPlayer,
  viewMode,
  onChangeViewMode,
  showCoordinates,
  onToggleCoordinates,
  theme,
  onToggleTheme,
  onRotateOrFlip,
  moveCount,
  replayPly = null,
  isReplayMode,
  activeReviewMove = null,
  hasReview = false,
  isReviewing = false,
  onChangeReplayPly,
  onForkFromPly,
  onAnalyzeGame,
  hasOngoingGame,
  username,
  estimatedElo = null,
  canUndo = false,
  onUndo,
  activeDrawer,
  onChangeDrawer,
  drawerTitle,
  drawerContent,
}: FloatingHudProps) {
  useEffect(() => {
    if (!activeDrawer) {
      return;
    }
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onChangeDrawer(null);
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [activeDrawer, onChangeDrawer]);

  const toggleDrawer = (target: Exclude<HudDrawer, null>) => {
    onChangeDrawer(activeDrawer === target ? null : target);
  };

  return (
    <>
      {/* Top HUD bar: Player Left, Utilities Center (on md+), Opponent Right */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-2 p-3 sm:p-5 md:grid md:grid-cols-[1fr_auto_1fr] md:items-start">
        <div className="flex items-start justify-between gap-2 md:block">
          <div className="flex flex-col items-start gap-2">
            <PlayerHudCard player={bottomPlayer} align="left" />
            {isReplayMode && (
              <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-1 text-[11px] font-semibold text-amber-900 backdrop-blur-md dark:text-amber-200">
                <span>
                  Đang xem lại ({replayPly ?? moveCount}/{moveCount})
                </span>
                {onChangeReplayPly && (
                  <button
                    type="button"
                    onClick={() => onChangeReplayPly(null)}
                    className="cursor-pointer rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white transition hover:bg-amber-500"
                  >
                    Thoát xem lại
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="md:hidden">
            <PlayerHudCard player={topPlayer} align="right" />
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 md:pt-0.5">
          <button
            type="button"
            onClick={onToggleCoordinates}
            aria-pressed={showCoordinates}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-md backdrop-blur-md transition active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              showCoordinates
                ? "border-amber-400/70 bg-amber-500/20 text-amber-950 dark:border-amber-400/50 dark:bg-amber-500/25 dark:text-amber-100"
                : "border-slate-300/80 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700/70 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
            title="Bật/tắt tọa độ bàn cờ"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18" />
            </svg>
            <span>{showCoordinates ? "Tọa độ: Bật" : "Tọa độ: Tắt"}</span>
          </button>

          <ThemeSwitch isDark={theme === "dark"} onToggle={onToggleTheme} />

          <button
            type="button"
            onClick={() => toggleDrawer("auth")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-md backdrop-blur-md transition active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              activeDrawer === "auth"
                ? "border-sky-500 bg-sky-600 text-white"
                : "border-slate-300/80 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700/70 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span>{username ?? "Tài khoản"}</span>
            {estimatedElo !== null && (
              <span className="rounded-full bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 dark:text-sky-300">
                Elo {estimatedElo}
              </span>
            )}
          </button>
        </div>

        <div className="hidden justify-end md:flex">
          <PlayerHudCard player={topPlayer} align="right" />
        </div>
      </div>

      {/* Bottom Floating Pill Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 p-3 sm:p-5">
        {isReplayMode && activeReviewMove && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-full border border-slate-300/80 bg-white/95 px-3.5 py-1.5 text-xs shadow-lg backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/95">
            {(() => {
              const cls: Record<MoveClassification, { symbol: string; text: string; pill: string }> = {
                brilliant: {
                  symbol: "!!",
                  text: "Nước thiên tài",
                  pill: "bg-cyan-500 text-slate-950",
                },
                great: {
                  symbol: "!",
                  text: "Nước tuyệt vời",
                  pill: "bg-blue-600 text-white",
                },
                best: {
                  symbol: "★",
                  text: "Nước tốt nhất",
                  pill: "bg-emerald-600 text-white",
                },
                good: {
                  symbol: "✓",
                  text: "Nước hay",
                  pill: "bg-teal-600 text-white",
                },
                inaccuracy: {
                  symbol: "?!",
                  text: "Thiếu chính xác",
                  pill: "bg-amber-500 text-slate-950",
                },
                mistake: {
                  symbol: "?",
                  text: "Sai lầm",
                  pill: "bg-orange-500 text-white",
                },
                blunder: {
                  symbol: "??",
                  text: "Sai nghiêm trọng",
                  pill: "bg-rose-600 text-white",
                },
              };
              const meta = cls[activeReviewMove.classification];
              const fromSq = activeReviewMove.best_move?.slice(0, 2);
              const toSq = activeReviewMove.best_move?.slice(2, 4);
              return (
                <>
                  <span className={`rounded-full px-2 py-0.5 font-sans text-[11px] font-extrabold ${meta.pill}`}>
                    {meta.symbol}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {activeReviewMove.san}: {meta.text}
                  </span>
                  {activeReviewMove.classification !== "best" &&
                    activeReviewMove.classification !== "brilliant" &&
                    activeReviewMove.classification !== "great" &&
                    fromSq &&
                    toSq && (
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      · Nước tốt nhất:{" "}
                      <strong className="font-mono">
                        {fromSq} → {toSq}
                      </strong>
                      {activeReviewMove.best_san ? ` (${activeReviewMove.best_san})` : ""}
                    </span>
                  )}
                </>
              );
            })()}
          </div>
        )}
        {isReplayMode && onChangeReplayPly && moveCount > 0 && (
          <div
            aria-label="Điều khiển xem lại nhanh"
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-full border border-slate-300/80 bg-white/90 px-2.5 py-1 shadow-xl backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/90"
          >
            <button
              type="button"
              aria-label="Về nước đầu tiên"
              title="Về nước đầu (Home)"
              disabled={(replayPly ?? moveCount) <= 0}
              onClick={() => onChangeReplayPly(0)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              ⏮
            </button>
            <button
              type="button"
              aria-label="Lùi một nước"
              title="Lùi 1 nước (←)"
              disabled={(replayPly ?? moveCount) <= 0}
              onClick={() => onChangeReplayPly(Math.max(0, (replayPly ?? moveCount) - 1))}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              ◀
            </button>
            <span className="px-2 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
              {replayPly ?? moveCount}/{moveCount}
            </span>
            <button
              type="button"
              aria-label="Tiến một nước"
              title="Tiến 1 nước (→)"
              disabled={(replayPly ?? moveCount) >= moveCount}
              onClick={() => onChangeReplayPly(Math.min(moveCount, (replayPly ?? moveCount) + 1))}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              ▶
            </button>
            <button
              type="button"
              aria-label="Tới nước cuối cùng"
              title="Tới nước cuối (End)"
              disabled={(replayPly ?? moveCount) >= moveCount}
              onClick={() => onChangeReplayPly(moveCount)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              ⏭
            </button>
            {!hasReview && onAnalyzeGame && (
              <>
                <div className="mx-1 h-4 w-px bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
                <button
                  type="button"
                  disabled={isReviewing}
                  onClick={onAnalyzeGame}
                  className="cursor-pointer rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isReviewing ? "Đang phân tích..." : "Phân tích nước đi"}
                </button>
              </>
            )}
            {onForkFromPly && (
              <>
                <div className="mx-1 h-4 w-px bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => onForkFromPly(replayPly ?? moveCount)}
                  className="cursor-pointer rounded-full bg-sky-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-sky-500"
                >
                  Đánh lại từ đây
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onChangeReplayPly(null)}
              className="cursor-pointer rounded-full border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Chơi tiếp
            </button>
          </div>
        )}
        <nav
          aria-label="Thanh điều khiển bàn cờ"
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-slate-300/80 bg-white/90 px-2.5 py-1.5 shadow-[0_16px_40px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.7)] backdrop-blur-xl dark:border-white/15 dark:bg-slate-900/90 dark:shadow-[0_16px_40px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)]"
        >
          <button
            type="button"
            onClick={() => toggleDrawer("history")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              activeDrawer === "history"
                ? "bg-sky-600 text-white shadow-sm"
                : "text-slate-700 hover:bg-slate-200/80 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M12 7v5l3 2" />
            </svg>
            <span>Lịch sử</span>
            {moveCount > 0 && (
              <span className="rounded-full bg-slate-900/10 px-1.5 py-0.5 font-mono text-[10px] tabular-nums dark:bg-white/15">
                {moveCount}
              </span>
            )}
          </button>

          <div className="h-5 w-px bg-slate-300/80 dark:bg-slate-700/80" aria-hidden="true" />

          <ViewModeSwitch value={viewMode} onChange={onChangeViewMode} />

          {onUndo && (
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Đi lại nước vừa đi"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200/80 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 14L4 9l5-5" />
                <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
              </svg>
              <span className="hidden sm:inline">Đi lại</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRotateOrFlip}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200/80 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-200 dark:hover:bg-slate-800"
            title={viewMode === "3d" ? "Xoay góc nhìn 3D" : "Lật bàn cờ 2D"}
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
              <path d="M16 16h5v5" />
            </svg>
            <span>{viewMode === "3d" ? "Xoay camera" : "Lật bàn"}</span>
          </button>

          <div className="hidden h-5 w-px bg-slate-300/80 sm:block dark:bg-slate-700/80" aria-hidden="true" />

          <button
            type="button"
            onClick={() => toggleDrawer("settings")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              activeDrawer === "settings"
                ? "bg-sky-600 text-white shadow-sm"
                : !hasOngoingGame
                  ? "bg-gradient-to-b from-amber-500 to-amber-600 text-white shadow-[0_4px_14px_rgba(245,158,11,0.35),inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-105"
                  : "text-slate-700 hover:bg-slate-200/80 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            {hasOngoingGame ? (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="6 3 20 12 6 21 6 3" />
              </svg>
            )}
            <span>{hasOngoingGame ? "Cài đặt / Ván mới" : "Bắt đầu ván mới"}</span>
          </button>
        </nav>
      </div>

      {/* Centered Auth Popup */}
      {activeDrawer === "auth" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Đóng hộp thoại tài khoản"
            onClick={() => onChangeDrawer(null)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={drawerTitle}
            className="relative z-10 w-full max-w-[360px]"
          >
            {drawerContent}
          </div>
        </div>
      )}

      {/* Slide-over Drawer for History / Settings */}
      {(activeDrawer === "history" || activeDrawer === "settings") && (
        <div className="fixed inset-0 z-30 flex justify-end">
          <button
            type="button"
            aria-label="Đóng bảng"
            onClick={() => onChangeDrawer(null)}
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px] transition-opacity"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={drawerTitle}
            className="relative z-10 flex h-full w-full max-w-[400px] flex-col border-l border-slate-300/80 bg-slate-50/95 p-4 shadow-2xl backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-950/95"
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                {drawerTitle}
              </h2>
              <button
                type="button"
                onClick={() => onChangeDrawer(null)}
                className="cursor-pointer rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Đóng ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-0.5">{drawerContent}</div>
          </aside>
        </div>
      )}
    </>
  );
}
