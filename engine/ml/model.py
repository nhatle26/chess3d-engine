"""Skeleton for Task 5.2 (NGƯỜI DÙNG TỰ VIẾT): PyTorch Neural Network Model.

Hướng dẫn ngắn:
1. Kế thừa `torch.nn.Module`: nhận input tensor `(batch, C, 8, 8)`.
2. Gợi ý kiến trúc gọn nhẹ để học: vài lớp `Conv2d` + `BatchNorm2d` + `ReLU`
   rồi `Flatten` -> `Linear` -> `Tanh()` trả về giá trị đánh giá thế cờ trong `[-1, 1]`.
"""


class ChessNet:
    """Value network predicting position evaluation in [-1, 1] from board tensors."""

    def __init__(self, in_channels: int = 12) -> None:
        """Initialize network layers for input shape (batch, in_channels, 8, 8)."""
        pass

    def forward(self, x: object) -> object:
        """Forward pass returning scalar position evaluation per sample."""
        pass
