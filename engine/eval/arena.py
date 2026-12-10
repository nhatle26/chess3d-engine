"""Skeleton for Task 5.4 (NGƯỜI DÙNG TỰ VIẾT): Engine Arena & Elo Evaluation.

Hướng dẫn ngắn (theo docs/CONVENTIONS.md mục 5):
1. `expected_score(rating_a, rating_b)`: Công thức Elo chuẩn `1 / (1 + 10 ** ((R_b - R_a) / 400))`.
2. `play_game(white, black, ...)`: Cho 2 engine đấu 1 ván (kiểm tra luật bằng `python-chess`),
   trả về `"1-0"`, `"0-1"`, hoặc `"1/2-1/2"`.
3. `run_match(...)`: Đấu tối thiểu 100 ván mỗi cặp, đổi màu Trắng/Đen luân phiên,
   dùng thế cờ mở đầu ngẫu nhiên có seed cố định, ghi lại phiên bản Stockfish.
4. `export_results_markdown(...)`: Xuất bảng kết quả Elo vào `README.md` và `engine/eval/results/`.
"""

from engine.base import ChessEngine


def expected_score(rating_a: float, rating_b: float) -> float:
    """Compute expected score of player A against player B using the Elo formula."""
    pass


def calculate_elo_delta(score: float, expected: float, k_factor: float = 32.0) -> float:
    """Compute Elo rating change given actual score (1.0, 0.5, 0.0) and expected score."""
    pass


def play_game(
    white: ChessEngine,
    black: ChessEngine,
    time_ms: int = 200,
    opening_moves: list[str] | None = None,
) -> str:
    """Play a single game between white and black engines and return '1-0', '0-1', or '1/2-1/2'."""
    pass


def run_match(
    engine_a: ChessEngine,
    engine_b: ChessEngine,
    num_games: int = 100,
    time_ms: int = 200,
    seed: int = 42,
) -> dict[str, float]:
    """Run an alternating-color match between two engines and return match statistics."""
    pass


def export_results_markdown(
    results: list[dict[str, object]],
    readme_path: str = "README.md",
) -> None:
    """Format Elo evaluation results as a Markdown table and update README.md."""
    pass
