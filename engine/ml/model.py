"""Task 5.2: PyTorch Convolutional Value Network for chess position evaluation."""

import torch
from torch import nn


class ChessNet(nn.Module):
    """Value network predicting position evaluation in [-1, 1] from board tensors."""

    def __init__(self, in_channels: int = 12, hidden_channels: int = 64) -> None:
        """Initialize convolutional backbone and scalar value head."""
        super().__init__()
        self.in_channels = in_channels
        self.hidden_channels = hidden_channels
        self.backbone = nn.Sequential(
            nn.Conv2d(in_channels, hidden_channels, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(hidden_channels),
            nn.ReLU(inplace=True),
            nn.Conv2d(hidden_channels, hidden_channels, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(hidden_channels),
            nn.ReLU(inplace=True),
            nn.Conv2d(hidden_channels, hidden_channels, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(hidden_channels),
            nn.ReLU(inplace=True),
        )
        self.head = nn.Sequential(
            nn.Flatten(),
            nn.Linear(hidden_channels * 8 * 8, 128),
            nn.ReLU(inplace=True),
            nn.Linear(128, 1),
            nn.Tanh(),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """Forward pass returning scalar position evaluation in [-1, 1] per sample."""
        features = self.backbone(x)
        return self.head(features)
