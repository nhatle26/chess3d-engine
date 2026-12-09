"""Base interface and shared helpers for all chess engines."""

from typing import Protocol, runtime_checkable

import chess


@runtime_checkable
class ChessEngine(Protocol):
    """Unified interface implemented by all chess engines (Stockfish, Minimax, Neural)."""

    def get_move(self, fen: str, time_ms: int) -> str:
        """Return a legal UCI move (e.g. 'e2e4', 'e7e8q') for the given FEN within time_ms."""
        ...


def parse_board_for_search(fen: str) -> chess.Board:
    """Create a fresh chess.Board copy from FEN and verify the game is not already over."""
    try:
        board = chess.Board(fen)
    except ValueError as exc:
        raise ValueError(f"Invalid FEN string: {fen}") from exc

    if not board.is_valid():
        raise ValueError(f"Illegal board position in FEN: {fen}")
    if board.is_game_over(claim_draw=True):
        raise ValueError("Cannot select a move for a finished game.")
    return board


def ensure_legal_uci(board: chess.Board, candidate_uci: str | None) -> str:
    """Ensure the returned move is a legal UCI move on board without mutating board."""
    legal_moves = list(board.legal_moves)
    if not legal_moves:
        raise ValueError("No legal moves available in the current position.")

    if candidate_uci:
        try:
            move = chess.Move.from_uci(candidate_uci.strip().lower())
            if move in board.legal_moves:
                return move.uci()
        except ValueError:
            pass

    return legal_moves[0].uci()
