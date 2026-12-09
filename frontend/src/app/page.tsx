"use client";

import { ChessBoard2D } from "@/components/board/ChessBoard2D";
import { GamePanel } from "@/components/ui/GamePanel";
import { useChessGame } from "@/hooks/useChessGame";

const INITIAL_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export default function HomePage() {
  const {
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
  } = useChessGame();

  const isBoardDisabled =
    isLoading ||
    isSubmitting ||
    isAiThinking ||
    !game ||
    game.status !== "ongoing" ||
    (game.mode === "pve" && game.turn !== game.player_color);

  const boardOrientation = game?.mode === "pve" ? game.player_color : "white";

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-8">
      <header className="mb-6 flex items-baseline justify-between border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">Chess AI</h1>
          <p className="text-sm text-slate-400">
            Bàn cờ 2D — chơi cùng máy hoặc 2 người trên cùng máy
          </p>
        </div>
      </header>

      <section className="flex flex-col items-center gap-6 lg:flex-row lg:items-start lg:justify-center">
        <ChessBoard2D
          fen={game?.fen ?? INITIAL_FEN}
          turn={game?.turn ?? "white"}
          boardOrientation={boardOrientation}
          isCheck={game?.is_check ?? false}
          lastMove={game?.last_move ?? null}
          disabled={isBoardDisabled}
          onMove={(uciMove) => {
            void submitMove(uciMove);
          }}
        />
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
    </main>
  );
}
