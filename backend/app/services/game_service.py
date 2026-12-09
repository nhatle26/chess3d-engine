from dataclasses import dataclass, field
from uuid import uuid4

import chess

from app.schemas.game import (
    GameMode,
    GameResult,
    GameStateResponse,
    GameStatus,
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


@dataclass
class GameSession:
    """In-memory representation of an active or finished chess game."""

    game_id: str
    board: chess.Board
    think_time_ms: int
    mode: GameMode = "pvp"
    player_color: TurnColor = "white"
    engine: str | None = None
    elo: int | None = None
    depth: int | None = None
    moves: list[MoveRecord] = field(default_factory=list)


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


def _build_state_response(
    session: GameSession,
    *,
    last_move: str | None = None,
    san: str | None = None,
    ai_move: str | None = None,
) -> GameStateResponse:
    """Serialize a GameSession into a GameStateResponse."""
    board = session.board
    status, result = _resolve_status(board)
    turn: TurnColor = "white" if board.turn == chess.WHITE else "black"
    legal_moves = [] if status != "ongoing" else [move.uci() for move in board.legal_moves]
    return GameStateResponse(
        game_id=session.game_id,
        fen=board.fen(),
        turn=turn,
        status=status,
        result=result,
        is_check=board.is_check(),
        legal_moves=legal_moves,
        moves=list(session.moves),
        mode=session.mode,
        player_color=session.player_color,
        engine=session.engine,
        elo=session.elo,
        last_move=last_move,
        san=san,
        ai_move=ai_move,
    )


class GameService:
    """Service managing chess game sessions and rule validation via python-chess."""

    def __init__(
        self,
        default_think_time_ms: int = 1000,
        stockfish_path: str = "/usr/local/bin/stockfish",
    ) -> None:
        self._default_think_time_ms = default_think_time_ms
        self._stockfish_path = stockfish_path
        self._games: dict[str, GameSession] = {}

    def create_game(
        self,
        fen: str | None = None,
        think_time_ms: int | None = None,
        mode: GameMode = "pvp",
        player_color: TurnColor = "white",
        engine: str = "stockfish",
        elo: int | None = None,
        depth: int | None = None,
    ) -> GameStateResponse:
        """Create a new game from the starting position or an optional FEN."""
        try:
            board = chess.Board(fen) if fen is not None else chess.Board()
        except ValueError as exc:
            raise InvalidFenError(f"Invalid FEN string: {fen}") from exc

        if not board.is_valid():
            raise InvalidFenError(f"Illegal board position in FEN: {fen}")

        if mode == "pve" and not is_registered_engine(engine):
            raise UnsupportedEngineError(f"Engine '{engine}' is not available.")

        game_id = str(uuid4())
        session = GameSession(
            game_id=game_id,
            board=board,
            think_time_ms=think_time_ms or self._default_think_time_ms,
            mode=mode,
            player_color=player_color,
            engine=engine if mode == "pve" else None,
            elo=elo if mode == "pve" else None,
            depth=depth if mode == "pve" else None,
        )
        self._games[game_id] = session
        return _build_state_response(session)

    def get_game(self, game_id: str) -> GameStateResponse:
        """Return the current state of an existing game."""
        session = self._get_session(game_id)
        return _build_state_response(session)

    def make_move(self, game_id: str, uci_move: str) -> GameStateResponse:
        """Validate and apply a UCI move to the specified game."""
        session = self._get_session(game_id)
        san, normalized = self._apply_uci_move(session, uci_move)
        return _build_state_response(session, last_move=normalized, san=san)

    def make_ai_move(
        self,
        game_id: str,
        *,
        engine: str | None = None,
        elo: int | None = None,
        depth: int | None = None,
        think_time_ms: int | None = None,
    ) -> GameStateResponse:
        """Request a move from the selected AI engine and apply it to the game."""
        session = self._get_session(game_id)
        status, _ = _resolve_status(session.board)
        if status != "ongoing":
            raise GameAlreadyOverError(f"Game {game_id} is already finished ({status}).")

        engine_id = engine or session.engine or "stockfish"
        if not is_registered_engine(engine_id):
            raise UnsupportedEngineError(f"Engine '{engine_id}' is not available.")

        resolved_elo = elo if elo is not None else session.elo
        resolved_depth = depth if depth is not None else session.depth
        resolved_time = think_time_ms or session.think_time_ms

        ai_engine = create_engine(
            engine_id,
            stockfish_path=self._stockfish_path,
            elo=resolved_elo,
            depth=resolved_depth,
        )
        try:
            selected_uci = ai_engine.get_move(session.board.fen(), resolved_time)
        finally:
            close_fn = getattr(ai_engine, "close", None)
            if callable(close_fn):
                close_fn()

        san, normalized = self._apply_uci_move(session, selected_uci)
        return _build_state_response(
            session,
            last_move=normalized,
            san=san,
            ai_move=normalized,
        )

    def _apply_uci_move(self, session: GameSession, uci_move: str) -> tuple[str, str]:
        board = session.board
        status, _ = _resolve_status(board)
        if status != "ongoing":
            raise GameAlreadyOverError(f"Game {session.game_id} is already finished ({status}).")

        normalized = uci_move.strip().lower()
        try:
            move = chess.Move.from_uci(normalized)
        except ValueError as exc:
            raise InvalidMoveError(f"Malformed UCI move: {uci_move}") from exc

        if move not in board.legal_moves:
            raise InvalidMoveError(f"Illegal move '{normalized}' for current position.")

        san = board.san(move)
        board.push(move)
        session.moves.append(MoveRecord(uci=normalized, san=san))
        return san, normalized

    def _get_session(self, game_id: str) -> GameSession:
        session = self._games.get(game_id)
        if session is None:
            raise GameNotFoundError(f"Game '{game_id}' not found.")
        return session
