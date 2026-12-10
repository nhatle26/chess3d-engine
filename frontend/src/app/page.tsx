"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { ChessBoard2D } from "@/components/board/ChessBoard2D";
import { AuthBar } from "@/components/ui/AuthBar";
import { GameHistoryPanel } from "@/components/ui/GameHistoryPanel";
import { GamePanel } from "@/components/ui/GamePanel";
import { ToastBanner } from "@/components/ui/ToastBanner";
import { useAuth } from "@/hooks/useAuth";
import { useChessGame } from "@/hooks/useChessGame";

const ChessBoard3D = dynamic(
  () => import("@/components/board/ChessBoard3D").then((mod) => mod.ChessBoard3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[520px] w-full max-w-[640px] items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-sm text-slate-400 sm:h-[620px]">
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
    reportError,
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
  const activeLegalMoves = replayPly === null ? (game?.legal_moves ?? []) : [];

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-4 py-5 sm:px-6 lg:px-8">
      <ToastBanner message={error} onDismiss={clearError} />

      <header className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">Chess AI</h1>
          <p className="text-xs text-slate-400 sm:text-sm">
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

      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(440px,640px)_340px] xl:grid-cols-[minmax(520px,640px)_340px_1fr]">
        <div className="flex justify-center">
          {viewMode === "3d" ? (
            <ChessBoard3D
              fen={displayedFen}
              turn={game?.turn ?? "white"}
              boardOrientation={boardOrientation}
              isCheck={replayPly === null && (game?.is_check ?? false)}
              lastMove={displayedLastMove}
              legalMoves={activeLegalMoves}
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
              legalMoves={activeLegalMoves}
              disabled={isBoardDisabled}
              onMove={(uciMove) => {
                void submitMove(uciMove);
              }}
              onIllegalMove={(uciMove) => {
                reportError(`Illegal move '${uciMove}' for current position.`);
              }}
            />
          )}
        </div>

        <GamePanel
          game={game}
          engines={engines}
          config={config}
          isLoading={isLoading}
          isSubmitting={isSubmitting}
          isAiThinking={isAiThinking}
          onUpdateConfig={updateConfig}
          onNewGame={(override) => {
            void startNewGame(override);
          }}
        />

        <div className="lg:col-span-2 xl:col-span-1">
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
        </div>
      </section>
    </main>
  );
}
