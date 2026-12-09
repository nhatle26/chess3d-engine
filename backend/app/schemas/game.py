from typing import Literal

from pydantic import BaseModel, Field

GameStatus = Literal[
    "ongoing",
    "checkmate",
    "stalemate",
    "draw_insufficient_material",
    "draw_fifty_moves",
    "draw_repetition",
]
GameResult = Literal["1-0", "0-1", "1/2-1/2"] | None
TurnColor = Literal["white", "black"]
GameMode = Literal["pvp", "pve"]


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


class GameStateResponse(BaseModel):
    """Full game state returned by game endpoints."""

    game_id: str
    fen: str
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
    last_move: str | None = None
    san: str | None = None
    ai_move: str | None = None
