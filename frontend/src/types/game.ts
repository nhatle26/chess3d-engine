export type GameStatus =
  | "ongoing"
  | "checkmate"
  | "stalemate"
  | "draw_insufficient_material"
  | "draw_fifty_moves"
  | "draw_repetition";

export type GameResult = "1-0" | "0-1" | "1/2-1/2" | null;

export type TurnColor = "white" | "black";

export type GameMode = "pvp" | "pve";

export interface EngineInfo {
  id: string;
  name: string;
  supports_elo: boolean;
  elo_min: number | null;
  elo_max: number | null;
}

export interface EnginesResponse {
  engines: EngineInfo[];
}

export interface MoveRecord {
  uci: string;
  san: string;
}

export interface GameStateResponse {
  game_id: string;
  fen: string;
  turn: TurnColor;
  status: GameStatus;
  result: GameResult;
  is_check: boolean;
  legal_moves: string[];
  moves: MoveRecord[];
  mode: GameMode;
  player_color: TurnColor;
  engine: string | null;
  elo: number | null;
  last_move: string | null;
  san: string | null;
  ai_move: string | null;
}

export interface CreateGamePayload {
  fen?: string | null;
  mode?: GameMode;
  player_color?: TurnColor;
  engine?: string;
  elo?: number | null;
  depth?: number | null;
  think_time_ms?: number | null;
}

export interface AiMovePayload {
  engine?: string | null;
  elo?: number | null;
  depth?: number | null;
  think_time_ms?: number | null;
}

export interface GameConfig {
  mode: GameMode;
  playerColor: TurnColor;
  engine: string;
  elo: number;
  depth: number;
}
