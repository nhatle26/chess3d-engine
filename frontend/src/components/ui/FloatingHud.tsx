"use client";

import { useEffect, type ReactNode } from "react";
import { Badge, SegmentedControl } from "@/components/ui/primitives";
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
      className={`pointer-events-auto flex w-[min(270px,43vw)] flex-col gap-1.5 rounded-2xl border px-3.5 py-2.5 shadow-xl backdrop-blur-md transition-all sm:w-[285px] ${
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
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-base font-bold shadow-inner ${
              player.color === "white"
                ? "border-slate-300 bg-amber-50 text-slate-900"
                : "border-slate-600 bg-slate-800 text-amber-100"
            }`}
          >
            {player.isAi ? "🤖" : player.color === "white" ? "♔" : "♚"}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold tracking-wide text-slate-900 sm:text-sm dark:text-slate-100">
              {player.name}
            </p>
            <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-400">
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
      {/* Top HUD bar: Player Left & Opponent + Utilities Right */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 sm:p-5">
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

        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={onToggleCoordinates}
              aria-pressed={showCoordinates}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold shadow-md backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                showCoordinates
                  ? "border-amber-400/70 bg-amber-500/20 text-amber-950 dark:border-amber-400/50 dark:bg-amber-500/25 dark:text-amber-100"
                  : "border-slate-300/80 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700/70 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
              }`}
              title="Bật/tắt tọa độ bàn cờ"
            >
              {showCoordinates ? "🏷 Tọa độ: Bật" : "🏷 Tọa độ: Tắt"}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === "dark" ? "Chuyển sang nền sáng" : "Chuyển sang nền tối"}
              title={theme === "dark" ? "Chuyển sang nền sáng" : "Chuyển sang nền tối"}
              className="cursor-pointer rounded-full border border-slate-300/80 bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-md backdrop-blur-md transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700/70 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === "dark" ? "☀" : "☾"}
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer("auth")}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold shadow-md backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                activeDrawer === "auth"
                  ? "border-sky-500 bg-sky-600 text-white"
                  : "border-slate-300/80 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700/70 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
              }`}
            >
              {username ? `👤 ${username}` : "👤 Tài khoản"}
              {estimatedElo !== null && (
                <span className="ml-1.5 rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 dark:text-sky-300">
                  Elo {estimatedElo}
                </span>
              )}
            </button>
          </div>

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
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-slate-300/80 bg-white/85 px-2.5 py-1.5 shadow-2xl backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/85"
        >
          <button
            type="button"
            onClick={() => toggleDrawer("history")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              activeDrawer === "history"
                ? "bg-sky-600 text-white shadow-sm"
                : "text-slate-700 hover:bg-slate-200/80 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            <span>📜</span>
            <span>Lịch sử</span>
            {moveCount > 0 && (
              <span className="rounded-full bg-slate-900/10 px-1.5 py-0.5 font-mono text-[10px] dark:bg-white/15">
                {moveCount}
              </span>
            )}
          </button>

          <div className="h-5 w-px bg-slate-300/80 dark:bg-slate-700/80" aria-hidden="true" />

          <SegmentedControl<"2d" | "3d">
            ariaLabel="Chế độ hiển thị bàn cờ"
            value={viewMode}
            onChange={onChangeViewMode}
            options={[
              { value: "2d", label: "2D" },
              { value: "3d", label: "3D" },
            ]}
            className="rounded-full!"
          />

          {onUndo && (
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Đi lại nước vừa đi"
              className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span>↩</span>
              <span className="hidden sm:inline">Đi lại</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRotateOrFlip}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-200 dark:hover:bg-slate-800"
            title={viewMode === "3d" ? "Xoay góc nhìn 3D" : "Lật bàn cờ 2D"}
          >
            <span>🔄</span>
            <span>{viewMode === "3d" ? "Xoay camera" : "Lật bàn"}</span>
          </button>

          <div className="h-5 w-px bg-slate-300/80 dark:bg-slate-700/80" aria-hidden="true" />

          <button
            type="button"
            onClick={() => toggleDrawer("settings")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              activeDrawer === "settings"
                ? "bg-sky-600 text-white shadow-sm"
                : !hasOngoingGame
                  ? "bg-amber-600 text-white shadow-sm hover:bg-amber-500"
                  : "text-slate-700 hover:bg-slate-200/80 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            <span>⚙️</span>
            <span>{hasOngoingGame ? "Cài đặt / Ván mới" : "Bắt đầu ván mới"}</span>
          </button>
        </nav>
      </div>

      {/* Slide-over Drawer for History / Settings / Auth */}
      {activeDrawer !== null && (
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
