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
  timeControlSeconds: null,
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

  it("shows 'Bắt đầu' and unlocked settings when game is null", () => {
    const onNewGame = vi.fn();
    render(
      <GamePanel
        game={null}
        engines={MOCK_ENGINES}
        config={DEFAULT_CONFIG}
        isLoading={false}
        isSubmitting={false}
        isAiThinking={false}
        onUpdateConfig={vi.fn()}
        onNewGame={onNewGame}
      />,
    );

    const startBtn = screen.getByRole("button", { name: "Bắt đầu" });
    expect(startBtn).toBeDefined();
    expect((screen.getByLabelText("Engine AI") as HTMLSelectElement).disabled).toBe(false);
    fireEvent.click(startBtn);
    expect(onNewGame).toHaveBeenCalledTimes(1);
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

  it("shows single outcome card, 'Bắt đầu' button, and unlocked settings when finished", () => {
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
    expect(screen.getByRole("button", { name: "Bắt đầu" })).toBeDefined();
    expect((screen.getByLabelText("Engine AI") as HTMLSelectElement).disabled).toBe(false);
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

  it("locks settings and shows 'Ván mới' button when game is ongoing", () => {
    const onRequestStopGame = vi.fn();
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
        onRequestStopGame={onRequestStopGame}
      />,
    );

    expect(screen.getByText("Đang khóa trong ván")).toBeDefined();
    expect((screen.getByLabelText("Engine AI") as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByLabelText("Độ khó (Elo)") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "2 người" }) as HTMLButtonElement).disabled).toBe(
      true,
    );

    fireEvent.click(screen.getByRole("button", { name: "Ván mới" }));
    expect(onRequestStopGame).toHaveBeenCalledTimes(1);
  });

  it("renders Elo slider with min/max labels for Stockfish and depth slider for Minimax when unlocked", () => {
    const onUpdateConfig = vi.fn();
    const { rerender } = render(
      <GamePanel
        game={null}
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
        game={null}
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

    rerender(<ToastBanner message="Đã sao chép PGN." tone="success" onDismiss={onDismiss} />);
    expect(screen.getByRole("status").textContent).toContain("Thành công");

    fireEvent.click(screen.getByRole("button", { name: "Đóng thông báo" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("renders Undo button and time control options", () => {
    const onUndo = vi.fn();
    const onUpdateConfig = vi.fn();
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
        canUndo={true}
        onUpdateConfig={onUpdateConfig}
        onNewGame={vi.fn()}
        onUndo={onUndo}
      />,
    );

    const undoBtn = screen.getByRole("button", { name: "Đi lại" });
    fireEvent.click(undoBtn);
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "5 phút" })).toBeDefined();
  });
});
