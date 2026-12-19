"""Task 5.1: Dataset builder from Lichess PGN games labeled by Stockfish."""

import math
from pathlib import Path

import chess
import chess.engine
import chess.pgn
import numpy as np

PIECE_ORDER: tuple[chess.PieceType, ...] = (
    chess.PAWN,
    chess.KNIGHT,
    chess.BISHOP,
    chess.ROOK,
    chess.QUEEN,
    chess.KING,
)


def board_to_tensor(board: chess.Board) -> np.ndarray:
    """Convert a chess.Board into a float32 tensor of shape (12, 8, 8).

    Channels 0..5 encode White pieces (P, N, B, R, Q, K) and
    channels 6..11 encode Black pieces (p, n, b, r, q, k).
    Does NOT mutate the input board.
    """
    tensor = np.zeros((12, 8, 8), dtype=np.float32)
    for square, piece in board.piece_map().items():
        type_idx = PIECE_ORDER.index(piece.piece_type)
        channel = type_idx if piece.color == chess.WHITE else type_idx + 6
        row = 7 - chess.square_rank(square)
        col = chess.square_file(square)
        tensor[channel, row, col] = 1.0
    return tensor


def score_to_value(score: chess.engine.PovScore, cp_scale: float = 400.0) -> float:
    """Normalize a Stockfish PovScore (from White's perspective) to [-1.0, 1.0]."""
    white_score = score.white()
    if white_score.is_mate():
        mate_in = white_score.mate()
        if mate_in is None:
            return 0.0
        return 1.0 if mate_in > 0 else -1.0

    cp = white_score.score(mate_score=10_000)
    if cp is None:
        return 0.0
    return float(math.tanh(cp / cp_scale))


def label_position_with_stockfish(
    board: chess.Board,
    stockfish_path: str,
    time_ms: int = 50,
) -> float:
    """Score a board position using Stockfish and normalize to [-1.0, 1.0]."""
    limit = chess.engine.Limit(time=max(time_ms, 1) / 1000.0)
    snapshot = board.copy(stack=False)
    with chess.engine.SimpleEngine.popen_uci(stockfish_path) as engine:
        info = engine.analyse(snapshot, limit)
    return score_to_value(info["score"])


def build_dataset_from_pgn(
    pgn_path: str,
    stockfish_path: str,
    max_games: int = 100,
    output_path: str = "data/dataset.npz",
    sample_every_n_plies: int = 4,
    min_ply: int = 6,
    time_ms: int = 50,
) -> tuple[int, int]:
    """Parse Lichess PGN games, label sampled positions with Stockfish, and save .npz dataset.

    Returns:
        Tuple of (num_games_processed, num_positions_saved).
    """
    pgn_file = Path(pgn_path)
    out_file = Path(output_path)
    out_file.parent.mkdir(parents=True, exist_ok=True)

    features: list[np.ndarray] = []
    labels: list[float] = []
    games_processed = 0
    limit = chess.engine.Limit(time=max(time_ms, 1) / 1000.0)

    with (
        pgn_file.open("r", encoding="utf-8", errors="replace") as handle,
        chess.engine.SimpleEngine.popen_uci(stockfish_path) as engine,
    ):
        while games_processed < max_games:
            game = chess.pgn.read_game(handle)
            if game is None:
                break
            games_processed += 1

            board = game.board()
            for ply_idx, move in enumerate(game.mainline_moves(), start=1):
                board.push(move)
                if ply_idx < min_ply or ply_idx % sample_every_n_plies != 0:
                    continue
                if board.is_game_over(claim_draw=True):
                    continue
                info = engine.analyse(board, limit)
                features.append(board_to_tensor(board))
                labels.append(score_to_value(info["score"]))

    if features:
        x_arr = np.stack(features, axis=0).astype(np.float32)
        y_arr = np.asarray(labels, dtype=np.float32)
    else:
        x_arr = np.zeros((0, 12, 8, 8), dtype=np.float32)
        y_arr = np.zeros((0,), dtype=np.float32)

    np.savez_compressed(out_file, X=x_arr, y=y_arr)
    return games_processed, int(len(labels))
