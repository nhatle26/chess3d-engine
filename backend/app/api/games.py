from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import get_settings
from app.schemas.game import AiMoveRequest, CreateGameRequest, GameStateResponse, MoveRequest
from app.services.game_service import (
    GameAlreadyOverError,
    GameNotFoundError,
    GameService,
    InvalidFenError,
    InvalidMoveError,
    UnsupportedEngineError,
)

router = APIRouter(prefix="/api/games", tags=["games"])

_game_service: GameService | None = None


def get_game_service() -> GameService:
    """Provide a shared GameService instance."""
    global _game_service
    if _game_service is None:
        settings = get_settings()
        _game_service = GameService(
            default_think_time_ms=settings.default_think_time_ms,
            stockfish_path=settings.stockfish_path,
        )
    return _game_service


ServiceDep = Annotated[GameService, Depends(get_game_service)]


@router.post("", response_model=GameStateResponse, status_code=status.HTTP_201_CREATED)
def create_game(
    service: ServiceDep,
    payload: CreateGameRequest | None = None,
) -> GameStateResponse:
    """Create a new chess game."""
    request = payload or CreateGameRequest()
    try:
        return service.create_game(
            fen=request.fen,
            think_time_ms=request.think_time_ms,
            mode=request.mode,
            player_color=request.player_color,
            engine=request.engine,
            elo=request.elo,
            depth=request.depth,
        )
    except (InvalidFenError, UnsupportedEngineError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/{game_id}", response_model=GameStateResponse)
def get_game(
    game_id: str,
    service: ServiceDep,
) -> GameStateResponse:
    """Retrieve the current state of a game."""
    try:
        return service.get_game(game_id)
    except GameNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/{game_id}/moves", response_model=GameStateResponse)
def make_move(
    game_id: str,
    payload: MoveRequest,
    service: ServiceDep,
) -> GameStateResponse:
    """Submit a UCI move for the specified game."""
    try:
        return service.make_move(game_id, payload.move)
    except GameNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except (InvalidMoveError, GameAlreadyOverError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{game_id}/ai-move", response_model=GameStateResponse)
def make_ai_move(
    game_id: str,
    service: ServiceDep,
    payload: AiMoveRequest | None = None,
) -> GameStateResponse:
    """Compute and apply a move from the selected AI engine."""
    request = payload or AiMoveRequest()
    try:
        return service.make_ai_move(
            game_id,
            engine=request.engine,
            elo=request.elo,
            depth=request.depth,
            think_time_ms=request.think_time_ms,
        )
    except GameNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except (UnsupportedEngineError, GameAlreadyOverError, InvalidMoveError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Stockfish binary is not available on this host. Use Minimax or run in Docker.",
        ) from exc
