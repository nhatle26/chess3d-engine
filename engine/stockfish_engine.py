"""Stockfish UCI engine wrapper implementing the ChessEngine interface."""

from pathlib import Path
from types import TracebackType

import chess
import chess.engine

from engine.base import ensure_legal_uci, parse_board_for_search

STOCKFISH_ELO_MIN = 1320
STOCKFISH_ELO_MAX = 3190


def clamp_elo(elo: int) -> int:
    """Clamp requested Elo to Stockfish 17's supported UCI_Elo range."""
    return max(STOCKFISH_ELO_MIN, min(STOCKFISH_ELO_MAX, elo))


class StockfishEngine:
    """Wrapper around an external Stockfish binary via python-chess SimpleEngine."""

    def __init__(self, stockfish_path: str, elo: int | None = None) -> None:
        """Initialize the engine wrapper with explicit binary path and optional Elo cap."""
        if not stockfish_path:
            raise ValueError("stockfish_path must not be empty.")
        self._stockfish_path = stockfish_path
        self._elo = clamp_elo(elo) if elo is not None else None
        self._engine: chess.engine.SimpleEngine | None = None

    @property
    def elo(self) -> int | None:
        """Return the configured UCI_Elo limit, or None if full strength."""
        return self._elo

    def _ensure_started(self) -> chess.engine.SimpleEngine:
        if self._engine is None:
            path = Path(self._stockfish_path)
            if not path.is_file():
                raise FileNotFoundError(f"Stockfish binary not found at '{self._stockfish_path}'.")
            engine = chess.engine.SimpleEngine.popen_uci(str(path))
            if self._elo is not None:
                engine.configure({"UCI_LimitStrength": True, "UCI_Elo": self._elo})
            else:
                engine.configure({"UCI_LimitStrength": False})
            self._engine = engine
        return self._engine

    def get_move(self, fen: str, time_ms: int) -> str:
        """Compute a legal UCI move for the given FEN within time_ms milliseconds."""
        if time_ms <= 0:
            raise ValueError("time_ms must be a positive integer.")

        board = parse_board_for_search(fen)
        engine = self._ensure_started()
        limit = chess.engine.Limit(time=time_ms / 1000.0)
        result = engine.play(board, limit)
        candidate = result.move.uci() if result.move is not None else None
        return ensure_legal_uci(board, candidate)

    def close(self) -> None:
        """Terminate the underlying Stockfish subprocess if running."""
        if self._engine is not None:
            self._engine.quit()
            self._engine = None

    def __enter__(self) -> "StockfishEngine":
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc_val: BaseException | None,
        exc_tb: TracebackType | None,
    ) -> None:
        self.close()
