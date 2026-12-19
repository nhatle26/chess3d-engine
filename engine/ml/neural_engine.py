"""Task 5.3: NeuralEngine implementing ChessEngine using trained ChessNet."""

import json
import time
from pathlib import Path

import chess
import numpy as np
import torch

from engine.base import ensure_legal_uci, parse_board_for_search
from engine.ml.dataset import board_to_tensor
from engine.ml.model import ChessNet


class NeuralEngine:
    """Chess engine powered by a trained PyTorch ChessNet value network."""

    def __init__(
        self,
        checkpoint_path: str,
        config_path: str | None = None,
        search_depth: int = 1,
        device: str = "cpu",
    ) -> None:
        """Load trained ChessNet checkpoint and configuration."""
        ckpt = Path(checkpoint_path)
        if not ckpt.is_file():
            raise FileNotFoundError(f"Model checkpoint not found: {ckpt}")

        cfg_file = Path(config_path) if config_path else ckpt.parent / "config.json"
        in_channels = 12
        hidden_channels = 64
        if cfg_file.is_file():
            raw_cfg = json.loads(cfg_file.read_text(encoding="utf-8"))
            in_channels = int(raw_cfg.get("in_channels", 12))
            hidden_channels = int(raw_cfg.get("hidden_channels", 64))

        self.device = torch.device(device)
        self.search_depth = max(1, search_depth)
        self.model = ChessNet(in_channels=in_channels, hidden_channels=hidden_channels).to(
            self.device
        )
        state_dict = torch.load(ckpt, map_location=self.device, weights_only=True)
        self.model.load_state_dict(state_dict)
        self.model.eval()

    def _terminal_value_white(self, board: chess.Board) -> float | None:
        """Return exact White-perspective outcome if board is over, else None."""
        if not board.is_game_over(claim_draw=True):
            return None
        outcome = board.outcome(claim_draw=True)
        if outcome is None or outcome.winner is None:
            return 0.0
        return 1.0 if outcome.winner == chess.WHITE else -1.0

    def evaluate_board(self, board: chess.Board) -> float:
        """Evaluate a board from White's perspective in [-1.0, 1.0]."""
        terminal = self._terminal_value_white(board)
        if terminal is not None:
            return terminal

        tensor = torch.from_numpy(board_to_tensor(board)).unsqueeze(0).to(self.device)
        with torch.no_grad():
            value = self.model(tensor).item()
        return float(value)

    def _evaluate_batch_white(self, boards: list[chess.Board]) -> list[float]:
        """Evaluate a list of boards from White's perspective using batched inference."""
        results: list[float] = [0.0] * len(boards)
        pending_indices: list[int] = []
        pending_tensors: list[np.ndarray] = []

        for idx, board in enumerate(boards):
            terminal = self._terminal_value_white(board)
            if terminal is not None:
                results[idx] = terminal
            else:
                pending_indices.append(idx)
                pending_tensors.append(board_to_tensor(board))

        if pending_tensors:
            batch = torch.from_numpy(np.stack(pending_tensors, axis=0)).to(self.device)
            with torch.no_grad():
                preds = self.model(batch).squeeze(-1).tolist()
            if isinstance(preds, float):
                preds = [preds]
            for idx, score in zip(pending_indices, preds, strict=True):
                results[idx] = float(score)

        return results

    def _negamax(
        self,
        board: chess.Board,
        depth: int,
        alpha: float,
        beta: float,
        deadline: float,
    ) -> float:
        """Depth-limited alpha-beta search returning score from side-to-move perspective."""
        terminal = self._terminal_value_white(board)
        if terminal is not None:
            return terminal if board.turn == chess.WHITE else -terminal

        if depth <= 0 or time.monotonic() >= deadline:
            val_white = self.evaluate_board(board)
            return val_white if board.turn == chess.WHITE else -val_white

        best = -2.0
        for move in board.legal_moves:
            board.push(move)
            score = -self._negamax(board, depth - 1, -beta, -alpha, deadline)
            board.pop()
            if score > best:
                best = score
            if best > alpha:
                alpha = best
            if alpha >= beta or time.monotonic() >= deadline:
                break
        return best

    def get_move(self, fen: str, time_ms: int = 1000) -> str:
        """Select the best legal UCI move for the given FEN within time_ms."""
        board = parse_board_for_search(fen)
        legal_moves = list(board.legal_moves)
        if len(legal_moves) == 1:
            return legal_moves[0].uci()

        if self.search_depth == 1:
            candidate_boards: list[chess.Board] = []
            for move in legal_moves:
                child = board.copy(stack=False)
                child.push(move)
                candidate_boards.append(child)

            white_scores = self._evaluate_batch_white(candidate_boards)
            best_idx = 0
            best_score = -2.0
            for idx, white_val in enumerate(white_scores):
                perspective_val = white_val if board.turn == chess.WHITE else -white_val
                if perspective_val > best_score:
                    best_score = perspective_val
                    best_idx = idx
            return ensure_legal_uci(board, legal_moves[best_idx].uci())

        deadline = time.monotonic() + max(time_ms, 20) / 1000.0
        best_move = legal_moves[0]
        best_score = -2.0
        alpha = -2.0
        beta = 2.0

        for move in legal_moves:
            board.push(move)
            score = -self._negamax(board, self.search_depth - 1, -beta, -alpha, deadline)
            board.pop()
            if score > best_score:
                best_score = score
                best_move = move
            if score > alpha:
                alpha = score
            if time.monotonic() >= deadline:
                break

        return ensure_legal_uci(board, best_move.uci())
