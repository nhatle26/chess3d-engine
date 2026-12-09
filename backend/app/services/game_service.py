from typing import cast
from uuid import uuid4

import chess
import chess.pgn
from sqlalchemy import desc, select
from sqlalchemy.orm import Session, selectinload

from app.models.chess_models import GameModel, MoveModel
from app.schemas.game import (
    GameMode,
    GameResult,
    GameStateResponse,
    GameStatus,
    GameSummaryItem,
    MoveRecord,
    TurnColor,
)
from app.services.engine_registry import create_engine, is_registered_engine


class GameNotFoundError(Exception):
    """Raised when a requested game ID does not exist."""


class InvalidFenError(Exception):
    """Raised when a provided FEN string is invalid."""


class GameAlreadyOverError(Exception):
    """Raised when a move is attempted on a finished game."""


class InvalidMoveError(Exception):
    """Raised when a move is malformed or illegal in the current position."""


class UnsupportedEngineError(Exception):
    """Raised when a requested engine ID is not registered."""


def _resolve_status(board: chess.Board) -> tuple[GameStatus, GameResult]:
    """Determine the current game status and result from a python-chess Board."""
    if board.is_checkmate():
        winner: GameResult = "1-0" if board.turn == chess.BLACK else "0-1"
        return "checkmate", winner
    if board.is_stalemate():
        return "stalemate", "1/2-1/2"
    if board.is_insufficient_material():
        return "draw_insufficient_material", "1/2-1/2"
    if board.is_fifty_moves():
        return "draw_fifty_moves", "1/2-1/2"
    if board.is_repetition(3):
        return "draw_repetition", "1/2-1/2"
    return "ongoing", None


def _replay_board(game_model: GameModel) -> chess.Board:
    """Reconstruct a python-chess Board with full move history from DB."""
    board = chess.Board(game_model.initial_fen)
    for move_model in game_model.moves:
        board.push(chess.Move.from_uci(move_model.uci))
    return board


def _build_state_response(
    game_model: GameModel,
    board: chess.Board,
    *,
    last_move: str | None = None,
    san: str | None = None,
    ai_move: str | None = None,
) -> GameStateResponse:
    """Serialize a GameModel and Board into a GameStateResponse."""
    status, result = _resolve_status(board)
    turn: TurnColor = "white" if board.turn == chess.WHITE else "black"
    legal_moves = [] if status != "ongoing" else [move.uci() for move in board.legal_moves]
    moves = [MoveRecord(uci=m.uci, san=m.san, fen_after=m.fen_after) for m in game_model.moves]
    return GameStateResponse(
        game_id=game_model.id,
        fen=board.fen(),
        initial_fen=game_model.initial_fen,
        turn=turn,
        status=status,
        result=result,
        is_check=board.is_check(),
        legal_moves=legal_moves,
        moves=moves,
        mode=cast(GameMode, game_model.mode),
        player_color=cast(TurnColor, game_model.player_color),
        engine=game_model.engine,
        elo=game_model.elo,
        last_move=last_move,
        san=san,
        ai_move=ai_move,
    )


