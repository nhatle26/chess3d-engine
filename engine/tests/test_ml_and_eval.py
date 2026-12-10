"""TDD tests for Tasks 5.1-5.4 (ML pipeline, NeuralEngine, and Elo Arena).

Run specific tests as you implement each task:
    cd engine && uv run pytest tests/test_ml_and_eval.py -v
"""

import chess
from engine.base import ChessEngine
from engine.eval.arena import calculate_elo_delta, expected_score, play_game
from engine.ml.dataset import board_to_tensor
from engine.ml.player import NeuralEngine


def test_board_to_tensor_does_not_mutate_board() -> None:
    board = chess.Board()
    before_fen = board.fen()
    tensor = board_to_tensor(board)
    assert tensor is not None
    assert board.fen() == before_fen


def test_neural_engine_implements_protocol() -> None:
    engine = NeuralEngine(checkpoint_path="checkpoints/dummy.pt")
    assert isinstance(engine, ChessEngine)


def test_expected_score_and_elo_delta() -> None:
    assert abs(expected_score(1500.0, 1500.0) - 0.5) < 1e-6
    assert expected_score(1700.0, 1500.0) > 0.7
    assert calculate_elo_delta(1.0, 0.5, k_factor=32.0) == 16.0
    assert calculate_elo_delta(0.5, 0.5, k_factor=32.0) == 0.0


def test_play_game_returns_valid_pgn_result() -> None:
    class FirstLegalEngine:
        def get_move(self, fen: str, time_ms: int) -> str:
            board = chess.Board(fen)
            return next(iter(board.legal_moves)).uci()

    result = play_game(FirstLegalEngine(), FirstLegalEngine(), time_ms=50)
    assert result in {"1-0", "0-1", "1/2-1/2"}
