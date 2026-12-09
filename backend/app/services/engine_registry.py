"""Registry of ready-to-use chess engines for backend API."""

from dataclasses import dataclass

from engine.base import ChessEngine
from engine.classical.minimax_engine import MinimaxEngine
from engine.stockfish_engine import STOCKFISH_ELO_MAX, STOCKFISH_ELO_MIN, StockfishEngine


class UnknownEngineError(Exception):
    """Raised when an unsupported or unfinished engine ID is requested."""


@dataclass(frozen=True)
class EngineSpec:
    """Metadata describing an available chess engine."""

    id: str
    name: str
    supports_elo: bool
    elo_min: int | None = None
    elo_max: int | None = None


_REGISTERED_ENGINES: dict[str, EngineSpec] = {
    "stockfish": EngineSpec(
        id="stockfish",
        name="Stockfish 17",
        supports_elo=True,
        elo_min=STOCKFISH_ELO_MIN,
        elo_max=STOCKFISH_ELO_MAX,
    ),
    "minimax": EngineSpec(
        id="minimax",
        name="Minimax (Tự viết)",
        supports_elo=False,
    ),
}


def list_engines() -> list[EngineSpec]:
    """Return metadata for all engines currently ready for play."""
    return list(_REGISTERED_ENGINES.values())


def is_registered_engine(engine_id: str) -> bool:
    """Return True if engine_id is registered and ready."""
    return engine_id in _REGISTERED_ENGINES


def create_engine(
    engine_id: str,
    *,
    stockfish_path: str,
    elo: int | None = None,
    depth: int | None = None,
) -> ChessEngine:
    """Instantiate a ChessEngine implementation for the requested engine_id."""
    if engine_id == "stockfish":
        return StockfishEngine(stockfish_path=stockfish_path, elo=elo)
    if engine_id == "minimax":
        return MinimaxEngine(max_depth=depth or 3)
    raise UnknownEngineError(f"Engine '{engine_id}' is not available.")
