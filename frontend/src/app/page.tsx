"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { BoardEndOverlay } from "@/components/board/BoardEndOverlay";
import { ChessBoard2D } from "@/components/board/ChessBoard2D";
import { EvalBar } from "@/components/board/EvalBar";
import { AuthBar } from "@/components/ui/AuthBar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FloatingHud, type HudDrawer } from "@/components/ui/FloatingHud";
import { GameHistoryPanel } from "@/components/ui/GameHistoryPanel";
import { GamePanel } from "@/components/ui/GamePanel";
import { PlayerBar } from "@/components/ui/PlayerBar";
import { ThemeSwitch } from "@/components/ui/ThemeSwitch";
import { ToastBanner } from "@/components/ui/ToastBanner";
import { ViewModeSwitch } from "@/components/ui/ViewModeSwitch";
import { useAuth } from "@/hooks/useAuth";
import { useChessGame } from "@/hooks/useChessGame";
import { computeMaterialFromFen } from "@/lib/chessMaterial";
import { formatEngineLabel } from "@/lib/labels";

const ChessBoard3D = dynamic(
  () => import("@/components/board/ChessBoard3D").then((mod) => mod.ChessBoard3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-slate-200 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-400">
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
  const [hasMounted3D, setHasMounted3D] = useState<boolean>(false);
  const [showCoordinates, setShowCoordinates] = useState<boolean>(true);
  const [manualFlip, setManualFlip] = useState<boolean>(false);
  const [cameraAngleStep, setCameraAngleStep] = useState<number>(0);
  const [activeDrawer, setActiveDrawer] = useState<HudDrawer>(null);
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
    stats,
    review,
    isReviewing,
    whiteTimeLeft,
    blackTimeLeft,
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
    undoLastMove,
    forkFromPly,
    analyzeCurrentGame,
    clearReview,
    refreshStats,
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
      if (e.key === "Escape" && activeDrawer !== null) {
        e.preventDefault();
        setActiveDrawer(null);
        return;
      }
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
  }, [game, totalMoves, replayPly, setReplayPly, activeDrawer]);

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

  const baseOrientation = game
    ? game.mode === "pve"
      ? game.player_color
      : "white"
    : config.mode === "pve"
      ? config.playerColor
      : "white";

  const boardOrientation = manualFlip
    ? baseOrientation === "white"
      ? "black"
      : "white"
    : baseOrientation;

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

  const topSubtitle = isPve
    ? game
      ? `AI · ${game.turn === topTurnColor ? "Đang giữ lượt" : "Chờ lượt"}`
      : "Sẵn sàng"
    : topTurnColor === "white"
      ? "Quân Trắng"
      : "Quân Đen";

  const bottomSubtitle = isPve
    ? `${bottomTurnColor === "white" ? "Quân Trắng" : "Quân Đen"} · ${totalMoves} nước`
    : `${bottomTurnColor === "white" ? "Quân Trắng" : "Quân Đen"} · ${totalMoves} nước`;

  const drawerTitle =
    activeDrawer === "history"
      ? "Lịch sử & Nước đi"
      : activeDrawer === "settings"
        ? "Cài đặt ván đấu"
        : activeDrawer === "auth"
          ? "Tài khoản"
          : "";

  const activeReviewMove =
    replayPly !== null && replayPly >= 1 && review
      ? (review.moves[replayPly - 1] ?? null)
      : null;
  const suggestedMove =
    activeReviewMove &&
    activeReviewMove.classification !== "best" &&
    activeReviewMove.classification !== "brilliant" &&
    activeReviewMove.classification !== "great"
      ? activeReviewMove.best_move
      : null;

  const evalBarTarget =
    review && review.moves.length > 0
      ? replayPly === 0
        ? { eval_cp: 0, mate_in: null }
        : (activeReviewMove ?? review.moves[review.moves.length - 1])
      : { eval_cp: material.whiteAdvantage * 100, mate_in: null };

  const canUndo =
    game !== null &&
    game.moves.length > 0 &&
    replayPly === null &&
    !isLoading &&
    !isSubmitting &&
    !isAiThinking;

  const drawerContent =
    activeDrawer === "history" ? (
      <GameHistoryPanel
        currentGame={game}
        savedGames={savedGames}
        replayPly={replayPly}
        review={review}
        isReviewing={isReviewing}
        stats={stats}
        onSelectGame={(gameId) => {
          setDismissedEndOverlayGameId(null);
          setActiveDrawer(null);
          void openSavedGame(gameId);
        }}
        onChangeReplayPly={setReplayPly}
        onExportPgn={exportPgn}
        onForkFromPly={(ply) => {
          setDismissedEndOverlayGameId(null);
          setActiveDrawer(null);
          void forkFromPly(ply);
        }}
        onAnalyzeGame={() => {
          void analyzeCurrentGame();
        }}
        onCloseReview={clearReview}
        onNotify={(msg, tone) => reportError(msg, tone)}
      />
    ) : activeDrawer === "settings" ? (
      <GamePanel
        game={game}
        engines={engines}
        config={config}
        isLoading={isLoading}
        isSubmitting={isSubmitting}
        isAiThinking={isAiThinking}
        canUndo={canUndo}
        onUpdateConfig={updateConfig}
        onNewGame={(override) => {
          setDismissedEndOverlayGameId(null);
          setActiveDrawer(null);
          void startNewGame(override);
        }}
        onRequestStopGame={() => {
          if (game && game.moves.length === 0) {
            abandonCurrentGame();
          } else {
            setConfirmStopOpen(true);
          }
        }}
        onUndo={() => {
          void undoLastMove();
        }}
      />
    ) : activeDrawer === "auth" ? (
      <AuthBar
        user={user}
        isAuthLoading={isAuthLoading}
        authError={authError}
        onClose={() => setActiveDrawer(null)}
        onLogin={async (u, p) => {
          const ok = await login(u, p);
          if (ok) {
            setActiveDrawer(null);
            await Promise.all([refreshSavedGames(), refreshStats()]);
          }
          return ok;
        }}
        onRegister={async (u, p) => {
          const ok = await register(u, p);
          if (ok) {
            setActiveDrawer(null);
            await Promise.all([refreshSavedGames(), refreshStats()]);
          }
          return ok;
        }}
        onLogout={() => {
          logout();
          void Promise.all([refreshSavedGames(), refreshStats()]);
        }}
        onClearAuthError={clearAuthError}
      />
    ) : null;

  const handleChangeViewMode = (next: "2d" | "3d") => {
    if (next === "3d") {
      setHasMounted3D(true);
    }
    setActiveDrawer(null);
    setViewMode(next);
  };

  return (
    <main
      className={
        viewMode === "3d"
          ? "relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-slate-200 dark:bg-slate-950"
          : "relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-slate-200 xl:h-auto xl:min-h-screen xl:w-full xl:justify-start xl:overflow-x-hidden xl:overflow-y-auto xl:px-6 xl:py-4 dark:bg-slate-950"
      }
    >
      {/* Shared Light/Dark background image layer for both 2D and 3D */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center transition-opacity duration-500"
        style={{
          backgroundImage:
            theme === "light"
              ? 'url("https://images.unsplash.com/photo-1566041510394-cf7c8fe21800?auto=format&fit=crop&w=1920&q=80")'
              : 'url("https://images.unsplash.com/photo-1546484396-fb3fc6f95f98?auto=format&fit=crop&w=1920&q=80")',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-slate-100/50 backdrop-blur-[1px] dark:bg-slate-950/60"
      />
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

      {/* Persistent 3D Stage (kept mounted after first 3D visit for instant 2D/3D switching) */}
      {hasMounted3D && (
        <div
          aria-hidden={viewMode !== "3d"}
          className={
            viewMode === "3d"
              ? "relative flex h-full w-full items-center justify-center"
              : "pointer-events-none invisible fixed inset-0 z-0 h-screen w-screen opacity-0"
          }
        >
          <div className="relative h-full w-full">
            <ChessBoard3D
              fen={displayedFen}
              turn={game?.turn ?? "white"}
              boardOrientation={boardOrientation}
              isCheck={replayPly === null && (game?.is_check ?? false)}
              lastMove={displayedLastMove}
              suggestedMove={suggestedMove}
              moveClassification={activeReviewMove?.classification ?? null}
              legalMoves={activeLegalMoves}
              theme={theme}
              immersive
              active={viewMode === "3d"}
              showCoordinates={showCoordinates}
              cameraAngleStep={cameraAngleStep}
              disabled={isBoardDisabled}
              onMove={(uciMove) => {
                void submitMove(uciMove);
              }}
            />
            {viewMode === "3d" && showEndOverlay && (
              <BoardEndOverlay
                game={game}
                onNewGame={() => {
                  setDismissedEndOverlayGameId(null);
                  abandonCurrentGame();
                  setActiveDrawer("settings");
                }}
                onReviewGame={() => {
                  setDismissedEndOverlayGameId(game.game_id);
                  if (game.moves.length > 0) {
                    setReplayPly(game.moves.length);
                  }
                }}
                onClose={() => setDismissedEndOverlayGameId(game.game_id)}
              />
            )}
          </div>
        </div>
      )}

      {viewMode === "2d" && (
        <div className="relative z-10 flex w-full max-w-[1600px] flex-col gap-4">
          <header className="hidden flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300/80 bg-white/85 px-4 py-2.5 shadow-lg backdrop-blur-md xl:flex dark:border-white/10 dark:bg-slate-900/80">
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-slate-50">
                Chess AI
              </h1>
              <span className="hidden rounded-full border border-slate-300/80 bg-slate-100/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 sm:inline-flex dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
                2D · Stockfish 17 &amp; Minimax
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCoordinates((prev) => !prev)}
                aria-pressed={showCoordinates}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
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

              <ViewModeSwitch value={viewMode} onChange={handleChangeViewMode} />

              <ThemeSwitch isDark={theme === "dark"} onToggle={toggleTheme} />

              <button
                type="button"
                onClick={() => setActiveDrawer(activeDrawer === "auth" ? null : "auth")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  activeDrawer === "auth"
                    ? "border-sky-500 bg-sky-600 text-white"
                    : "border-slate-300/80 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700/70 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>{user?.username ?? "Tài khoản"}</span>
                {stats?.estimated_elo !== undefined && stats?.estimated_elo !== null && (
                  <span className="rounded-full bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 dark:text-sky-300">
                    Elo {stats.estimated_elo}
                  </span>
                )}
              </button>
            </div>
          </header>

          {/* 3-Column 2D Layout on xl+: History (Left) | Board (Center) | Settings (Right); below xl falls back to FloatingHud */}
          <section className="flex w-full items-center justify-center xl:grid xl:grid-cols-[330px_minmax(0,1fr)_340px] xl:items-start xl:gap-5 2xl:grid-cols-[360px_minmax(0,1fr)_380px]">
            <div className="hidden xl:order-1 xl:block">
              <GameHistoryPanel
                currentGame={game}
                savedGames={savedGames}
                replayPly={replayPly}
                review={review}
                isReviewing={isReviewing}
                stats={stats}
                onSelectGame={(gameId) => {
                  setDismissedEndOverlayGameId(null);
                  void openSavedGame(gameId);
                }}
                onChangeReplayPly={setReplayPly}
                onExportPgn={exportPgn}
                onForkFromPly={(ply) => {
                  setDismissedEndOverlayGameId(null);
                  void forkFromPly(ply);
                }}
                onAnalyzeGame={() => {
                  void analyzeCurrentGame();
                }}
                onCloseReview={clearReview}
                onNotify={(msg, tone) => reportError(msg, tone)}
              />
            </div>

            <div className="flex w-full flex-col items-center xl:order-2">
              <div className="flex w-full max-w-[min(74vh,760px)] flex-col gap-2 px-3 xl:px-0">
                <div className="hidden xl:block">
                  <PlayerBar
                    color={topTurnColor}
                    name={topLabel}
                    capturedPieces={topCaptured}
                    materialAdvantage={topAdvantage}
                    isActiveTurn={game?.status === "ongoing" && game.turn === topTurnColor}
                    isAiTurn={Boolean(isPve)}
                    isAiThinking={isAiThinking}
                    isPve={Boolean(isPve)}
                    timeRemainingSeconds={topTurnColor === "white" ? whiteTimeLeft : blackTimeLeft}
                  />
                </div>

                <div className="flex items-stretch justify-center gap-2.5">
                  {evalBarTarget && (
                    <EvalBar
                      evalCp={evalBarTarget.eval_cp}
                      mateIn={evalBarTarget.mate_in}
                      boardOrientation={boardOrientation}
                    />
                  )}
                  <div className="relative flex-1">
                    <ChessBoard2D
                      fen={displayedFen}
                      turn={game?.turn ?? "white"}
                      boardOrientation={boardOrientation}
                      isCheck={replayPly === null && (game?.is_check ?? false)}
                      lastMove={displayedLastMove}
                      suggestedMove={suggestedMove}
                      moveClassification={activeReviewMove?.classification ?? null}
                      legalMoves={activeLegalMoves}
                      showNotation={showCoordinates}
                      disabled={isBoardDisabled}
                      onMove={(uciMove) => {
                        void submitMove(uciMove);
                      }}
                      onIllegalMove={(uciMove) => {
                        reportError(`Illegal move '${uciMove}' for current position.`, "error");
                      }}
                    />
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
                            setReplayPly(game.moves.length);
                          }
                        }}
                        onClose={() => setDismissedEndOverlayGameId(game.game_id)}
                      />
                    )}
                  </div>
                </div>

                <div className="hidden items-center justify-between gap-2 xl:flex">
                  <div className="min-w-0 flex-1">
                    <PlayerBar
                      color={bottomTurnColor}
                      name={bottomLabel}
                      capturedPieces={bottomCaptured}
                      materialAdvantage={bottomAdvantage}
                      isActiveTurn={game?.status === "ongoing" && game.turn === bottomTurnColor}
                      isAiTurn={false}
                      isAiThinking={false}
                      isPve={Boolean(isPve)}
                      timeRemainingSeconds={
                        bottomTurnColor === "white" ? whiteTimeLeft : blackTimeLeft
                      }
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!canUndo}
                      onClick={() => {
                        void undoLastMove();
                      }}
                      title="Đi lại nước vừa đi"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300/80 bg-white/85 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700/80 dark:bg-slate-900/85 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M9 14L4 9l5-5" />
                        <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
                      </svg>
                      <span>Đi lại</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualFlip((prev) => !prev)}
                      title="Lật bàn cờ 2D"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300/80 bg-white/85 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700/80 dark:bg-slate-900/85 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                        <path d="M3 3v5h5" />
                        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                        <path d="M16 16h5v5" />
                      </svg>
                      <span>Lật bàn</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="hidden xl:order-3 xl:block">
              <GamePanel
                game={game}
                engines={engines}
                config={config}
                isLoading={isLoading}
                isSubmitting={isSubmitting}
                isAiThinking={isAiThinking}
                canUndo={canUndo}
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
                onUndo={() => {
                  void undoLastMove();
                }}
              />
            </div>
          </section>

          {activeDrawer === "auth" && (
            <div className="fixed inset-0 z-40 hidden items-center justify-center p-4 xl:flex">
              <button
                type="button"
                aria-label="Đóng hộp thoại tài khoản"
                onClick={() => setActiveDrawer(null)}
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Tài khoản"
                className="relative z-10 w-full max-w-[360px]"
              >
                <AuthBar
                  user={user}
                  isAuthLoading={isAuthLoading}
                  authError={authError}
                  onClose={() => setActiveDrawer(null)}
                  onLogin={async (u, p) => {
                    const ok = await login(u, p);
                    if (ok) {
                      setActiveDrawer(null);
                      await Promise.all([refreshSavedGames(), refreshStats()]);
                    }
                    return ok;
                  }}
                  onRegister={async (u, p) => {
                    const ok = await register(u, p);
                    if (ok) {
                      setActiveDrawer(null);
                      await Promise.all([refreshSavedGames(), refreshStats()]);
                    }
                    return ok;
                  }}
                  onLogout={() => {
                    logout();
                    void Promise.all([refreshSavedGames(), refreshStats()]);
                  }}
                  onClearAuthError={clearAuthError}
                />
              </div>
            </div>
          )}
        </div>
      )}

      <div className={viewMode === "2d" ? "xl:hidden" : ""}>
        <FloatingHud
          topPlayer={{
            color: topTurnColor,
            name: topLabel,
            subtitle: topSubtitle,
            capturedPieces: topCaptured,
            materialAdvantage: topAdvantage,
            isActiveTurn: game?.status === "ongoing" && game.turn === topTurnColor,
            isAi: Boolean(isPve),
            isAiThinking,
            isPve: Boolean(isPve),
            timeRemainingSeconds: topTurnColor === "white" ? whiteTimeLeft : blackTimeLeft,
          }}
          bottomPlayer={{
            color: bottomTurnColor,
            name: bottomLabel,
            subtitle: bottomSubtitle,
            capturedPieces: bottomCaptured,
            materialAdvantage: bottomAdvantage,
            isActiveTurn: game?.status === "ongoing" && game.turn === bottomTurnColor,
            isAi: false,
            isAiThinking: false,
            isPve: Boolean(isPve),
            timeRemainingSeconds: bottomTurnColor === "white" ? whiteTimeLeft : blackTimeLeft,
          }}
          viewMode={viewMode}
          onChangeViewMode={handleChangeViewMode}
          showCoordinates={showCoordinates}
          onToggleCoordinates={() => setShowCoordinates((prev) => !prev)}
          theme={theme}
          onToggleTheme={toggleTheme}
          onRotateOrFlip={() => {
            if (viewMode === "3d") {
              setCameraAngleStep((prev) => prev + 1);
            } else {
              setManualFlip((prev) => !prev);
            }
          }}
          moveCount={totalMoves}
          replayPly={replayPly}
          isReplayMode={replayPly !== null}
          activeReviewMove={activeReviewMove}
          hasReview={review !== null}
          isReviewing={isReviewing}
          onChangeReplayPly={setReplayPly}
          onForkFromPly={(ply) => {
            setDismissedEndOverlayGameId(null);
            void forkFromPly(ply);
          }}
          onAnalyzeGame={() => {
            void analyzeCurrentGame();
          }}
          hasOngoingGame={game !== null && game.status === "ongoing"}
          username={user?.username ?? null}
          estimatedElo={stats?.estimated_elo ?? null}
          canUndo={canUndo}
          onUndo={() => {
            void undoLastMove();
          }}
          activeDrawer={activeDrawer}
          onChangeDrawer={setActiveDrawer}
          drawerTitle={drawerTitle}
          drawerContent={drawerContent}
        />
      </div>
    </main>
  );
}
