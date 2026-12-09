"use client";

import { useCallback, useEffect, useState } from "react";
import { createGame, getEngines, makeMove, requestAiMove } from "@/lib/api/games";
import type { EngineInfo, GameConfig, GameStateResponse } from "@/types/game";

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
  config: GameConfig;
  isLoading: boolean;
  isSubmitting: boolean;
  isAiThinking: boolean;
  error: string | null;
  updateConfig: (patch: Partial<GameConfig>) => void;
  startNewGame: (overrideConfig?: GameConfig) => Promise<void>;
  submitMove: (uciMove: string) => Promise<boolean>;
  clearError: () => void;
}

export function useChessGame(): UseChessGameResult {
  const [game, setGame] = useState<GameStateResponse | null>(null);
  const [engines, setEngines] = useState<EngineInfo[]>([]);
  const [config, setConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const updateConfig = useCallback((patch: Partial<GameConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const triggerAiIfNeeded = useCallback(async (state: GameStateResponse) => {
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
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Máy không thể thực hiện nước đi.";
      setError(message);
    } finally {
      setIsAiThinking(false);
    }
  }, []);

  const startNewGame = useCallback(
    async (overrideConfig?: GameConfig) => {
      const activeConfig = overrideConfig ?? config;
      setIsLoading(true);
      setError(null);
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
        await triggerAiIfNeeded(created);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Không thể tạo ván đấu mới.";
        setError(message);
        setIsLoading(false);
      }
    },
    [config, triggerAiIfNeeded],
  );

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const [enginesRes, created] = await Promise.all([
          getEngines().catch(() => ({ engines: [] })),
          createGame({
            mode: DEFAULT_CONFIG.mode,
            player_color: DEFAULT_CONFIG.playerColor,
            engine: DEFAULT_CONFIG.engine,
            depth: DEFAULT_CONFIG.depth,
          }),
        ]);
        if (cancelled) {
          return;
        }
        setEngines(enginesRes.engines);
        setGame(created);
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
      if (!game || isSubmitting || isAiThinking) {
        return false;
      }
      setIsSubmitting(true);
      setError(null);
      try {
        const updated = await makeMove(game.game_id, uciMove);
        setGame(updated);
        setIsSubmitting(false);
        await triggerAiIfNeeded(updated);
        return true;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Nước đi không hợp lệ.";
        setError(message);
        setIsSubmitting(false);
        return false;
      }
    },
    [game, isSubmitting, isAiThinking, triggerAiIfNeeded],
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    game,
    engines,
    config,
    isLoading,
    isSubmitting,
    isAiThinking,
    error,
    updateConfig,
    startNewGame,
    submitMove,
    clearError,
  };
}
