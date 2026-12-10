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

export interface UseChessGameResult {
  game: GameStateResponse | null;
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
        await refreshSavedGames();
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Máy không thể thực hiện nước đi.";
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
      try {
        const created = await createGame({
          mode: activeConfig.mode,
          player_color: activeConfig.playerColor,
          engine: activeConfig.engine,
          elo: activeConfig.engine === "stockfish" ? activeConfig.elo : null,
          depth: activeConfig.engine === "minimax" ? activeConfig.depth : null,
        });
        setGame(created);
        setIsLoading(false);
        await refreshSavedGames();
        await triggerAiIfNeeded(created);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Không thể tạo ván đấu mới.";
        setError(message);
        setIsLoading(false);
      }
    },
    [config, refreshSavedGames, triggerAiIfNeeded],
  );

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const [enginesRes, created, historyRes] = await Promise.all([
          getEngines().catch(() => ({ engines: [] })),
          createGame({
            mode: DEFAULT_CONFIG.mode,
            player_color: DEFAULT_CONFIG.playerColor,
            engine: DEFAULT_CONFIG.engine,
            depth: DEFAULT_CONFIG.depth,
          }),
          listGames().catch(() => ({ games: [] })),
        ]);
        if (cancelled) {
          return;
        }
        setEngines(enginesRes.engines);
        setGame(created);
        setSavedGames(historyRes.games);
        setError(null);
      } catch (err: unknown) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : "Không thể tạo ván đấu mới.";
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
        setIsSubmitting(false);
        await refreshSavedGames();
        await triggerAiIfNeeded(updated);
        return true;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Nước đi không hợp lệ.";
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
    try {
      const loaded = await getGame(gameId);
      setGame(loaded);
      setReplayPly(loaded.moves.length > 0 ? loaded.moves.length : null);
    } catch (err: unknown) {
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
    submitMove,
    refreshSavedGames,
    openSavedGame,
    setReplayPly,
    exportPgn,
    reportError,
    clearError,
  };
}
