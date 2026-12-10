"use client";

import { useState } from "react";
import { MoveList } from "@/components/ui/MoveList";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { formatDateTimeVi, formatEngineLabel, formatSavedGameResult } from "@/lib/labels";
import type { GameStateResponse, GameSummaryItem } from "@/types/game";

export interface GameHistoryPanelProps {
  currentGame: GameStateResponse | null;
  savedGames: GameSummaryItem[];
  replayPly: number | null;
  onSelectGame: (gameId: string) => void;
  onChangeReplayPly: (ply: number | null) => void;
  onExportPgn: (gameId: string) => Promise<string | null>;
  onNotify?: (message: string, tone: "info" | "success" | "error") => void;
}

export function GameHistoryPanel({
  currentGame,
  savedGames,
  replayPly,
  onSelectGame,
  onChangeReplayPly,
  onExportPgn,
  onNotify,
}: GameHistoryPanelProps) {
  const [pgnText, setPgnText] = useState<string | null>(null);
  const [showPgn, setShowPgn] = useState<boolean>(false);
  const totalMoves = currentGame?.moves.length ?? 0;
  const activePly = replayPly ?? totalMoves;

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
            <p className="text-xs text-slate-500 dark:text-slate-400">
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
          onSelectPly={(ply) => onChangeReplayPly(ply)}
        />

        <div className="mt-3 flex flex-col gap-2">
          <div className="flex items-center justify-center gap-1.5">
            <Button
              size="sm"
              aria-label="Về nước đầu tiên"
              title="Về nước đầu tiên (Home)"
              disabled={!currentGame || totalMoves === 0 || activePly === 0}
              onClick={() => onChangeReplayPly(0)}
            >
              ⏮
            </Button>
            <Button
              size="sm"
              aria-label="Lùi một nước"
              title="Lùi một nước (←)"
              disabled={!currentGame || totalMoves === 0 || activePly <= 0}
              onClick={() => onChangeReplayPly(Math.max(0, activePly - 1))}
            >
              ◀
            </Button>
            <Button
              size="sm"
              aria-label="Tiến một nước"
              title="Tiến một nước (→)"
              disabled={!currentGame || totalMoves === 0 || activePly >= totalMoves}
              onClick={() => onChangeReplayPly(Math.min(totalMoves, activePly + 1))}
            >
              ▶
            </Button>
            <Button
              size="sm"
              aria-label="Tới nước cuối cùng"
              title="Tới nước cuối cùng (End)"
              disabled={!currentGame || totalMoves === 0 || activePly === totalMoves}
              onClick={() => onChangeReplayPly(totalMoves)}
            >
              ⏭
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <Button
              size="sm"
              className="h-9 rounded-md bg-slate-100 px-3 py-1.5 text-xs hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
              disabled={!currentGame}
              onClick={() => {
                void handleTogglePgn();
              }}
            >
              {showPgn ? "Ẩn PGN" : "Xem PGN"}
            </Button>
            <Button
              size="sm"
              className="h-9 rounded-md bg-slate-100 px-3 py-1.5 text-xs hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
              disabled={!currentGame}
              onClick={() => {
                void handleCopyPgn();
              }}
            >
              Sao chép
            </Button>
            <Button
              size="sm"
              className="h-9 rounded-md bg-slate-100 px-3 py-1.5 text-xs hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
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
        </div>

        {showPgn && pgnText && (
          <pre className="mt-3 max-h-32 overflow-auto rounded border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            {pgnText}
          </pre>
        )}
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
          Ván đấu đã lưu
        </h3>
        <div className="max-h-[340px] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60">
          {savedGames.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Chưa có ván nào được lưu.</p>
          ) : (
            <ul className="divide-y divide-slate-200/80 text-xs dark:divide-slate-800/80">
              {savedGames.map((item) => {
                const isSelected = currentGame?.game_id === item.game_id;
                const resultInfo = formatSavedGameResult(item);
                const dateLabel = formatDateTimeVi(item.created_at);
                const colorLabel = item.player_color === "white" ? "Trắng" : "Đen";

                return (
                  <li key={item.game_id}>
                    <button
                      type="button"
                      onClick={() => onSelectGame(item.game_id)}
                      className={`flex w-full cursor-pointer flex-col gap-1 px-3 py-2.5 text-left transition hover:bg-slate-200/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800/70 ${
                        isSelected
                          ? "bg-sky-50 text-sky-900 dark:bg-slate-800/90 dark:text-sky-200"
                          : "text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-medium">
                          {item.mode === "pve"
                            ? formatEngineLabel(item.engine, item.elo)
                            : "2 người cùng máy"}
                        </span>
                        <Badge tone={resultInfo.tone}>{resultInfo.label}</Badge>
                      </div>
                      <div className="flex w-full items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          {item.mode === "pve" ? `Cầm ${colorLabel} · ` : ""}
                          {item.move_count} nước
                        </span>
                        {dateLabel && <span>{dateLabel}</span>}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Card>
    </section>
  );
}
