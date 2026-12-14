export type GameStatus =
  | "ongoing"
  | "checkmate"
  | "stalemate"
  | "draw_insufficient_material"
  | "draw_fifty_moves"
  | "draw_repetition"
  | "timeout";

export type GameResult = "1-0" | "0-1" | "1/2-1/2" | null;

export type TurnColor = "white" | "black";

export type GameMode = "pvp" | "pve";

export interface User {
  id: string;
  username: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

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
  fen_after?: string | null;
}

export interface GameStateResponse {
  game_id: string;
  fen: string;
  initial_fen?: string;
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
  time_control_seconds?: number | null;
  last_move: string | null;
  san: string | null;
  ai_move: string | null;
}

export interface GameSummaryItem {
  game_id: string;
  mode: GameMode;
  player_color: TurnColor;
  engine: string | null;
  elo: number | null;
  time_control_seconds?: number | null;
  status: GameStatus;
  result: GameResult;
  move_count: number;
  created_at: string;
}

export interface GameListResponse {
  games: GameSummaryItem[];
}

export interface PgnResponse {
  game_id: string;
  pgn: string;
}

export interface CreateGamePayload {
  fen?: string | null;
  mode?: GameMode;
  player_color?: TurnColor;
  engine?: string;
  elo?: number | null;
  depth?: number | null;
  think_time_ms?: number | null;
  time_control_seconds?: number | null;
}

export interface ForkGamePayload {
  ply: number;
  mode?: GameMode;
  player_color?: TurnColor;
  engine?: string;
  elo?: number | null;
  depth?: number | null;
  time_control_seconds?: number | null;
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
  timeControlSeconds: number | null;
}

export type MoveClassification =
  | "brilliant"
  | "great"
  | "best"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export interface MoveReviewItem {
  ply: number;
  uci: string;
  san: string;
  eval_cp: number;
  mate_in: number | null;
  cp_loss: number;
  classification: MoveClassification;
  best_move: string | null;
  best_san: string | null;
}

export interface GameReviewResponse {
  game_id: string;
  summary: Record<string, number>;
  moves: MoveReviewItem[];
}

export interface EngineStatsItem {
  engine: string;
  elo: number | null;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  win_rate: number;
}

export interface UserStatsResponse {
  total_games: number;
  wins: number;
  draws: number;
  losses: number;
  estimated_elo: number;
  by_engine: EngineStatsItem[];
}
