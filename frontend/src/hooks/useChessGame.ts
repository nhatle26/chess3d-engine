"use client";

import { useCallback, useEffect, useState } from "react";
import type { ToastTone } from "@/components/ui/ToastBanner";
import {
  createGame,
  fetchGamePgn,
  getEngines,
  getGame,
  listGames,
  makeMove,
  requestAiMove,
} from "@/lib/api/games";
import type { EngineInfo, GameConfig, GameStateResponse, GameSummaryItem } from "@/types/game";

const DEFAULT_CONFIG: GameConfig = {
  mode: "pve",
  playerColor: "white",
  engine: "minimax",
  elo: 1500,
  depth: 3,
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
  const [config, setConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const [replayPly, setReplayPly] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<ToastTone>("error");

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
    [refreshSavedGames],
  );

  const startNewGame = useCallback(
    async (overrideConfig?: GameConfig) => {
      const activeConfig = overrideConfig ?? config;
      setIsLoading(true);
      setError(null);
      setReplayPly(null);
      setPendingResumeGame(null);
      try {
        const created = await createGame({
          mode: activeConfig.mode,
          player_color: activeConfig.playerColor,
          engine: activeConfig.engine,
          elo: activeConfig.engine === "stockfish" ? activeConfig.elo : null,
          depth: activeConfig.engine === "minimax" ? activeConfig.depth : null,
        });
        setGame(created);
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
    [config, refreshSavedGames, triggerAiIfNeeded],
  );

  const abandonCurrentGame = useCallback(() => {
    saveActiveGameId(null);
    setGame(null);
    setReplayPly(null);
    setError(null);
  }, []);

  const confirmResumePendingGame = useCallback(() => {
    if (!pendingResumeGame) {
      return;
    }
    setGame(pendingResumeGame);
    setConfig((prev) => ({
      ...prev,
      mode: pendingResumeGame.mode,
      playerColor: pendingResumeGame.player_color,
      engine: pendingResumeGame.engine ?? prev.engine,
      elo: pendingResumeGame.elo ?? prev.elo,
    }));
    setPendingResumeGame(null);
    void triggerAiIfNeeded(pendingResumeGame);
  }, [pendingResumeGame, triggerAiIfNeeded]);

  const discardPendingResumeGame = useCallback(() => {
    saveActiveGameId(null);
    setPendingResumeGame(null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const savedActiveId = readActiveGameId();
        const [enginesRes, historyRes, existingGame] = await Promise.all([
          getEngines().catch(() => ({ engines: [] })),
          listGames().catch(() => ({ games: [] })),
          savedActiveId ? getGame(savedActiveId).catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) {
          return;
        }
        setEngines(enginesRes.engines);
        setSavedGames(historyRes.games);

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
    [game, isSubmitting, isAiThinking, replayPly, refreshSavedGames, triggerAiIfNeeded],
  );

  const openSavedGame = useCallback(async (gameId: string) => {
    setIsLoading(true);
    setError(null);
    setPendingResumeGame(null);
    try {
      const loaded = await getGame(gameId);
      setGame(loaded);
      setReplayPly(loaded.moves.length > 0 ? loaded.moves.length : null);
    } catch (err: unknown) {
      setToastTone("error");
      setError(err instanceof Error ? err.message : "Không thể tải lại ván đấu.");
    } finally {
      setIsLoading(false);
    }
  }, []);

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
  };
}
