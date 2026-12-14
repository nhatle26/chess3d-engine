import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameReviewPanel } from "@/components/ui/GameReviewPanel";
import { StatsPanel } from "@/components/ui/StatsPanel";
import { formatClockTime } from "@/lib/labels";

describe("Batch B UI components", () => {
  afterEach(() => {
    cleanup();
  });

  it("formats chess clock time in MM:SS", () => {
    expect(formatClockTime(185)).toBe("03:05");
    expect(formatClockTime(0)).toBe("00:00");
    expect(formatClockTime(-5)).toBe("00:00");
  });

  it("renders GameReviewPanel summary, eval, and best move suggestion", () => {
    const onSelectPly = vi.fn();
    const onClose = vi.fn();
    render(
      <GameReviewPanel
        review={{
          game_id: "g1",
          summary: { best: 1, good: 0, inaccuracy: 0, mistake: 0, blunder: 1 },
          moves: [
            {
              ply: 1,
              uci: "e2e4",
              san: "e4",
              eval_cp: 25,
              mate_in: null,
              cp_loss: 0,
              classification: "best",
              best_move: "e2e4",
              best_san: "e4",
            },
            {
              ply: 2,
              uci: "g7g5",
              san: "g5",
              eval_cp: 310,
              mate_in: null,
              cp_loss: 285,
              classification: "blunder",
              best_move: "e7e5",
              best_san: "e5",
            },
          ],
        }}
        activePly={2}
        onSelectPly={onSelectPly}
        onClose={onClose}
      />,
    );

    expect(screen.getByText("?? Nghiêm trọng: 1")).toBeDefined();
    expect(screen.getByText("+3.10")).toBeDefined();
    expect(screen.getByText("e5")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Đóng phân tích" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders StatsPanel with estimated Elo and engine breakdown", () => {
    render(
      <StatsPanel
        stats={{
          total_games: 4,
          wins: 2,
          draws: 1,
          losses: 1,
          estimated_elo: 1248,
          by_engine: [
            {
              engine: "stockfish",
              elo: 1500,
              games: 4,
              wins: 2,
              draws: 1,
              losses: 1,
              win_rate: 50,
            },
          ],
        }}
      />,
    );

    expect(screen.getByText("1248")).toBeDefined();
    expect(screen.getByText("50% (4 ván)")).toBeDefined();
    expect(screen.getByText("Stockfish 17 (Elo 1500)")).toBeDefined();
  });
});
