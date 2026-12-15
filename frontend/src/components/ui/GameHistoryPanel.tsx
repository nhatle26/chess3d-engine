"use client";

import { useState } from "react";
import { GameReviewPanel } from "@/components/ui/GameReviewPanel";
import { MoveList } from "@/components/ui/MoveList";
import { StatsPanel } from "@/components/ui/StatsPanel";
import { Badge, Button, Card, SegmentedControl } from "@/components/ui/primitives";
import { formatDateTimeVi, formatEngineLabel, formatSavedGameResult } from "@/lib/labels";
import type {
  GameReviewResponse,
  GameStateResponse,
  GameSummaryItem,
  UserStatsResponse,
} from "@/types/game";

export interface GameHistoryPanelProps {
  currentGame: GameStateResponse | null;
  savedGames: GameSummaryItem[];
  replayPly: number | null;
  review?: GameReviewResponse | null;
  isReviewing?: boolean;
  stats?: UserStatsResponse | null;
  onSelectGame: (gameId: string) => void;
  onChangeReplayPly: (ply: number | null) => void;
  onExportPgn: (gameId: string) => Promise<string | null>;
  onForkFromPly?: (ply: number) => void;
  onAnalyzeGame?: () => void;
  onCloseReview?: () => void;
  onNotify?: (message: string, tone: "info" | "success" | "error") => void;
}

