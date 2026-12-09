"""Tests for ChessEngine interface and StockfishEngine wrapper."""

import os
from pathlib import Path
from unittest.mock import MagicMock, patch

import chess
import chess.engine
import pytest
from engine.base import ChessEngine, ensure_legal_uci, parse_board_for_search
from engine.stockfish_engine import (
    STOCKFISH_ELO_MAX,
    STOCKFISH_ELO_MIN,
    StockfishEngine,
    clamp_elo,
)


def test_stockfish_engine_implements_protocol() -> None:
    engine = StockfishEngine(stockfish_path="/fake/stockfish", elo=1500)
    assert isinstance(engine, ChessEngine)


def test_clamp_elo_bounds() -> None:
    assert clamp_elo(800) == STOCKFISH_ELO_MIN
    assert clamp_elo(1500) == 1500
    assert clamp_elo(4000) == STOCKFISH_ELO_MAX


def test_validation_errors() -> None:
    with pytest.raises(ValueError, match="stockfish_path"):
        StockfishEngine(stockfish_path="")

    engine = StockfishEngine(stockfish_path="/nonexistent/stockfish")
    with pytest.raises(ValueError, match="time_ms"):
        engine.get_move(chess.STARTING_FEN, time_ms=0)

    with pytest.raises(FileNotFoundError):
        engine.get_move(chess.STARTING_FEN, time_ms=100)


def test_parse_board_rejects_invalid_and_finished_games() -> None:
    with pytest.raises(ValueError, match="Invalid FEN"):
        parse_board_for_search("invalid-fen")

    # Scholar's mate finished position
    mate_fen = "r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4"
    with pytest.raises(ValueError, match="finished game"):
        parse_board_for_search(mate_fen)


def test_ensure_legal_uci_filters_illegal_move() -> None:
    board = chess.Board()
    # Illegal move e2e5 falls back to a legal move without mutating board
    chosen = ensure_legal_uci(board, "e2e5")
    assert chess.Move.from_uci(chosen) in board.legal_moves
    assert board.fen() == chess.STARTING_FEN


def test_stockfish_engine_configures_elo_and_returns_legal_move(tmp_path: Path) -> None:
    fake_bin = tmp_path / "stockfish"
    fake_bin.write_text("dummy")

    mock_simple_engine = MagicMock()
    mock_simple_engine.play.return_value = chess.engine.PlayResult(
        move=chess.Move.from_uci("e2e4"),
        ponder=None,
    )

    with patch("chess.engine.SimpleEngine.popen_uci", return_value=mock_simple_engine) as popen:
        with StockfishEngine(stockfish_path=str(fake_bin), elo=1450) as engine:
            move = engine.get_move(chess.STARTING_FEN, time_ms=200)
            assert move == "e2e4"

        popen.assert_called_once_with(str(fake_bin))
        mock_simple_engine.configure.assert_called_once_with(
            {"UCI_LimitStrength": True, "UCI_Elo": 1450}
        )
        mock_simple_engine.quit.assert_called_once()


def test_stockfish_engine_single_legal_move_and_mate_in_one(tmp_path: Path) -> None:
    fake_bin = tmp_path / "stockfish"
    fake_bin.write_text("dummy")

    # Position with only 1 legal move for Black: Ka8 -> Kb8 (a8b8)
    only_one_move_fen = "k7/8/1K6/8/8/8/8/2R5 b - - 0 1"
    # Mate-in-1 position for White: Qh5xf7#
    mate_in_one_fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"

    mock_simple_engine = MagicMock()
    mock_simple_engine.play.side_effect = [
        chess.engine.PlayResult(move=chess.Move.from_uci("a8b8"), ponder=None),
        chess.engine.PlayResult(move=chess.Move.from_uci("h5f7"), ponder=None),
    ]

    with patch("chess.engine.SimpleEngine.popen_uci", return_value=mock_simple_engine):
        with StockfishEngine(stockfish_path=str(fake_bin)) as engine:
            assert engine.get_move(only_one_move_fen, time_ms=100) == "a8b8"
            assert engine.get_move(mate_in_one_fen, time_ms=100) == "h5f7"

        mock_simple_engine.configure.assert_called_once_with({"UCI_LimitStrength": False})


@pytest.mark.skipif(
    not Path(os.environ.get("STOCKFISH_PATH", "")).is_file(),
    reason="STOCKFISH_PATH binary not available in local environment",
)
def test_live_stockfish_integration() -> None:
    stockfish_path = os.environ["STOCKFISH_PATH"]
    with StockfishEngine(stockfish_path=stockfish_path, elo=1350) as engine:
        move = engine.get_move(chess.STARTING_FEN, time_ms=100)
        board = chess.Board()
        assert chess.Move.from_uci(move) in board.legal_moves
