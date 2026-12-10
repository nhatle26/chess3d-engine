"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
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
      <div className="flex aspect-square w-full max-w-[min(78vh,820px)] items-center justify-center rounded-xl border border-slate-300 bg-slate-200 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        Đang tải bàn cờ 3D...
      </div>
    ),
  },
);

const INITIAL_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export default function HomePage() {
  const [viewMode, setViewMode] = useState<"2d" | "3d">("2d");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const { user, isAuthLoading, authError, login, register, logout, clearAuthError } = useAuth();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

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

  const bottomLabel =
    game?.mode === "pve"
      ? `${user?.username ?? "Bạn"} (${boardOrientation === "white" ? "Trắng" : "Đen"})`
      : "Người chơi 1 (Trắng)";

  const topLabel =
    game?.mode === "pve"
      ? game.engine === "stockfish"
        ? `Stockfish 17 (Elo ${game.elo ?? 1500})`
        : "Minimax AI (Tự viết)"
      : "Người chơi 2 (Đen)";

  const topTurnColor = boardOrientation === "white" ? "black" : "white";
  const bottomTurnColor = boardOrientation;

  return (
    <main className="flex min-h-screen w-full flex-col px-4 py-4 sm:px-6 lg:px-8">
      <ToastBanner message={error} onDismiss={clearError} />

      <header className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-300 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-50">
            Chess AI
          </h1>
          <span className="hidden rounded-md bg-slate-200 px-2.5 py-0.5 text-xs text-slate-700 sm:inline dark:bg-slate-800/80 dark:text-slate-300">
            2D / 3D · Stockfish 17 &amp; Minimax
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs dark:border-slate-700 dark:bg-slate-900">
            {(["light", "dark"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTheme(t)}
                className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition ${
                  theme === t
                    ? "bg-sky-600 text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                {t === "light" ? "Nền sáng" : "Nền tối"}
              </button>
            ))}
          </div>

          <div className="flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs dark:border-slate-700 dark:bg-slate-900">
            {(["2d", "3d"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`cursor-pointer rounded-md px-3 py-1 font-medium uppercase transition ${
                  viewMode === mode
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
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

      <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(520px,1fr)_350px] xl:grid-cols-[310px_minmax(0,1fr)_360px] 2xl:grid-cols-[350px_minmax(0,1fr)_400px]">
        <div className="order-3 xl:order-1">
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

        <div className="order-1 flex flex-col items-center xl:order-2">
          <div className="w-full max-w-[min(78vh,820px)]">
            <div className="mb-2 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
              <div className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                <span
                  className={`h-3 w-3 rounded-sm border border-slate-500 ${
                    topTurnColor === "white" ? "bg-white" : "bg-slate-800"
                  }`}
                />
                <span>{topLabel}</span>
              </div>
              {game?.status === "ongoing" && game.turn === topTurnColor && (
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {isAiThinking ? "Đang nghĩ..." : "Tới lượt"}
                </span>
              )}
            </div>

            {viewMode === "3d" ? (
              <ChessBoard3D
                fen={displayedFen}
                turn={game?.turn ?? "white"}
                boardOrientation={boardOrientation}
                isCheck={replayPly === null && (game?.is_check ?? false)}
                lastMove={displayedLastMove}
                legalMoves={activeLegalMoves}
                theme={theme}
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

            <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
              <div className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                <span
                  className={`h-3 w-3 rounded-sm border border-slate-500 ${
                    bottomTurnColor === "white" ? "bg-white" : "bg-slate-800"
                  }`}
                />
                <span>{bottomLabel}</span>
              </div>
              {game?.status === "ongoing" && game.turn === bottomTurnColor && (
                <span className="rounded bg-sky-500/20 px-2 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-300">
                  Lượt của bạn
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="order-2 xl:order-3">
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
        </div>
      </section>
    </main>
  );
}
