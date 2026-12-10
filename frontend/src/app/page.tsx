"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { BoardEndOverlay } from "@/components/board/BoardEndOverlay";
import { ChessBoard2D } from "@/components/board/ChessBoard2D";
import { AuthBar } from "@/components/ui/AuthBar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { GameHistoryPanel } from "@/components/ui/GameHistoryPanel";
import { GamePanel } from "@/components/ui/GamePanel";
import { PlayerBar } from "@/components/ui/PlayerBar";
import { ToastBanner } from "@/components/ui/ToastBanner";
import { Badge, Button, SegmentedControl } from "@/components/ui/primitives";
import { useAuth } from "@/hooks/useAuth";
import { useChessGame } from "@/hooks/useChessGame";
import { computeMaterialFromFen } from "@/lib/chessMaterial";
import { formatEngineLabel } from "@/lib/labels";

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
const THEME_STORAGE_KEY = "chess_ai_theme";
const THEME_EVENT = "chess-ai-theme-change";

function subscribeTheme(callback: () => void): () => void {
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getThemeSnapshot(): "dark" | "light" {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "dark";
  }
}

function getServerThemeSnapshot(): "dark" | "light" {
  return "dark";
}

export default function HomePage() {
  const [viewMode, setViewMode] = useState<"2d" | "3d">("2d");
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);
  const [dismissedEndOverlayGameId, setDismissedEndOverlayGameId] = useState<string | null>(null);
  const [confirmStopOpen, setConfirmStopOpen] = useState<boolean>(false);
  const { user, isAuthLoading, authError, login, register, logout, clearAuthError } = useAuth();

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors in restricted contexts
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  const {
    game,
    pendingResumeGame,
    engines,
    savedGames,
    config,
    replayPly,
    isLoading,
    isSubmitting,
    isAiThinking,
    error,
    toastTone,
    updateConfig,
    startNewGame,
    abandonCurrentGame,
    confirmResumePendingGame,
    discardPendingResumeGame,
    submitMove,
    refreshSavedGames,
    openSavedGame,
    setReplayPly,
    exportPgn,
    reportError,
    clearError,
  } = useChessGame();

  const totalMoves = game?.moves.length ?? 0;

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (game && game.status === "ongoing" && game.moves.length > 0) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [game]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!game || totalMoves === 0) {
        return;
      }
      const activePly = replayPly ?? totalMoves;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setReplayPly(Math.max(0, activePly - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setReplayPly(Math.min(totalMoves, activePly + 1));
      } else if (e.key === "Home") {
        e.preventDefault();
        setReplayPly(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setReplayPly(totalMoves);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [game, totalMoves, replayPly, setReplayPly]);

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

  const boardOrientation = game
    ? game.mode === "pve"
      ? game.player_color
      : "white"
    : config.mode === "pve"
      ? config.playerColor
      : "white";

  const activeLegalMoves = replayPly === null ? (game?.legal_moves ?? []) : [];

  const material = computeMaterialFromFen(displayedFen);
  const topTurnColor = boardOrientation === "white" ? "black" : "white";
  const bottomTurnColor = boardOrientation;

  const isPve = game ? game.mode === "pve" : config.mode === "pve";
  const topLabel = isPve
    ? game
      ? formatEngineLabel(game.engine, game.elo)
      : formatEngineLabel(config.engine, config.engine === "stockfish" ? config.elo : null)
    : "Người chơi 2 (Đen)";
  const bottomLabel = isPve
    ? `${user?.username ?? "Bạn"} (${boardOrientation === "white" ? "Trắng" : "Đen"})`
    : "Người chơi 1 (Trắng)";

  const topCaptured =
    topTurnColor === "white" ? material.capturedByWhite : material.capturedByBlack;
  const bottomCaptured =
    bottomTurnColor === "white" ? material.capturedByWhite : material.capturedByBlack;

  const topAdvantage =
    topTurnColor === "white" ? material.whiteAdvantage : -material.whiteAdvantage;
  const bottomAdvantage =
    bottomTurnColor === "white" ? material.whiteAdvantage : -material.whiteAdvantage;

  const showEndOverlay =
    game !== null &&
    game.status !== "ongoing" &&
    replayPly === null &&
    dismissedEndOverlayGameId !== game.game_id;

  return (
    <main className="flex min-h-screen w-full flex-col px-3 py-4 sm:px-6 lg:px-8">
      <ToastBanner message={error} tone={toastTone} onDismiss={clearError} />

      <ConfirmDialog
        open={pendingResumeGame !== null}
        title="Tiếp tục ván đấu đang dở?"
        description={`Bạn đang có một ván đấu chưa kết thúc (${pendingResumeGame?.moves.length ?? 0} nước). Bạn muốn tiếp tục ván này hay dừng lại để chọn cài đặt mới?`}
        confirmLabel="Tiếp tục ván cũ"
        cancelLabel="Dừng ván cũ"
        onConfirm={confirmResumePendingGame}
        onCancel={discardPendingResumeGame}
      />

      <ConfirmDialog
        open={confirmStopOpen}
        title="Dừng ván hiện tại?"
        description="Ván đấu hiện tại vẫn đang diễn ra. Nếu dừng lại để tạo ván mới, các ván có quá ít nước (dưới 2 nước) sẽ không hiển thị trong lịch sử."
        confirmLabel="Dừng & chọn ván mới"
        cancelLabel="Chơi tiếp"
        onConfirm={() => {
          setConfirmStopOpen(false);
          abandonCurrentGame();
        }}
        onCancel={() => setConfirmStopOpen(false)}
      />

      <header className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-50">
            Chess AI
          </h1>
          <Badge tone="neutral" className="hidden sm:inline-flex">
            2D / 3D · Stockfish 17 &amp; Minimax
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5 border-r border-slate-300 pr-3 dark:border-slate-700/60">
            <Button
              variant="secondary"
              size="sm"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Chuyển sang nền sáng" : "Chuyển sang nền tối"}
              title={theme === "dark" ? "Chuyển sang nền sáng" : "Chuyển sang nền tối"}
            >
              {theme === "dark" ? "☀" : "☾"}
            </Button>

            <SegmentedControl<"2d" | "3d">
              ariaLabel="Chế độ hiển thị bàn cờ"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: "2d", label: "2D" },
                { value: "3d", label: "3D" },
              ]}
            />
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

      <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(500px,1fr)_350px] xl:grid-cols-[310px_minmax(0,1fr)_360px] 2xl:grid-cols-[350px_minmax(0,1fr)_400px]">
        <div className="order-3 xl:order-1">
          <GameHistoryPanel
            currentGame={game}
            savedGames={savedGames}
            replayPly={replayPly}
            onSelectGame={(gameId) => {
              setDismissedEndOverlayGameId(null);
              void openSavedGame(gameId);
            }}
            onChangeReplayPly={setReplayPly}
            onExportPgn={exportPgn}
            onNotify={(msg, tone) => reportError(msg, tone)}
          />
        </div>

        <div className="order-1 flex flex-col items-center xl:order-2">
          <div className="flex w-full max-w-[min(78vh,820px)] flex-col gap-2">
            <PlayerBar
              color={topTurnColor}
              name={topLabel}
              capturedPieces={topCaptured}
              materialAdvantage={topAdvantage}
              isActiveTurn={game?.status === "ongoing" && game.turn === topTurnColor}
              isAiTurn={Boolean(isPve)}
              isAiThinking={isAiThinking}
              isPve={Boolean(isPve)}
            />

            <div className="relative w-full">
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
                    reportError(`Illegal move '${uciMove}' for current position.`, "error");
                  }}
                />
              )}

              {showEndOverlay && (
                <BoardEndOverlay
                  game={game}
                  onNewGame={() => {
                    setDismissedEndOverlayGameId(null);
                    abandonCurrentGame();
                  }}
                  onReviewGame={() => {
                    setDismissedEndOverlayGameId(game.game_id);
                    if (game.moves.length > 0) {
                      setReplayPly(0);
                    }
                  }}
                  onClose={() => setDismissedEndOverlayGameId(game.game_id)}
                />
              )}
            </div>

            <PlayerBar
              color={bottomTurnColor}
              name={bottomLabel}
              capturedPieces={bottomCaptured}
              materialAdvantage={bottomAdvantage}
              isActiveTurn={game?.status === "ongoing" && game.turn === bottomTurnColor}
              isAiTurn={false}
              isAiThinking={false}
              isPve={Boolean(isPve)}
            />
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
              setDismissedEndOverlayGameId(null);
              void startNewGame(override);
            }}
            onRequestStopGame={() => {
              if (game && game.moves.length === 0) {
                abandonCurrentGame();
              } else {
                setConfirmStopOpen(true);
              }
            }}
          />
        </div>
      </section>
    </main>
  );
}
