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
import { ToastBanner } from "@/components/ui/ToastBanner";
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
      <div className="flex flex-col gap-3">
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Đăng nhập để lưu lịch sử ván đấu và xem lại trên nhiều thiết bị.
        </p>
        <AuthBar
          user={user}
          isAuthLoading={isAuthLoading}
          authError={authError}
          onLogin={async (u, p) => {
            const ok = await login(u, p);
            if (ok) {
              await Promise.all([refreshSavedGames(), refreshStats()]);
            }
            return ok;
          }}
          onRegister={async (u, p) => {
            const ok = await register(u, p);
            if (ok) {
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
    ) : null;

  return (
    <main className="relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-slate-200 dark:bg-slate-900">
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

      {/* Full-viewport Board Stage */}
      <div className="relative flex h-full w-full items-center justify-center">
        {viewMode === "3d" ? (
          <div className="relative h-full w-full">
            <ChessBoard3D
              fen={displayedFen}
              turn={game?.turn ?? "white"}
              boardOrientation={boardOrientation}
              isCheck={replayPly === null && (game?.is_check ?? false)}
              lastMove={displayedLastMove}
              suggestedMove={suggestedMove}
              legalMoves={activeLegalMoves}
              theme={theme}
              immersive
              showCoordinates={showCoordinates}
              cameraAngleStep={cameraAngleStep}
              disabled={isBoardDisabled}
              onMove={(uciMove) => {
                void submitMove(uciMove);
              }}
            />
            {showEndOverlay && (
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
        ) : (
          <div className="flex h-full w-full items-center justify-center gap-3 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.12),transparent_68%)] p-4">
            {evalBarTarget && (
              <EvalBar
                evalCp={evalBarTarget.eval_cp}
                mateIn={evalBarTarget.mate_in}
                boardOrientation={boardOrientation}
              />
            )}
            <div className="relative">
              <ChessBoard2D
                fen={displayedFen}
                turn={game?.turn ?? "white"}
                boardOrientation={boardOrientation}
                isCheck={replayPly === null && (game?.is_check ?? false)}
                lastMove={displayedLastMove}
                suggestedMove={suggestedMove}
                legalMoves={activeLegalMoves}
                showNotation={showCoordinates}
                immersive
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
      </div>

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
        onChangeViewMode={setViewMode}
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
    </main>
  );
}
