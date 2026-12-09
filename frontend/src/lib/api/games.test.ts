import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  createGame,
  fetchGamePgn,
  getApiBaseUrl,
  getEngines,
  listGames,
  makeMove,
  requestAiMove,
} from "@/lib/api/games";

describe("games API client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("uses NEXT_PUBLIC_API_URL when defined and strips trailing slash", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:8002/");
    expect(getApiBaseUrl()).toBe("http://localhost:8002");
  });

  it("fetches available engines via GET /api/engines", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        engines: [
          { id: "stockfish", name: "Stockfish 17", supports_elo: true, elo_min: 1320, elo_max: 3190 },
          { id: "minimax", name: "Minimax (Tự viết)", supports_elo: false, elo_min: null, elo_max: null },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await getEngines();
    expect(res.engines).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/engines",
      expect.objectContaining({ headers: expect.any(Object) }),
    );
  });

  it("creates a new game via POST /api/games", async () => {
    const mockState = {
      game_id: "g1",
      fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      turn: "white",
      status: "ongoing",
      result: null,
      is_check: false,
      legal_moves: ["e2e4"],
      moves: [],
      mode: "pvp",
      player_color: "white",
      engine: null,
      elo: null,
      last_move: null,
      san: null,
      ai_move: null,
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockState,
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await createGame();
    expect(result.game_id).toBe("g1");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/games",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("requests AI move via POST /api/games/{id}/ai-move", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ game_id: "g1", ai_move: "e7e5" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await requestAiMove("g1");
    expect(res.ai_move).toBe("e7e5");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/games/g1/ai-move",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("throws ApiError with backend detail on failed move", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ detail: "Illegal move 'e2e5' for current position." }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(makeMove("g1", "e2e5")).rejects.toMatchObject({
      name: "ApiError",
      status: 400,
      message: "Illegal move 'e2e5' for current position.",
    } satisfies Partial<ApiError>);
  });

  it("lists saved games and exports PGN", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ games: [{ game_id: "g1", move_count: 2 }] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ game_id: "g1", pgn: '[Event "Chess AI Web Game"]\n\n1. e4 e5 *' }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const listRes = await listGames();
    expect(listRes.games).toHaveLength(1);

    const pgnRes = await fetchGamePgn("g1");
    expect(pgnRes.pgn).toContain("1. e4 e5");
  });
});
