"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { ChessBoard2D } from "@/components/board/ChessBoard2D";
import { AuthBar } from "@/components/ui/AuthBar";
import { GameHistoryPanel } from "@/components/ui/GameHistoryPanel";
import { GamePanel } from "@/components/ui/GamePanel";
import { useAuth } from "@/hooks/useAuth";
import { useChessGame } from "@/hooks/useChessGame";

const ChessBoard3D = dynamic(
  () => import("@/components/board/ChessBoard3D").then((mod) => mod.ChessBoard3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] w-full max-w-[560px] items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-sm text-slate-400 sm:h-[540px]">
        Đang tải bàn cờ 3D...
      </div>
    ),
  },
);

const INITIAL_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export default function HomePage() {
  const [viewMode, setViewMode] = useState<"2d" | "3d">("2d");
  const { user, isAuthLoading, authError, login, register, logout, clearAuthError } = useAuth();
  const {
    game,
    engines,
    savedGames,
    config,
    replayPly,
    isLoading,
    isSubmitting,
    isAiThinking,
    error,
    updateConfig,
    startNewGame,
    submitMove,
    refreshSavedGames,
    openSavedGame,
    setReplayPly,
    exportPgn,
    clearError,
  } = useChessGame();

  const displayedFen =
    replayPly === null || !game
      ? (game?.fen ?? INITIAL_FEN)
      : replayPly === 0
        ? (game.initial_fen ?? INITIAL_FEN)
        : (game.moves[replayPly - 1]?.fen_after ?? game.fen);

  const displayedLastMove =
    replayPly === null
      ? (game?.last_move ?? null)
      : replayPly === 0
        ? null
        : (game?.moves[replayPly - 1]?.uci ?? null);

  const isBoardDisabled =
    isLoading ||
    isSubmitting ||
    isAiThinking ||
    replayPly !== null ||
    !game ||
    game.status !== "ongoing" ||
    (game.mode === "pve" && game.turn !== game.player_color);

  const boardOrientation = game?.mode === "pve" ? game.player_color : "white";

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">Chess AI</h1>
          <p className="text-sm text-slate-400">
            Bàn cờ 2D / 3D — đấu máy, lưu ván PostgreSQL &amp; xuất PGN
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-xs">
            {(["2d", "3d"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`cursor-pointer rounded-md px-3 py-1 font-medium uppercase transition ${
                  viewMode === mode
                    ? "bg-sky-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <AuthBar
            user={user}
            isAuthLoading={isAuthLoading}
            authError={authError}
            onLogin={async (u, p) => {
              const ok = await login(u, p);
              if (ok) {
                await refreshSavedGames();
              }
              return ok;
            }}
            onRegister={async (u, p) => {
              const ok = await register(u, p);
              if (ok) {
                await refreshSavedGames();
              }
              return ok;
            }}
            onLogout={() => {
              logout();
              void refreshSavedGames();
            }}
            onClearAuthError={clearAuthError}
          />
        </div>
      </header>

      <section className="flex flex-col items-center gap-6 lg:flex-row lg:items-start lg:justify-center">
        {viewMode === "3d" ? (
          <ChessBoard3D
            fen={displayedFen}
            turn={game?.turn ?? "white"}
            boardOrientation={boardOrientation}
            isCheck={replayPly === null && (game?.is_check ?? false)}
            lastMove={displayedLastMove}
            disabled={isBoardDisabled}
            onMove={(uciMove) => {
              void submitMove(uciMove);
            }}
          />
        ) : (
          <ChessBoard2D
            fen={displayedFen}
            turn={game?.turn ?? "white"}
            boardOrientation={boardOrientation}
            isCheck={replayPly === null && (game?.is_check ?? false)}
            lastMove={displayedLastMove}
            disabled={isBoardDisabled}
            onMove={(uciMove) => {
              void submitMove(uciMove);
            }}
          />
        )}
        <GamePanel
          game={game}
          engines={engines}
          config={config}
          isLoading={isLoading}
          isSubmitting={isSubmitting}
          isAiThinking={isAiThinking}
          error={error}
          onUpdateConfig={updateConfig}
          onNewGame={(override) => {
            void startNewGame(override);
          }}
          onClearError={clearError}
        />
      </section>

      <GameHistoryPanel
        currentGame={game}
        savedGames={savedGames}
        replayPly={replayPly}
        onSelectGame={(gameId) => {
          void openSavedGame(gameId);
        }}
        onChangeReplayPly={setReplayPly}
        onExportPgn={exportPgn}
      />
    </main>
  );
}
