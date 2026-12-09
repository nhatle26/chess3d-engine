import type {
  AiMovePayload,
  CreateGamePayload,
  EnginesResponse,
  GameStateResponse,
} from "@/types/game";

const DEFAULT_API_URL = "http://localhost:8000";

export function getApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || DEFAULT_API_URL;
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
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export function getEngines(): Promise<EnginesResponse> {
  return requestJson<EnginesResponse>("/api/engines");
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
