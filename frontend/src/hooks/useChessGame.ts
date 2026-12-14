"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ToastTone } from "@/components/ui/ToastBanner";
import {
  createGame,
  fetchGamePgn,
  forkGame,
  getEngines,
  getGame,
  getUserStats,
  listGames,
  makeMove,
  requestAiMove,
  reviewGame,
  timeoutGame,
  undoGameMove,
} from "@/lib/api/games";
import type {
  EngineInfo,
  GameConfig,
  GameReviewResponse,
  GameStateResponse,
  GameSummaryItem,
  UserStatsResponse,
} from "@/types/game";

const DEFAULT_CONFIG: GameConfig = {
  mode: "pve",
  playerColor: "white",
  engine: "minimax",
  elo: 1500,
  depth: 3,
  timeControlSeconds: null,
};

const ACTIVE_GAME_STORAGE_KEY = "chess_ai_active_game_id";

function readActiveGameId(): string | null {
  if (typeof window === "undefined" || typeof window.localStorage?.getItem !== "function") {
    return null;
  }
  try {
    return window.localStorage.getItem(ACTIVE_GAME_STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveActiveGameId(gameId: string | null): void {
  if (typeof window === "undefined" || typeof window.localStorage?.setItem !== "function") {
    return;
  }
  try {
    if (gameId) {
      window.localStorage.setItem(ACTIVE_GAME_STORAGE_KEY, gameId);
    } else {
      window.localStorage.removeItem(ACTIVE_GAME_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export interface UseChessGameResult {
  game: GameStateResponse | null;
  pendingResumeGame: GameStateResponse | null;
  engines: EngineInfo[];
  savedGames: GameSummaryItem[];
  stats: UserStatsResponse | null;
  review: GameReviewResponse | null;
  isReviewing: boolean;
  whiteTimeLeft: number | null;
  blackTimeLeft: number | null;
  config: GameConfig;
  replayPly: number | null;
  isLoading: boolean;
  isSubmitting: boolean;
  isAiThinking: boolean;
  error: string | null;
  toastTone: ToastTone;
  updateConfig: (patch: Partial<GameConfig>) => void;
  startNewGame: (overrideConfig?: GameConfig) => Promise<void>;
  abandonCurrentGame: () => void;
  confirmResumePendingGame: () => void;
  discardPendingResumeGame: () => void;
  submitMove: (uciMove: string) => Promise<boolean>;
  undoLastMove: () => Promise<void>;
  forkFromPly: (ply: number) => Promise<void>;
  analyzeCurrentGame: () => Promise<void>;
  clearReview: () => void;
  refreshStats: () => Promise<void>;
  refreshSavedGames: () => Promise<void>;
  openSavedGame: (gameId: string) => Promise<void>;
  setReplayPly: (ply: number | null) => void;
  exportPgn: (gameId: string) => Promise<string | null>;
  reportError: (message: string, tone?: ToastTone) => void;
  clearError: () => void;
}

export function useChessGame(): UseChessGameResult {
  const [game, setGame] = useState<GameStateResponse | null>(null);
  const [pendingResumeGame, setPendingResumeGame] = useState<GameStateResponse | null>(null);
  const [engines, setEngines] = useState<EngineInfo[]>([]);
  const [savedGames, setSavedGames] = useState<GameSummaryItem[]>([]);
  const [stats, setStats] = useState<UserStatsResponse | null>(null);
  const [review, setReview] = useState<GameReviewResponse | null>(null);
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [whiteTimeLeft, setWhiteTimeLeft] = useState<number | null>(null);
  const [blackTimeLeft, setBlackTimeLeft] = useState<number | null>(null);
  const timeoutSubmittedForGameRef = useRef<string | null>(null);
  const [config, setConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const [replayPly, setReplayPly] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<ToastTone>("error");

  const syncClocksFromGame = useCallback((nextGame: GameStateResponse | null) => {
    const tc = nextGame?.time_control_seconds ?? null;
    timeoutSubmittedForGameRef.current = null;
    if (tc && tc > 0) {
      setWhiteTimeLeft(tc);
      setBlackTimeLeft(tc);
    } else {
      setWhiteTimeLeft(null);
      setBlackTimeLeft(null);
    }
  }, []);

  const updateConfig = useCallback((patch: Partial<GameConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const refreshSavedGames = useCallback(async () => {
    try {
      const res = await listGames();
      setSavedGames(res.games);
    } catch {
      // Ignore background history refresh failures
    }
  }, []);

  const refreshStats = useCallback(async () => {
    try {
      const res = await getUserStats();
      setStats(res);
    } catch {
      // Ignore background stats refresh failures
    }
  }, []);

  const triggerAiIfNeeded = useCallback(
    async (state: GameStateResponse) => {
      if (
        state.mode !== "pve" ||
        state.status !== "ongoing" ||
        state.turn === state.player_color
      ) {
        return;
      }

      setIsAiThinking(true);
      try {
        const afterAi = await requestAiMove(state.game_id);
        setGame(afterAi);
        if (afterAi.status !== "ongoing") {
          saveActiveGameId(null);
          await refreshStats();
        }
        await refreshSavedGames();
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Máy không thể thực hiện nước đi.";
        setToastTone("error");
        setError(message);
      } finally {
        setIsAiThinking(false);
      }
    },
    [refreshSavedGames, refreshStats],
  );

  const startNewGame = useCallback(
    async (overrideConfig?: GameConfig) => {
      const activeConfig = overrideConfig ?? config;
      setIsLoading(true);
      setError(null);
      setReplayPly(null);
      setReview(null);
      setPendingResumeGame(null);
      try {
        const created = await createGame({
          mode: activeConfig.mode,
          player_color: activeConfig.playerColor,
          engine: activeConfig.engine,
          elo: activeConfig.engine === "stockfish" ? activeConfig.elo : null,
          depth: activeConfig.engine === "minimax" ? activeConfig.depth : null,
          time_control_seconds: activeConfig.timeControlSeconds,
        });
        setGame(created);
        syncClocksFromGame(created);
        saveActiveGameId(created.game_id);
        setIsLoading(false);
        await refreshSavedGames();
        await triggerAiIfNeeded(created);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Không thể tạo ván đấu mới.";
        setToastTone("error");
        setError(message);
        setIsLoading(false);
      }
    },
    [config, refreshSavedGames, syncClocksFromGame, triggerAiIfNeeded],
  );

  const abandonCurrentGame = useCallback(() => {
    saveActiveGameId(null);
    setGame(null);
    setReplayPly(null);
    setReview(null);
    syncClocksFromGame(null);
    setError(null);
  }, [syncClocksFromGame]);

  const confirmResumePendingGame = useCallback(() => {
    if (!pendingResumeGame) {
      return;
    }
    setGame(pendingResumeGame);
    syncClocksFromGame(pendingResumeGame);
    setReview(null);
    setConfig((prev) => ({
      ...prev,
      mode: pendingResumeGame.mode,
      playerColor: pendingResumeGame.player_color,
      engine: pendingResumeGame.engine ?? prev.engine,
      elo: pendingResumeGame.elo ?? prev.elo,
      timeControlSeconds: pendingResumeGame.time_control_seconds ?? null,
    }));
    setPendingResumeGame(null);
    void triggerAiIfNeeded(pendingResumeGame);
  }, [pendingResumeGame, syncClocksFromGame, triggerAiIfNeeded]);

  const discardPendingResumeGame = useCallback(() => {
    saveActiveGameId(null);
    setPendingResumeGame(null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const savedActiveId = readActiveGameId();
        const [enginesRes, historyRes, statsRes, existingGame] = await Promise.all([
          getEngines().catch(() => ({ engines: [] })),
          listGames().catch(() => ({ games: [] })),
          getUserStats().catch(() => null),
          savedActiveId ? getGame(savedActiveId).catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) {
          return;
        }
        setEngines(enginesRes.engines);
        setSavedGames(historyRes.games);
        setStats(statsRes);

        if (
          existingGame &&
          existingGame.status === "ongoing" &&
          existingGame.moves.length > 0
        ) {
          setPendingResumeGame(existingGame);
        } else {
          saveActiveGameId(null);
        }
        setError(null);
      } catch (err: unknown) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : "Không thể tải dữ liệu máy chủ.";
          setToastTone("error");
          setError(message);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const submitMove = useCallback(
    async (uciMove: string): Promise<boolean> => {
      if (!game || isSubmitting || isAiThinking || replayPly !== null) {
        return false;
      }
      setIsSubmitting(true);
      setError(null);
      try {
        const updated = await makeMove(game.game_id, uciMove);
        setGame(updated);
        if (updated.status !== "ongoing") {
          saveActiveGameId(null);
          await refreshStats();
        }
        setIsSubmitting(false);
        await refreshSavedGames();
        await triggerAiIfNeeded(updated);
        return true;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Nước đi không hợp lệ.";
        setToastTone("error");
        setError(message);
        setIsSubmitting(false);
        return false;
      }
    },
    [
      game,
      isSubmitting,
      isAiThinking,
      replayPly,
      refreshSavedGames,
      refreshStats,
      triggerAiIfNeeded,
    ],
  );

  useEffect(() => {
    if (
      !game ||
      game.status !== "ongoing" ||
      !game.time_control_seconds ||
      game.time_control_seconds <= 0 ||
      replayPly !== null
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      if (game.turn === "white") {
        setWhiteTimeLeft((prev) => (prev === null ? null : Math.max(0, prev - 1)));
      } else {
        setBlackTimeLeft((prev) => (prev === null ? null : Math.max(0, prev - 1)));
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [game, replayPly]);

  useEffect(() => {
    if (
      !game ||
      game.status !== "ongoing" ||
      !game.time_control_seconds ||
      game.time_control_seconds <= 0 ||
      timeoutSubmittedForGameRef.current === game.game_id
    ) {
      return;
    }

    const activeTime = game.turn === "white" ? whiteTimeLeft : blackTimeLeft;
    if (activeTime !== 0) {
      return;
    }

    timeoutSubmittedForGameRef.current = game.game_id;
    const loser = game.turn;
    void timeoutGame(game.game_id, loser)
      .then(async (finished) => {
        setGame(finished);
        saveActiveGameId(null);
        await Promise.all([refreshSavedGames(), refreshStats()]);
      })
      .catch(() => {
        timeoutSubmittedForGameRef.current = null;
      });
  }, [game, whiteTimeLeft, blackTimeLeft, refreshSavedGames, refreshStats]);

  const undoLastMove = useCallback(async () => {
    if (!game || game.moves.length === 0 || isSubmitting || isAiThinking || replayPly !== null) {
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const updated = await undoGameMove(game.game_id);
      setGame(updated);
      setReview(null);
      if (updated.status === "ongoing") {
        saveActiveGameId(updated.game_id);
      }
      await refreshSavedGames();
    } catch (err: unknown) {
      setToastTone("error");
      setError(err instanceof Error ? err.message : "Không thể đi lại nước này.");
    } finally {
      setIsSubmitting(false);
    }
  }, [game, isSubmitting, isAiThinking, replayPly, refreshSavedGames]);

  const forkFromPly = useCallback(
    async (ply: number) => {
      if (!game) {
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const forked = await forkGame(game.game_id, {
          ply,
          mode: config.mode,
          player_color: config.playerColor,
          engine: config.engine,
          elo: config.engine === "stockfish" ? config.elo : null,
          depth: config.engine === "minimax" ? config.depth : null,
          time_control_seconds: config.timeControlSeconds,
        });
        setGame(forked);
        syncClocksFromGame(forked);
        setReplayPly(null);
        setReview(null);
        saveActiveGameId(forked.game_id);
        setIsLoading(false);
        setToastTone("info");
        setError(`Đã tạo ván mới từ nước ${ply}.`);
        await refreshSavedGames();
        await triggerAiIfNeeded(forked);
      } catch (err: unknown) {
        setToastTone("error");
        setError(err instanceof Error ? err.message : "Không thể đánh lại từ nước này.");
        setIsLoading(false);
      }
    },
    [game, config, syncClocksFromGame, refreshSavedGames, triggerAiIfNeeded],
  );

  const analyzeCurrentGame = useCallback(async () => {
    if (!game || game.moves.length === 0 || isReviewing) {
      return;
    }
    setIsReviewing(true);
    setError(null);
    try {
      const res = await reviewGame(game.game_id);
      setReview(res);
    } catch (err: unknown) {
      setToastTone("error");
      setError(err instanceof Error ? err.message : "Không thể phân tích ván bằng Stockfish.");
    } finally {
      setIsReviewing(false);
    }
  }, [game, isReviewing]);

  const clearReview = useCallback(() => {
    setReview(null);
  }, []);

  const openSavedGame = useCallback(
    async (gameId: string) => {
      setIsLoading(true);
      setError(null);
      setPendingResumeGame(null);
      setReview(null);
      try {
        const loaded = await getGame(gameId);
        setGame(loaded);
        syncClocksFromGame(loaded);
        setReplayPly(loaded.moves.length > 0 ? loaded.moves.length : null);
      } catch (err: unknown) {
        setToastTone("error");
        setError(err instanceof Error ? err.message : "Không thể tải lại ván đấu.");
      } finally {
        setIsLoading(false);
      }
    },
    [syncClocksFromGame],
  );

  const exportPgn = useCallback(async (gameId: string): Promise<string | null> => {
    try {
      const res = await fetchGamePgn(gameId);
      return res.pgn;
    } catch (err: unknown) {
      setToastTone("error");
      setError(err instanceof Error ? err.message : "Không thể xuất PGN.");
      return null;
    }
  }, []);

  const reportError = useCallback((message: string, tone: ToastTone = "error") => {
    setToastTone(tone);
    setError(message);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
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
  };
}
