import type {
  AiMovePayload,
  AuthResponse,
  CreateGamePayload,
  EnginesResponse,
  ForkGamePayload,
  GameListResponse,
  GameReviewResponse,
  GameStateResponse,
  PgnResponse,
  TurnColor,
  User,
  UserStatsResponse,
} from "@/types/game";

const DEFAULT_API_URL = "http://localhost:8000";
const TOKEN_STORAGE_KEY = "chess_ai_token";

export function getApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || DEFAULT_API_URL;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined" || typeof window.localStorage?.getItem !== "function") {
    return null;
  }
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined" || typeof window.localStorage?.setItem !== "function") {
    return;
  }
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (
      typeof data === "object" &&
      data !== null &&
      "detail" in data &&
      typeof (data as { detail: unknown }).detail === "string"
    ) {
      return (data as { detail: string }).detail;
    }
  } catch {
    // Fallback to HTTP status text when body is not JSON
  }
  return `Request failed with status ${response.status}`;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...authHeader,
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export function registerUser(username: string, password: string): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function loginUser(username: string, password: string): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function fetchMe(): Promise<User> {
  return requestJson<User>("/api/auth/me");
}

export function getEngines(): Promise<EnginesResponse> {
  return requestJson<EnginesResponse>("/api/engines");
}

export function listGames(limit = 20, offset = 0): Promise<GameListResponse> {
  return requestJson<GameListResponse>(`/api/games?limit=${limit}&offset=${offset}`);
}

export function createGame(payload?: CreateGamePayload): Promise<GameStateResponse> {
  return requestJson<GameStateResponse>("/api/games", {
    method: "POST",
    body: JSON.stringify(payload ?? {}),
  });
}

export function getGame(gameId: string): Promise<GameStateResponse> {
  return requestJson<GameStateResponse>(`/api/games/${encodeURIComponent(gameId)}`);
}

export function fetchGamePgn(gameId: string): Promise<PgnResponse> {
  return requestJson<PgnResponse>(`/api/games/${encodeURIComponent(gameId)}/pgn`);
}

export function makeMove(gameId: string, move: string): Promise<GameStateResponse> {
  return requestJson<GameStateResponse>(`/api/games/${encodeURIComponent(gameId)}/moves`, {
    method: "POST",
    body: JSON.stringify({ move }),
  });
}

export function requestAiMove(
  gameId: string,
  payload?: AiMovePayload,
): Promise<GameStateResponse> {
  return requestJson<GameStateResponse>(`/api/games/${encodeURIComponent(gameId)}/ai-move`, {
    method: "POST",
    body: JSON.stringify(payload ?? {}),
  });
}

export function undoGameMove(gameId: string): Promise<GameStateResponse> {
  return requestJson<GameStateResponse>(`/api/games/${encodeURIComponent(gameId)}/undo`, {
    method: "POST",
  });
}

export function timeoutGame(gameId: string, loser: TurnColor): Promise<GameStateResponse> {
  return requestJson<GameStateResponse>(`/api/games/${encodeURIComponent(gameId)}/timeout`, {
    method: "POST",
    body: JSON.stringify({ loser }),
  });
}

export function forkGame(gameId: string, payload: ForkGamePayload): Promise<GameStateResponse> {
  return requestJson<GameStateResponse>(`/api/games/${encodeURIComponent(gameId)}/fork`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function reviewGame(gameId: string): Promise<GameReviewResponse> {
  return requestJson<GameReviewResponse>(`/api/games/${encodeURIComponent(gameId)}/review`, {
    method: "POST",
  });
}

export function getUserStats(): Promise<UserStatsResponse> {
  return requestJson<UserStatsResponse>("/api/games/stats");
}
