"""Skeleton for Task 5.2 (NGƯỜI DÙNG TỰ VIẾT): Training loop & loss chart.

Hướng dẫn ngắn (theo docs/CONVENTIONS.md mục 5):
1. `set_seed(seed)`: Cố định random seed (`random`, `numpy`, `torch`) để tái lập kết quả.
2. `train_model(...)`: Chia train/val, chạy vòng train với `MSELoss` + `Adam`,
   lưu checkpoint `.pt` (không commit lên git) kèm file cấu hình `config.json` cạnh model,
   và vẽ/lưu biểu đồ train/val loss.
"""


def set_seed(seed: int = 42) -> None:
    """Fix random seeds across Python, NumPy, and PyTorch for reproducibility."""
    pass


def train_model(
    dataset_path: str,
    output_dir: str,
    epochs: int = 20,
    batch_size: int = 64,
    lr: float = 1e-3,
    seed: int = 42,
) -> dict[str, list[float]]:
    """Train ChessNet on the prepared dataset, save checkpoint/config, and return loss history."""
    pass
