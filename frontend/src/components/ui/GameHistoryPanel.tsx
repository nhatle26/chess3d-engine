"use client";

import { useState } from "react";
import type { GameStateResponse, GameSummaryItem } from "@/types/game";

export interface GameHistoryPanelProps {
  currentGame: GameStateResponse | null;
  savedGames: GameSummaryItem[];
  replayPly: number | null;
  onSelectGame: (gameId: string) => void;
  onChangeReplayPly: (ply: number | null) => void;
  onExportPgn: (gameId: string) => Promise<string | null>;
}

export function GameHistoryPanel({
  currentGame,
  savedGames,
  replayPly,
  onSelectGame,
  onChangeReplayPly,
  onExportPgn,
}: GameHistoryPanelProps) {
  const [pgnPreview, setPgnPreview] = useState<string | null>(null);
  const totalMoves = currentGame?.moves.length ?? 0;
  const activePly = replayPly ?? totalMoves;

  const handleDownloadPgn = async () => {
    if (!currentGame) {
      return;
    }
    const pgn = await onExportPgn(currentGame.game_id);
    if (!pgn) {
      return;
    }
    setPgnPreview(pgn);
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
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Xem lại nước đi &amp; PGN
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {replayPly !== null
                ? `Đang xem nước ${activePly}/${totalMoves} (khóa đi quân)`
                : `Đang ở nước mới nhất (${totalMoves})`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void handleDownloadPgn();
            }}
            disabled={!currentGame}
            className="cursor-pointer rounded-md border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-800 transition hover:bg-slate-200 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Tải PGN
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!currentGame || totalMoves === 0 || activePly === 0}
            onClick={() => onChangeReplayPly(0)}
            className="cursor-pointer rounded bg-slate-200 px-2.5 py-1 text-xs text-slate-800 hover:bg-slate-300 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            |&lt; Đầu
          </button>
          <button
            type="button"
            disabled={!currentGame || totalMoves === 0 || activePly <= 0}
            onClick={() => onChangeReplayPly(Math.max(0, activePly - 1))}
            className="cursor-pointer rounded bg-slate-200 px-2.5 py-1 text-xs text-slate-800 hover:bg-slate-300 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            &lt; Lùi
          </button>
          <button
            type="button"
            disabled={!currentGame || totalMoves === 0 || activePly >= totalMoves}
            onClick={() => onChangeReplayPly(Math.min(totalMoves, activePly + 1))}
            className="cursor-pointer rounded bg-slate-200 px-2.5 py-1 text-xs text-slate-800 hover:bg-slate-300 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Tiến &gt;
          </button>
          <button
            type="button"
            disabled={!currentGame || totalMoves === 0 || activePly === totalMoves}
            onClick={() => onChangeReplayPly(totalMoves)}
            className="cursor-pointer rounded bg-slate-200 px-2.5 py-1 text-xs text-slate-800 hover:bg-slate-300 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cuối &gt;|
          </button>
          {replayPly !== null && (
            <button
              type="button"
              onClick={() => onChangeReplayPly(null)}
              className="ml-auto cursor-pointer rounded bg-sky-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-sky-500"
            >
              Chơi tiếp
            </button>
          )}
        </div>

        {pgnPreview && (
          <pre className="mt-3 max-h-28 overflow-auto rounded border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            {pgnPreview}
          </pre>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900/90">
        <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
          Ván đấu đã lưu
        </h3>
        <div className="max-h-[420px] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60">
          {savedGames.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Chưa có ván nào được lưu.</p>
          ) : (
            <ul className="divide-y divide-slate-200/80 text-xs dark:divide-slate-800/80">
              {savedGames.map((item) => {
                const isSelected = currentGame?.game_id === item.game_id;
                return (
                  <li key={item.game_id}>
                    <button
                      type="button"
                      onClick={() => onSelectGame(item.game_id)}
                      className={`flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-left transition hover:bg-slate-200/60 dark:hover:bg-slate-800/70 ${
                        isSelected
                          ? "bg-sky-50 text-sky-700 dark:bg-slate-800/90 dark:text-sky-300"
                          : "text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <span>
                        {item.mode === "pve"
                          ? `PvE (${item.engine ?? "AI"}${item.elo ? ` ${item.elo}` : ""})`
                          : "2 người"}{" "}
                        · {item.move_count} nước
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {item.result ?? item.status}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
