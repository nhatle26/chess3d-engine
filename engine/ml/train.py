"""Task 5.2: Training loop, checkpointing, config export, and loss chart."""

import json
import random
from pathlib import Path

import numpy as np
import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

from engine.ml.model import ChessNet


def set_seed(seed: int = 42) -> None:
    """Fix random seeds across Python, NumPy, and PyTorch for reproducibility."""
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def _save_loss_chart(history: dict[str, list[float]], output_path: Path) -> None:
    """Save train/val loss curve to PNG when matplotlib is installed."""
    try:
        import matplotlib.pyplot as plt
    except ImportError:
        return

    epochs = list(range(1, len(history["train_loss"]) + 1))
    fig, ax = plt.subplots(figsize=(7, 4))
    ax.plot(epochs, history["train_loss"], label="Train Loss", marker="o", markersize=3)
    if history["val_loss"]:
        ax.plot(epochs, history["val_loss"], label="Val Loss", marker="s", markersize=3)
    ax.set_xlabel("Epoch")
    ax.set_ylabel("MSE Loss")
    ax.set_title("ChessNet Training & Validation Loss")
    ax.legend()
    ax.grid(True, alpha=0.3)
    fig.tight_layout()
    fig.savefig(output_path, dpi=150)
    plt.close(fig)


def train_model(
    dataset_path: str,
    output_dir: str,
    epochs: int = 20,
    batch_size: int = 64,
    lr: float = 1e-3,
    seed: int = 42,
    val_ratio: float = 0.2,
    hidden_channels: int = 64,
) -> dict[str, list[float]]:
    """Train ChessNet on a .npz dataset, save model.pt + config.json + loss chart."""
    set_seed(seed)
    out_path = Path(output_dir)
    out_path.mkdir(parents=True, exist_ok=True)

    with np.load(dataset_path) as data:
        x_np = data["X"].astype(np.float32)
        y_np = data["y"].astype(np.float32).reshape(-1, 1)

    total_samples = len(x_np)
    if total_samples < 2:
        raise ValueError("Dataset must contain at least 2 samples for train/val split.")

    rng = np.random.default_rng(seed)
    indices = rng.permutation(total_samples)
    val_count = max(1, min(total_samples - 1, int(round(total_samples * val_ratio))))
    val_idx = indices[:val_count]
    train_idx = indices[val_count:]

    train_ds = TensorDataset(torch.from_numpy(x_np[train_idx]), torch.from_numpy(y_np[train_idx]))
    val_ds = TensorDataset(torch.from_numpy(x_np[val_idx]), torch.from_numpy(y_np[val_idx]))

    train_loader = DataLoader(train_ds, batch_size=min(batch_size, len(train_ds)), shuffle=True)
    val_loader = DataLoader(val_ds, batch_size=min(batch_size, len(val_ds)), shuffle=False)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    in_channels = int(x_np.shape[1])
    model = ChessNet(in_channels=in_channels, hidden_channels=hidden_channels).to(device)
    criterion = nn.MSELoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=lr)

    history: dict[str, list[float]] = {"train_loss": [], "val_loss": []}
    best_val_loss = float("inf")
    checkpoint_path = out_path / "model.pt"

    for _epoch in range(epochs):
        model.train()
        train_loss_sum = 0.0
        for batch_x, batch_y in train_loader:
            batch_x, batch_y = batch_x.to(device), batch_y.to(device)
            optimizer.zero_grad()
            preds = model(batch_x)
            loss = criterion(preds, batch_y)
            loss.backward()
            optimizer.step()
            train_loss_sum += float(loss.item()) * len(batch_x)

        avg_train_loss = train_loss_sum / len(train_ds)

        model.eval()
        val_loss_sum = 0.0
        with torch.no_grad():
            for batch_x, batch_y in val_loader:
                batch_x, batch_y = batch_x.to(device), batch_y.to(device)
                preds = model(batch_x)
                loss = criterion(preds, batch_y)
                val_loss_sum += float(loss.item()) * len(batch_x)

        avg_val_loss = val_loss_sum / len(val_ds)
        history["train_loss"].append(avg_train_loss)
        history["val_loss"].append(avg_val_loss)

        if avg_val_loss <= best_val_loss:
            best_val_loss = avg_val_loss
            torch.save(model.state_dict(), checkpoint_path)

    config = {
        "in_channels": in_channels,
        "hidden_channels": hidden_channels,
        "epochs": epochs,
        "batch_size": batch_size,
        "lr": lr,
        "seed": seed,
        "val_ratio": val_ratio,
        "best_val_loss": best_val_loss,
        "num_train_samples": len(train_ds),
        "num_val_samples": len(val_ds),
    }
    (out_path / "config.json").write_text(json.dumps(config, indent=2), encoding="utf-8")
    (out_path / "loss_history.json").write_text(json.dumps(history, indent=2), encoding="utf-8")
    _save_loss_chart(history, out_path / "loss_curve.png")

    return history
