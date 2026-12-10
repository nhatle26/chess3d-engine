"""Skeleton for Task 5.1 (NGƯỜI DÙNG TỰ VIẾT): Dataset từ PGN Lichess + Stockfish.

Hướng dẫn ngắn:
1. Cài thêm `numpy` và `torch` vào `engine/pyproject.toml` khi bắt đầu làm Giai đoạn 5.
2. `board_to_tensor(board)`: Mã hóa bàn cờ thành tensor shape `(12, 8, 8)` (6 loại quân x 2 màu)
   hoặc `(14, 8, 8)` (thêm lượt đi / quyền nhập thành). Không sửa `board` truyền vào.
3. `label_position_with_stockfish(board, stockfish_path, time_ms)`: Dùng `chess.engine` gọi
   Stockfish chấm điểm centipawn, chuẩn hóa về `[-1, 1]` (ví dụ `math.tanh(cp / 400.0)`).
4. `build_dataset_from_pgn(...)`: Đọc file PGN (nhớ ghi nguồn tháng/năm vào `docs/DECISIONS.md`),
   lấy mẫu các thế cờ và lưu ra `data/dataset.npz` (không commit file nặng vào git).
"""

from typing import Any

import chess


def board_to_tensor(board: chess.Board) -> Any:
    """Convert a chess.Board into a numeric tensor (e.g. shape (12, 8, 8), float32).

    Args:
        board: Current chess board (do NOT mutate).
    """
    pass


def label_position_with_stockfish(
    board: chess.Board,
    stockfish_path: str,
    time_ms: int = 50,
) -> float:
    """Score a board position using Stockfish and normalize to [-1.0, 1.0].

    Args:
        board: Current chess board (do NOT mutate).
        stockfish_path: Explicit path to the Stockfish binary.
        time_ms: Analysis time per position in milliseconds.
    """
    pass


def build_dataset_from_pgn(
    pgn_path: str,
    stockfish_path: str,
    max_games: int = 100,
    output_path: str = "data/dataset.npz",
) -> None:
    """Parse Lichess PGN games, label positions with Stockfish, and save dataset."""
    pass
