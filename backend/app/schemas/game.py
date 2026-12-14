from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

GameStatus = Literal[
    "ongoing",
    "checkmate",
    "stalemate",
    "draw_insufficient_material",
    "draw_fifty_moves",
    "draw_repetition",
    "timeout",
]
GameResult = Literal["1-0", "0-1", "1/2-1/2"] | None
TurnColor = Literal["white", "black"]
GameMode = Literal["pvp", "pve"]
MoveClassification = Literal[
    "brilliant",
    "great",
    "best",
    "good",
    "inaccuracy",
    "mistake",
    "blunder",
]


class EngineInfo(BaseModel):
    """Public metadata for an available AI engine."""

    id: str
    name: str
    supports_elo: bool
    elo_min: int | None = None
    elo_max: int | None = None


class EnginesResponse(BaseModel):
    """Response payload for GET /api/engines."""

    engines: list[EngineInfo]


class CreateGameRequest(BaseModel):
    """Request payload for creating a new chess game."""

    fen: str | None = None
    mode: GameMode = "pvp"
    player_color: TurnColor = "white"
    engine: str = "stockfish"
    elo: int | None = Field(default=None, ge=100, le=3500)
    depth: int | None = Field(default=None, ge=1, le=6)
    think_time_ms: int | None = Field(default=None, ge=10, le=60000)
    time_control_seconds: int | None = Field(default=None, ge=30, le=7200)


class TimeoutRequest(BaseModel):
    """Request payload to mark a side as timed out."""

    loser: TurnColor


class ForkGameRequest(BaseModel):
    """Request payload to start a new game forked from an existing game's ply."""

    ply: int = Field(..., ge=0)
    mode: GameMode | None = None
    player_color: TurnColor | None = None
    engine: str | None = None
    elo: int | None = Field(default=None, ge=100, le=3500)
    depth: int | None = Field(default=None, ge=1, le=6)
    time_control_seconds: int | None = Field(default=None, ge=30, le=7200)


class MoveRequest(BaseModel):
    """Request payload for submitting a UCI move."""

    move: str = Field(..., min_length=4, max_length=5)


class AiMoveRequest(BaseModel):
    """Optional overrides when requesting an AI move."""

    engine: str | None = None
    elo: int | None = Field(default=None, ge=100, le=3500)
    depth: int | None = Field(default=None, ge=1, le=6)
    think_time_ms: int | None = Field(default=None, ge=10, le=60000)


class MoveRecord(BaseModel):
    """Single move entry in UCI and SAN notation."""

    uci: str
    san: str
    fen_after: str | None = None


class GameStateResponse(BaseModel):
    """Full game state returned by game endpoints."""

    game_id: str
    fen: str
    initial_fen: str
    turn: TurnColor
    status: GameStatus
    result: GameResult
    is_check: bool
    legal_moves: list[str]
    moves: list[MoveRecord]
    mode: GameMode = "pvp"
    player_color: TurnColor = "white"
    engine: str | None = None
    elo: int | None = None
    time_control_seconds: int | None = None
    last_move: str | None = None
    san: str | None = None
    ai_move: str | None = None


class GameSummaryItem(BaseModel):
    """Summary entry for a persisted game in GET /api/games."""

    game_id: str
    mode: GameMode
    player_color: TurnColor
    engine: str | None = None
    elo: int | None = None
    time_control_seconds: int | None = None
    status: GameStatus
    result: GameResult
    move_count: int
    created_at: datetime


class GameListResponse(BaseModel):
    """Paginated list of saved games."""

    games: list[GameSummaryItem]


class PgnResponse(BaseModel):
    """PGN export payload for a single game."""

    game_id: str
    pgn: str


class MoveReviewItem(BaseModel):
    """Stockfish analysis for a single ply in a game."""

    ply: int
    uci: str
    san: str
    eval_cp: int
    mate_in: int | None = None
    cp_loss: int
    classification: MoveClassification
    best_move: str | None = None
    best_san: str | None = None


class GameReviewResponse(BaseModel):
    """Full Stockfish review payload for a game."""

    game_id: str
    summary: dict[str, int]
    moves: list[MoveReviewItem]


class EngineStatsItem(BaseModel):
    """Aggregated W/D/L stats for a single engine and Elo bucket."""

    engine: str
    elo: int | None = None
    games: int
    wins: int
    draws: int
    losses: int
    win_rate: float


class UserStatsResponse(BaseModel):
    """Personal statistics and estimated Elo for the user."""

    total_games: int
    wins: int
    draws: int
    losses: int
    estimated_elo: int
    by_engine: list[EngineStatsItem]
