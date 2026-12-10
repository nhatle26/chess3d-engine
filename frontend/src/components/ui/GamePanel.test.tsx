import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GamePanel } from "@/components/ui/GamePanel";
import { ToastBanner } from "@/components/ui/ToastBanner";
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
        onUpdateConfig={vi.fn()}
        onNewGame={vi.fn()}
      />,
    );

    expect(screen.getByRole("status").textContent).toContain("Chiếu tướng!");
    expect(screen.getByRole("status").textContent).toContain("Đen");
  });

  it("shows single outcome card and hides turn when game is finished", () => {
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
        onUpdateConfig={vi.fn()}
        onNewGame={vi.fn()}
      />,
    );

    const banner = screen.getByRole("status");
    expect(banner.textContent).toContain("Trắng thắng — Chiếu hết");
    expect(banner.textContent).toContain("1-0");
    expect(screen.queryByText("Lượt đi")).toBeNull();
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
        onUpdateConfig={vi.fn()}
        onNewGame={vi.fn()}
      />,
    );

    const banner = screen.getByRole("status");
    expect(banner.textContent).toContain("Hòa — Hết nước đi");
    expect(banner.textContent).toContain("1/2-1/2");
  });

  it("locks settings when game is ongoing and at least one move was played", () => {
    render(
      <GamePanel
        game={makeGameState({
          status: "ongoing",
          moves: [{ uci: "e2e4", san: "e4" }],
        })}
        engines={MOCK_ENGINES}
        config={DEFAULT_CONFIG}
        isLoading={false}
        isSubmitting={false}
        isAiThinking={false}
        onUpdateConfig={vi.fn()}
        onNewGame={vi.fn()}
      />,
    );

    expect(screen.getByText("Đang khóa trong ván")).toBeDefined();
    expect((screen.getByLabelText("Engine AI") as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByLabelText("Độ khó (Elo)") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "2 người" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("shows 'Đã thay đổi' badge when config differs from current game", () => {
    render(
      <GamePanel
        game={makeGameState({ engine: "stockfish", elo: 1500 })}
        engines={MOCK_ENGINES}
        config={{ ...DEFAULT_CONFIG, elo: 2000 }}
        isLoading={false}
        isSubmitting={false}
        isAiThinking={false}
        onUpdateConfig={vi.fn()}
        onNewGame={vi.fn()}
      />,
    );

    expect(screen.getByText("Đã thay đổi")).toBeDefined();
  });

  it("renders Elo slider with min/max labels for Stockfish and depth slider for Minimax", () => {
    const onUpdateConfig = vi.fn();
    const { rerender } = render(
      <GamePanel
        game={makeGameState()}
        engines={MOCK_ENGINES}
        config={DEFAULT_CONFIG}
        isLoading={false}
        isSubmitting={false}
        isAiThinking={false}
        onUpdateConfig={onUpdateConfig}
        onNewGame={vi.fn()}
      />,
    );

    expect(screen.getByText("1320")).toBeDefined();
    expect(screen.getByText("3190")).toBeDefined();

    rerender(
      <GamePanel
        game={makeGameState({ engine: "minimax" })}
        engines={MOCK_ENGINES}
        config={{ ...DEFAULT_CONFIG, engine: "minimax" }}
        isLoading={false}
        isSubmitting={false}
        isAiThinking={false}
        onUpdateConfig={onUpdateConfig}
        onNewGame={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Độ sâu Minimax")).toBeDefined();
  });

  it("ToastBanner supports error and success tones", () => {
    const onDismiss = vi.fn();
    const { rerender } = render(
      <ToastBanner
        message="Illegal move 'e2e5' for current position."
        tone="error"
        onDismiss={onDismiss}
      />,
    );

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Lỗi");
    expect(alert.textContent).toContain("Nước đi e2 → e5 không đúng luật");

    rerender(
      <ToastBanner message="Đã sao chép PGN." tone="success" onDismiss={onDismiss} />,
    );
    expect(screen.getByRole("alert").textContent).toContain("Thành công");

    fireEvent.click(screen.getByRole("button", { name: "Đóng thông báo" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
