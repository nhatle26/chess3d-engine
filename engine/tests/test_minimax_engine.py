"""TDD tests for Task 2.2 (MinimaxEngine).

Run after implementing engine/classical/minimax_engine.py:
    cd engine && uv run pytest tests/test_minimax_engine.py -v
"""

import chess
from engine.base import ChessEngine
from engine.classical.minimax_engine import MinimaxEngine, evaluate, order_moves


def test_minimax_engine_implements_protocol() -> None:
    engine = MinimaxEngine(max_depth=2)
    assert isinstance(engine, ChessEngine)


def test_evaluate_symmetry_and_material_advantage() -> None:
    start_board = chess.Board()
    assert evaluate(start_board) == 0

    white_up_queen = chess.Board("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")
    white_up_queen.remove_piece_at(chess.D8)  # remove Black queen
    assert evaluate(white_up_queen) > 0

    black_up_rook = chess.Board("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")
    black_up_rook.remove_piece_at(chess.A1)  # remove White rook
    assert evaluate(black_up_rook) < 0


def test_order_moves_preserves_all_legal_moves_and_prioritizes_captures() -> None:
    # White pawn on e4 can capture Black pawn on d5
    board = chess.Board("rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2")
    ordered = order_moves(board)
    legal = list(board.legal_moves)

    assert len(ordered) == len(legal)
    assert set(ordered) == set(legal)
    capture_move = chess.Move.from_uci("e4d5")
    # Capture should appear near the front (before quiet pawn/piece moves)
    assert ordered.index(capture_move) < 5


def test_get_move_returns_legal_move_on_starting_position() -> None:
    engine = MinimaxEngine(max_depth=2)
    move = engine.get_move(chess.STARTING_FEN, time_ms=1000)
    board = chess.Board()
    assert chess.Move.from_uci(move) in board.legal_moves


def test_get_move_finds_mate_in_one() -> None:
    mate_in_one_fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"
    engine = MinimaxEngine(max_depth=2)
    assert engine.get_move(mate_in_one_fen, time_ms=2000) == "h5f7"


def test_get_move_captures_hanging_queen() -> None:
    # Black queen on d5 is undefended and can be captured by White queen on d1 (d1d5)
    fen = "4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1"
    engine = MinimaxEngine(max_depth=2)
    assert engine.get_move(fen, time_ms=2000) == "d1d5"


def test_get_move_handles_single_legal_move() -> None:
    only_one_move_fen = "k7/8/1K6/8/8/8/8/2R5 b - - 0 1"
    engine = MinimaxEngine(max_depth=2)
    assert engine.get_move(only_one_move_fen, time_ms=1000) == "a8b8"
