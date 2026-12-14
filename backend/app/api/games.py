from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.auth import get_optional_user
from app.core.config import get_settings
from app.db.database import get_db
from app.models.chess_models import UserModel
from app.schemas.game import (
    AiMoveRequest,
    CreateGameRequest,
    ForkGameRequest,
    GameListResponse,
    GameReviewResponse,
    GameStateResponse,
    MoveRequest,
    PgnResponse,
    TimeoutRequest,
    UserStatsResponse,
)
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
DbDep = Annotated[Session, Depends(get_db)]
OptionalUserDep = Annotated[UserModel | None, Depends(get_optional_user)]


@router.get("", response_model=GameListResponse)
def list_games(
    db: DbDep,
    service: ServiceDep,
    current_user: OptionalUserDep,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> GameListResponse:
    """List saved games (filtered by authenticated user when logged in)."""
    games = service.list_games(
        db,
        user_id=current_user.id if current_user else None,
        limit=limit,
        offset=offset,
    )
    return GameListResponse(games=games)


@router.get("/stats", response_model=UserStatsResponse)
def get_stats(
    db: DbDep,
    service: ServiceDep,
    current_user: OptionalUserDep,
) -> UserStatsResponse:
    """Return personal W/D/L statistics and estimated Elo."""
    return service.get_user_stats(
        db,
        user_id=current_user.id if current_user else None,
    )


@router.post("", response_model=GameStateResponse, status_code=status.HTTP_201_CREATED)
def create_game(
    db: DbDep,
    service: ServiceDep,
    current_user: OptionalUserDep,
    payload: CreateGameRequest | None = None,
) -> GameStateResponse:
    """Create a new chess game."""
    request = payload or CreateGameRequest()
    try:
        return service.create_game(
            db,
            fen=request.fen,
            think_time_ms=request.think_time_ms,
            time_control_seconds=request.time_control_seconds,
            mode=request.mode,
            player_color=request.player_color,
            engine=request.engine,
            elo=request.elo,
            depth=request.depth,
            user_id=current_user.id if current_user else None,
        )
    except (InvalidFenError, UnsupportedEngineError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/{game_id}", response_model=GameStateResponse)
def get_game(
    game_id: str,
    db: DbDep,
    service: ServiceDep,
) -> GameStateResponse:
    """Retrieve the current state of a game."""
    try:
        return service.get_game(db, game_id)
    except GameNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/{game_id}/pgn", response_model=PgnResponse)
def get_game_pgn(
    game_id: str,
    db: DbDep,
    service: ServiceDep,
) -> PgnResponse:
    """Export a game in PGN format."""
    try:
        pgn = service.export_pgn(db, game_id)
        return PgnResponse(game_id=game_id, pgn=pgn)
    except GameNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/{game_id}/moves", response_model=GameStateResponse)
def make_move(
    game_id: str,
    payload: MoveRequest,
    db: DbDep,
    service: ServiceDep,
) -> GameStateResponse:
    """Submit a UCI move for the specified game."""
    try:
        return service.make_move(db, game_id, payload.move)
    except GameNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except (InvalidMoveError, GameAlreadyOverError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{game_id}/ai-move", response_model=GameStateResponse)
def make_ai_move(
    game_id: str,
    db: DbDep,
    service: ServiceDep,
    payload: AiMoveRequest | None = None,
) -> GameStateResponse:
    """Compute and apply a move from the selected AI engine."""
    request = payload or AiMoveRequest()
    try:
        return service.make_ai_move(
            db,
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


@router.post("/{game_id}/undo", response_model=GameStateResponse)
def undo_move(
    game_id: str,
    db: DbDep,
    service: ServiceDep,
) -> GameStateResponse:
    """Undo the last move (1 ply in PvP, or back to player turn in PvE)."""
    try:
        return service.undo_move(db, game_id)
    except GameNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except InvalidMoveError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{game_id}/timeout", response_model=GameStateResponse)
def timeout_game(
    game_id: str,
    payload: TimeoutRequest,
    db: DbDep,
    service: ServiceDep,
) -> GameStateResponse:
    """Mark an ongoing game as finished due to clock expiration."""
    try:
        return service.timeout_game(db, game_id, payload.loser)
    except GameNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except GameAlreadyOverError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post(
    "/{game_id}/fork",
    response_model=GameStateResponse,
    status_code=status.HTTP_201_CREATED,
)
def fork_game(
    game_id: str,
    payload: ForkGameRequest,
    db: DbDep,
    service: ServiceDep,
    current_user: OptionalUserDep,
) -> GameStateResponse:
    """Create a new game branched from an existing game at a specific ply."""
    try:
        return service.fork_game(
            db,
            game_id,
            ply=payload.ply,
            mode=payload.mode,
            player_color=payload.player_color,
            engine=payload.engine,
            elo=payload.elo,
            depth=payload.depth,
            time_control_seconds=payload.time_control_seconds,
            user_id=current_user.id if current_user else None,
        )
    except GameNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except (InvalidMoveError, UnsupportedEngineError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{game_id}/review", response_model=GameReviewResponse)
def review_game(
    game_id: str,
    db: DbDep,
    service: ServiceDep,
) -> GameReviewResponse:
    """Analyze every move in a game with Stockfish."""
    try:
        return service.review_game(db, game_id)
    except GameNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Stockfish binary is not available on this host. Use Minimax or run in Docker.",
        ) from exc