class GameService:
    """Service managing persisted chess games and rule validation via python-chess."""

    def __init__(
        self,
        default_think_time_ms: int = 1000,
        stockfish_path: str = "/usr/local/bin/stockfish",
    ) -> None:
        self._default_think_time_ms = default_think_time_ms
        self._stockfish_path = stockfish_path

    def create_game(
        self,
        db: Session,
        *,
        fen: str | None = None,
        think_time_ms: int | None = None,
        mode: GameMode = "pvp",
        player_color: TurnColor = "white",
        engine: str = "stockfish",
        elo: int | None = None,
        depth: int | None = None,
        user_id: str | None = None,
    ) -> GameStateResponse:
        """Create and persist a new game from the starting position or an optional FEN."""
        try:
            board = chess.Board(fen) if fen is not None else chess.Board()
        except ValueError as exc:
            raise InvalidFenError(f"Invalid FEN string: {fen}") from exc

        if not board.is_valid():
            raise InvalidFenError(f"Illegal board position in FEN: {fen}")

        if mode == "pve" and not is_registered_engine(engine):
            raise UnsupportedEngineError(f"Engine '{engine}' is not available.")

        status, result = _resolve_status(board)
        initial_fen = board.fen()
        game_model = GameModel(
            id=str(uuid4()),
            user_id=user_id,
            initial_fen=initial_fen,
            current_fen=initial_fen,
            mode=mode,
            player_color=player_color,
            engine=engine if mode == "pve" else None,
            elo=elo if mode == "pve" else None,
            depth=depth if mode == "pve" else None,
            think_time_ms=think_time_ms or self._default_think_time_ms,
            status=status,
            result=result,
        )
        db.add(game_model)
        db.commit()
        db.refresh(game_model)
        return _build_state_response(game_model, board)

    def get_game(self, db: Session, game_id: str) -> GameStateResponse:
        """Return the current state of an existing game."""
        game_model = self._get_game_model(db, game_id)
        board = _replay_board(game_model)
        last = game_model.moves[-1] if game_model.moves else None
        return _build_state_response(
            game_model,
            board,
            last_move=last.uci if last else None,
            san=last.san if last else None,
        )

    def list_games(
        self,
        db: Session,
        *,
        user_id: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> list[GameSummaryItem]:
        """List saved games ordered from newest to oldest."""
        stmt = (
            select(GameModel)
            .options(selectinload(GameModel.moves))
            .order_by(desc(GameModel.created_at))
            .limit(limit)
            .offset(offset)
        )
        if user_id is not None:
            stmt = stmt.where(GameModel.user_id == user_id)

        rows = db.scalars(stmt).all()
        return [
            GameSummaryItem(
                game_id=row.id,
                mode=cast(GameMode, row.mode),
                player_color=cast(TurnColor, row.player_color),
                engine=row.engine,
                elo=row.elo,
                status=cast(GameStatus, row.status),
                result=cast(GameResult, row.result),
                move_count=len(row.moves),
                created_at=row.created_at,
            )
            for row in rows
        ]

    def export_pgn(self, db: Session, game_id: str) -> str:
        """Export a persisted game as a standard PGN string."""
        game_model = self._get_game_model(db, game_id)
        board = _replay_board(game_model)
        pgn_game = chess.pgn.Game.from_board(board)
        pgn_game.headers["Event"] = "Chess AI Web Game"
        pgn_game.headers["Date"] = game_model.created_at.strftime("%Y.%m.%d")
        if game_model.mode == "pve":
            ai_label = f"{game_model.engine or 'AI'}"
            if game_model.elo is not None:
                ai_label = f"{ai_label} (Elo {game_model.elo})"
            if game_model.player_color == "white":
                pgn_game.headers["White"] = "Player"
                pgn_game.headers["Black"] = ai_label
            else:
                pgn_game.headers["White"] = ai_label
                pgn_game.headers["Black"] = "Player"
        else:
            pgn_game.headers["White"] = "Player 1"
            pgn_game.headers["Black"] = "Player 2"

        pgn_game.headers["Result"] = game_model.result or "*"
        return str(pgn_game)

    def make_move(self, db: Session, game_id: str, uci_move: str) -> GameStateResponse:
        """Validate, apply, and persist a UCI move."""
        game_model = self._get_game_model(db, game_id)
        board = _replay_board(game_model)
        san, normalized = self._apply_uci_move(db, game_model, board, uci_move)
        return _build_state_response(game_model, board, last_move=normalized, san=san)

    def make_ai_move(
        self,
        db: Session,
        game_id: str,
        *,
        engine: str | None = None,
        elo: int | None = None,
        depth: int | None = None,
        think_time_ms: int | None = None,
    ) -> GameStateResponse:
        """Request a move from the selected AI engine and persist it."""
        game_model = self._get_game_model(db, game_id)
        board = _replay_board(game_model)
        status, _ = _resolve_status(board)
        if status != "ongoing":
            raise GameAlreadyOverError(f"Game {game_id} is already finished ({status}).")

        engine_id = engine or game_model.engine or "stockfish"
        if not is_registered_engine(engine_id):
            raise UnsupportedEngineError(f"Engine '{engine_id}' is not available.")

        resolved_elo = elo if elo is not None else game_model.elo
        resolved_depth = depth if depth is not None else game_model.depth
        resolved_time = think_time_ms or game_model.think_time_ms

        ai_engine = create_engine(
            engine_id,
            stockfish_path=self._stockfish_path,
            elo=resolved_elo,
            depth=resolved_depth,
        )
        try:
            selected_uci = ai_engine.get_move(board.fen(), resolved_time)
        finally:
            close_fn = getattr(ai_engine, "close", None)
            if callable(close_fn):
                close_fn()

        san, normalized = self._apply_uci_move(db, game_model, board, selected_uci)
        return _build_state_response(
            game_model,
            board,
            last_move=normalized,
            san=san,
            ai_move=normalized,
        )

    def _apply_uci_move(
        self,
        db: Session,
        game_model: GameModel,
        board: chess.Board,
        uci_move: str,
    ) -> tuple[str, str]:
        status, _ = _resolve_status(board)
        if status != "ongoing":
            raise GameAlreadyOverError(f"Game {game_model.id} is already finished ({status}).")

        normalized = uci_move.strip().lower()
        try:
            move = chess.Move.from_uci(normalized)
        except ValueError as exc:
            raise InvalidMoveError(f"Malformed UCI move: {uci_move}") from exc

        if move not in board.legal_moves:
            raise InvalidMoveError(f"Illegal move '{normalized}' for current position.")

        san = board.san(move)
        board.push(move)
        new_status, new_result = _resolve_status(board)
        new_fen = board.fen()

        move_model = MoveModel(
            game_id=game_model.id,
            ply=len(game_model.moves) + 1,
            uci=normalized,
            san=san,
            fen_after=new_fen,
        )
        game_model.moves.append(move_model)
        game_model.current_fen = new_fen
        game_model.status = new_status
        game_model.result = new_result
        db.add(move_model)
        db.commit()
        db.refresh(game_model)
        return san, normalized

    def _get_game_model(self, db: Session, game_id: str) -> GameModel:
        stmt = (
            select(GameModel).options(selectinload(GameModel.moves)).where(GameModel.id == game_id)
        )
        game_model = db.scalar(stmt)
        if game_model is None:
            raise GameNotFoundError(f"Game '{game_id}' not found.")
        return game_model
