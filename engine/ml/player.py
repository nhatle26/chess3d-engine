"""Skeleton for Task 5.3 (NGƯỜI DÙNG TỰ VIẾT): NeuralEngine implementing ChessEngine.

Hướng dẫn ngắn:
1. Nạp model PyTorch từ `checkpoint_path` (chạy trên CPU/GPU ở chế độ `eval()`).
2. Trong `get_move(fen, time_ms)`: tạo bản sao `board = parse_board_for_search(fen)`,
   duyệt các nước hợp lệ (hoặc kết hợp 1-ply / alpha-beta nông dùng `ChessNet` làm hàm `evaluate`),
   chọn nước tốt nhất theo lượt đi và lọc lại qua `ensure_legal_uci(board, best_uci)`.
"""


class NeuralEngine:
    """Chess engine powered by a trained PyTorch ChessNet."""

    def __init__(self, checkpoint_path: str) -> None:
        """Load trained weights from checkpoint_path."""
        pass

    def get_move(self, fen: str, time_ms: int) -> str:
        """Select a legal UCI move for the given FEN within time_ms milliseconds."""
        pass
