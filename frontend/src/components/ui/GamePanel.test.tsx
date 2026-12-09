import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GamePanel } from "@/components/ui/GamePanel";
import type { EngineInfo, GameConfig, GameStateResponse } from "@/types/game";

const MOCK_ENGINES: EngineInfo[] = [
  { id: "stockfish", name: "Stockfish 17", supports_elo: true, elo_min: 1320, elo_max: 3190 },
  { id: "minimax", name: "Minimax (Tự viết)", supports_elo: false, elo_min: null, elo_max: null },
];

const DEFAULT_CONFIG: GameConfig = {
  mode: "pve",
  playerColor: "white",
  engine: "stockfish",
  elo: 1500,
  depth: 3,
};

function makeGameState(overrides: Partial<GameStateResponse> = {}): GameStateResponse {
  return {
    game_id: "g1",
    fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    turn: "white",
    status: "ongoing",
    result: null,
    is_check: false,
    legal_moves: ["e2e4"],
    moves: [],
    mode: "pve",
    player_color: "white",
    engine: "stockfish",
    elo: 1500,
    last_move: null,
    san: null,
    ai_move: null,
    ...overrides,
  };
}

describe("GamePanel", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows check warning when ongoing and is_check is true", () => {
    render(
      <GamePanel
        game={makeGameState({ turn: "black", is_check: true })}
        engines={MOCK_ENGINES}
        config={DEFAULT_CONFIG}
        isLoading={false}
        isSubmitting={false}
        isAiThinking={false}
        error={null}
        onUpdateConfig={vi.fn()}
        onNewGame={vi.fn()}
      />,
    );

    expect(screen.getByRole("status").textContent).toContain("Chiếu tướng!");
    expect(screen.getByRole("status").textContent).toContain("Đen");
  });

  it("shows checkmate winner and result", () => {
    render(
      <GamePanel
        game={makeGameState({
          turn: "black",
          status: "checkmate",
          result: "1-0",
          is_check: true,
        })}
        engines={MOCK_ENGINES}
        config={DEFAULT_CONFIG}
        isLoading={false}
        isSubmitting={false}
        isAiThinking={false}
        error={null}
        onUpdateConfig={vi.fn()}
        onNewGame={vi.fn()}
      />,
    );

    const banner = screen.getByRole("status");
    expect(banner.textContent).toContain("Chiếu hết — Trắng thắng");
    expect(banner.textContent).toContain("1-0");
  });

  it("shows draw reason for stalemate", () => {
    render(
      <GamePanel
        game={makeGameState({
          status: "stalemate",
          result: "1/2-1/2",
        })}
        engines={MOCK_ENGINES}
        config={DEFAULT_CONFIG}
        isLoading={false}
        isSubmitting={false}
        isAiThinking={false}
        error={null}
        onUpdateConfig={vi.fn()}
        onNewGame={vi.fn()}
      />,
    );

    const banner = screen.getByRole("status");
    expect(banner.textContent).toContain("Hòa (Hết nước đi)");
    expect(banner.textContent).toContain("1/2-1/2");
  });

  it("shows invalid move error alert and allows dismissing", () => {
    const onClearError = vi.fn();
    render(
      <GamePanel
        game={makeGameState()}
        engines={MOCK_ENGINES}
        config={DEFAULT_CONFIG}
        isLoading={false}
        isSubmitting={false}
        isAiThinking={false}
        error="Illegal move 'e2e5' for current position."
        onUpdateConfig={vi.fn()}
        onNewGame={vi.fn()}
        onClearError={onClearError}
      />,
    );

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Nước đi e2 → e5 không đúng luật");

    fireEvent.click(screen.getByRole("button", { name: "Đóng thông báo lỗi" }));
    expect(onClearError).toHaveBeenCalledTimes(1);
  });

  it("renders Elo slider for Stockfish and depth slider for Minimax", () => {
    const onUpdateConfig = vi.fn();
    const { rerender } = render(
      <GamePanel
        game={makeGameState()}
        engines={MOCK_ENGINES}
        config={DEFAULT_CONFIG}
        isLoading={false}
        isSubmitting={false}
        isAiThinking={false}
        error={null}
        onUpdateConfig={onUpdateConfig}
        onNewGame={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Độ khó (Elo)")).toBeDefined();

    rerender(
      <GamePanel
        game={makeGameState({ engine: "minimax" })}
        engines={MOCK_ENGINES}
        config={{ ...DEFAULT_CONFIG, engine: "minimax" }}
        isLoading={false}
        isSubmitting={false}
        isAiThinking={false}
        error={null}
        onUpdateConfig={onUpdateConfig}
        onNewGame={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Độ sâu Minimax")).toBeDefined();
  });
});
