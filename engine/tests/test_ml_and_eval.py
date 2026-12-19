"""Unit tests for Stage 5 (ML dataset, ChessNet, training, NeuralEngine, and Elo Arena)."""

import json
import random
from pathlib import Path

import chess
import numpy as np
import torch
from engine.base import ChessEngine
from engine.eval.arena import (
    calculate_elo_delta,
    expected_score,
    export_results_markdown,
    play_game,
    run_match,
)
from engine.ml.dataset import board_to_tensor, score_to_value
from engine.ml.model import ChessNet
from engine.ml.neural_engine import NeuralEngine
from engine.ml.train import set_seed, train_model


class _DeterministicFirstMoveEngine:
    """Fast mock engine returning the first legal move."""

    def get_move(self, fen: str, time_ms: int) -> str:
        board = chess.Board(fen)
        return next(iter(board.legal_moves)).uci()


class _RandomMoveEngine:
    """Fast mock engine picking a seeded random legal move."""

    def __init__(self, seed: int = 0) -> None:
        self._rng = random.Random(seed)

    def get_move(self, fen: str, time_ms: int) -> str:
        board = chess.Board(fen)
        return self._rng.choice(list(board.legal_moves)).uci()


def test_board_to_tensor_shape_values_and_immutability() -> None:
    board = chess.Board()
    fen_before = board.fen()

    tensor = board_to_tensor(board)

    assert tensor.shape == (12, 8, 8)
    assert tensor.dtype == np.float32
    assert float(tensor.sum()) == 32.0
    assert board.fen() == fen_before


def test_score_to_value_bounds() -> None:
    import chess.engine

    equal = chess.engine.PovScore(chess.engine.Cp(0), chess.WHITE)
    winning = chess.engine.PovScore(chess.engine.Cp(1200), chess.WHITE)
    mate_white = chess.engine.PovScore(chess.engine.Mate(3), chess.WHITE)
    mate_black = chess.engine.PovScore(chess.engine.Mate(-2), chess.WHITE)

    assert score_to_value(equal) == 0.0
    assert 0.9 < score_to_value(winning) <= 1.0
    assert score_to_value(mate_white) == 1.0
    assert score_to_value(mate_black) == -1.0


def test_chess_net_forward_shape_and_range() -> None:
    model = ChessNet(in_channels=12, hidden_channels=16)
    batch = torch.randn(4, 12, 8, 8)
    out = model(batch)

    assert out.shape == (4, 1)
    assert torch.all(out >= -1.0)
    assert torch.all(out <= 1.0)


def test_train_model_and_neural_engine_end_to_end(tmp_path: Path) -> None:
    set_seed(42)
    rng = np.random.default_rng(42)
    x_data = rng.integers(0, 2, size=(12, 12, 8, 8)).astype(np.float32)
    y_data = rng.uniform(-0.8, 0.8, size=(12,)).astype(np.float32)

    dataset_file = tmp_path / "dataset.npz"
    np.savez_compressed(dataset_file, X=x_data, y=y_data)

    out_dir = tmp_path / "checkpoints"
    history = train_model(
        dataset_path=str(dataset_file),
        output_dir=str(out_dir),
        epochs=2,
        batch_size=4,
        lr=1e-3,
        seed=42,
        hidden_channels=16,
    )

    assert len(history["train_loss"]) == 2
    assert len(history["val_loss"]) == 2
    assert (out_dir / "model.pt").is_file()
    assert (out_dir / "config.json").is_file()

    cfg = json.loads((out_dir / "config.json").read_text(encoding="utf-8"))
    assert cfg["hidden_channels"] == 16

    engine = NeuralEngine(checkpoint_path=str(out_dir / "model.pt"), search_depth=1)
    assert isinstance(engine, ChessEngine)

    # Starting position
    start_move = engine.get_move(chess.STARTING_FEN, time_ms=500)
    start_board = chess.Board()
    assert chess.Move.from_uci(start_move) in start_board.legal_moves

    # Forced single legal move position (White king in check with only one escape)
    forced_fen = "4k3/8/8/8/8/8/4r3/4K3 w - - 0 1"
    forced_board = chess.Board(forced_fen)
    forced_move = engine.get_move(forced_fen, time_ms=500)
    assert chess.Move.from_uci(forced_move) in forced_board.legal_moves


def test_elo_helpers_and_arena_match(tmp_path: Path) -> None:
    assert abs(expected_score(1500, 1500) - 0.5) < 1e-6
    assert expected_score(1900, 1500) > 0.9
    assert calculate_elo_delta(1.0, 0.5, k_factor=32.0) == 16.0

    eng_a = _DeterministicFirstMoveEngine()
    eng_b = _RandomMoveEngine(seed=7)

    result = play_game(eng_a, eng_b, time_ms=50, max_plies=20)
    assert result in {"1-0", "0-1", "1/2-1/2"}

    stats = run_match(eng_a, eng_b, num_games=4, time_ms=50, seed=42, opening_plies=2)
    assert stats["games"] == 4.0
    assert stats["a_wins"] + stats["draws"] + stats["b_wins"] == 4.0

    readme = tmp_path / "README.md"
    readme.write_text(
        "# Test\n\n"
        "| Engine | Mô tả | Elo ước lượng (±) | Số ván | Ghi chú |\n"
        "| --- | --- | --- | --- | --- |\n"
        "| Old | Old desc | TBD | TBD | TBD |\n",
        encoding="utf-8",
    )
    export_results_markdown(
        [
            {
                "engine": "MinimaxEngine",
                "description": "Alpha-Beta",
                "elo": "1420 ± 35",
                "games": 100,
                "notes": "Stockfish 17",
            }
        ],
        readme_path=str(readme),
        results_dir=str(tmp_path / "results"),
    )

    updated_readme = readme.read_text(encoding="utf-8")
    assert "MinimaxEngine" in updated_readme
    assert "1420 ± 35" in updated_readme
    assert (tmp_path / "results" / "elo_summary.md").is_file()