export function GameHistoryPanel({
  currentGame,
  savedGames,
  replayPly,
  review = null,
  isReviewing = false,
  stats = null,
  onSelectGame,
  onChangeReplayPly,
  onExportPgn,
  onForkFromPly,
  onAnalyzeGame,
  onCloseReview,
  onNotify,
}: GameHistoryPanelProps) {
  const [pgnText, setPgnText] = useState<string | null>(null);
  const [showPgn, setShowPgn] = useState<boolean>(false);
  const [hiddenGameIds, setHiddenGameIds] = useState<string[]>([]);
  const [historyTab, setHistoryTab] = useState<"games" | "stats">("games");
  const totalMoves = currentGame?.moves.length ?? 0;
  const activePly = replayPly ?? totalMoves;
  const visibleSavedGames = savedGames.filter(
    (item) =>
      (item.move_count >= 2 || item.status !== "ongoing") &&
      !hiddenGameIds.includes(item.game_id),
  );

  const loadPgn = async (): Promise<string | null> => {
    if (!currentGame) {
      return null;
    }
    const pgn = await onExportPgn(currentGame.game_id);
    if (pgn) {
      setPgnText(pgn);
    }
    return pgn;
  };

  const handleTogglePgn = async () => {
    if (showPgn) {
      setShowPgn(false);
      return;
    }
    const pgn = await loadPgn();
    if (pgn) {
      setShowPgn(true);
    }
  };

  const handleCopyPgn = async () => {
    const pgn = pgnText ?? (await loadPgn());
    if (!pgn) {
      return;
    }
    try {
      await navigator.clipboard.writeText(pgn);
      onNotify?.("Đã sao chép PGN vào bộ nhớ tạm.", "success");
    } catch {
      onNotify?.("Không thể sao chép PGN trên trình duyệt này.", "error");
    }
  };

  const handleDownloadPgn = async () => {
    if (!currentGame) {
      return;
    }
    const pgn = await loadPgn();
    if (!pgn) {
      return;
    }
    const blob = new Blob([pgn], { type: "application/x-chess-pgn;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `chess-${currentGame.game_id.slice(0, 8)}.pgn`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="flex w-full flex-col gap-4">
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Lịch sử &amp; Xem lại
            </h3>
            <p className="text-xs font-medium tabular-nums text-slate-600 dark:text-slate-400">
              {replayPly !== null
                ? `Đang xem nước ${activePly}/${totalMoves}`
                : `Nước mới nhất (${totalMoves})`}
            </p>
          </div>
          {replayPly !== null && (
            <Button variant="primary" size="sm" onClick={() => onChangeReplayPly(null)}>
              Chơi tiếp
            </Button>
          )}
        </div>

        <MoveList
          moves={currentGame?.moves ?? []}
          activePly={replayPly}
          reviewMoves={review?.moves ?? []}
          onSelectPly={(ply) => onChangeReplayPly(ply)}
        />

        <div className="mt-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 bg-slate-100 p-0 text-slate-700 transition-colors hover:bg-slate-200 active:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700/60 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              aria-label="Về nước đầu tiên"
              title="Về nước đầu tiên (Home)"
              disabled={!currentGame || totalMoves === 0 || activePly === 0}
              onClick={() => onChangeReplayPly(0)}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="19 20 9 12 19 4 19 20" />
                <line x1="5" y1="19" x2="5" y2="5" />
              </svg>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 bg-slate-100 p-0 text-slate-700 transition-colors hover:bg-slate-200 active:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700/60 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              aria-label="Lùi một nước"
              title="Lùi một nước (←)"
              disabled={!currentGame || totalMoves === 0 || activePly <= 0}
              onClick={() => onChangeReplayPly(Math.max(0, activePly - 1))}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 bg-slate-100 p-0 text-slate-700 transition-colors hover:bg-slate-200 active:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700/60 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              aria-label="Tiến một nước"
              title="Tiến một nước (→)"
              disabled={!currentGame || totalMoves === 0 || activePly >= totalMoves}
              onClick={() => onChangeReplayPly(Math.min(totalMoves, activePly + 1))}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 bg-slate-100 p-0 text-slate-700 transition-colors hover:bg-slate-200 active:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700/60 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              aria-label="Tới nước cuối cùng"
              title="Tới nước cuối cùng (End)"
              disabled={!currentGame || totalMoves === 0 || activePly === totalMoves}
              onClick={() => onChangeReplayPly(totalMoves)}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="5 4 15 12 5 20 5 4" />
                <line x1="19" y1="5" x2="19" y2="19" />
              </svg>
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:bg-slate-800"
              disabled={!currentGame}
              onClick={() => {
                void handleTogglePgn();
              }}
            >
              {showPgn ? "Ẩn PGN" : "Xem PGN"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:bg-slate-800"
              disabled={!currentGame}
              onClick={() => {
                void handleCopyPgn();
              }}
            >
              Sao chép
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:bg-slate-800"
              disabled={!currentGame}
              aria-label="Tải tệp PGN"
              title="Tải tệp PGN"
              onClick={() => {
                void handleDownloadPgn();
              }}
            >
              Tải PGN
            </Button>
          </div>

          {currentGame && totalMoves > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {replayPly !== null && onForkFromPly && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  onClick={() => onForkFromPly(activePly)}
                >
                  Đánh lại từ đây
                </Button>
              )}
              {onAnalyzeGame && (
                <Button
                  variant="primary"
                  size="sm"
                  className="flex-1"
                  disabled={isReviewing}
                  onClick={onAnalyzeGame}
                >
                  {isReviewing ? "Đang phân tích..." : "Phân tích Stockfish"}
                </Button>
              )}
            </div>
          )}
        </div>

        {review && onCloseReview && (
          <GameReviewPanel
            review={review}
            activePly={replayPly}
            onSelectPly={(ply) => onChangeReplayPly(ply)}
            onClose={onCloseReview}
          />
        )}

        {showPgn && pgnText && (
          <pre
            tabIndex={0}
            role="region"
            aria-label="Nội dung PGN"
            className="mt-3 max-h-32 overflow-auto overscroll-contain rounded border border-slate-200 bg-slate-50 p-2 font-mono text-xs text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
          >
            {pgnText}
          </pre>
        )}
      </Card>

      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <SegmentedControl<"games" | "stats">
            ariaLabel="Lịch sử và thống kê"
            value={historyTab}
            onChange={setHistoryTab}
            className="w-full"
            options={[
              { value: "games", label: "Ván đã lưu" },
              { value: "stats", label: "Thống kê" },
            ]}
          />
        </div>

        {historyTab === "stats" ? (
          <StatsPanel stats={stats} />
        ) : (
          <div className="max-h-[340px] overflow-y-auto overscroll-contain rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60">
          {visibleSavedGames.length === 0 ? (
            <p className="py-6 text-center text-xs font-medium text-slate-600 dark:text-slate-400">
              Chưa có ván nào có nước đi được lưu.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200/80 text-xs dark:divide-slate-800/80">
              {visibleSavedGames.map((item) => {
                const isSelected = currentGame?.game_id === item.game_id;
                const resultInfo = formatSavedGameResult(item);
                const dateLabel = formatDateTimeVi(item.created_at);
                const colorLabel = item.player_color === "white" ? "Trắng" : "Đen";

                return (
                  <li key={item.game_id} className="group relative flex items-center">
                    <button
                      type="button"
                      onClick={() => onSelectGame(item.game_id)}
                      className={`flex w-full cursor-pointer flex-col gap-1.5 py-2.5 pr-11 pl-3 text-left transition-colors hover:bg-slate-200/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800/70 ${
                        isSelected
                          ? "bg-sky-50 text-sky-900 dark:bg-slate-800/90 dark:text-sky-200"
                          : "text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-medium text-slate-900 dark:text-slate-200">
                          {item.mode === "pve"
                            ? formatEngineLabel(item.engine, item.elo)
                            : "2 người cùng máy"}
                        </span>
                        <Badge tone={resultInfo.tone}>{resultInfo.label}</Badge>
                      </div>
                      <div className="flex w-full items-center justify-between text-xs tabular-nums">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {item.mode === "pve" ? `Cầm ${colorLabel} · ` : ""}
                          {item.move_count} nước
                        </span>
                        {dateLabel && (
                          <span className="text-slate-600 dark:text-slate-400">{dateLabel}</span>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label="Ẩn ván khỏi danh sách"
                      title="Ẩn ván khỏi danh sách"
                      onClick={() => setHiddenGameIds((prev) => [...prev, item.game_id])}
                      className="absolute right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded text-slate-500 opacity-60 transition hover:bg-slate-200 hover:text-rose-600 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:opacity-0 sm:group-hover:opacity-100 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-rose-400"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14H6L5 6" />
                        <path d="M10 11v6" />
                        <path d="M14 11v6" />
                        <path d="M9 6V4h6v2" />
                      </svg>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          </div>
        )}
      </Card>
    </section>
  );
}
