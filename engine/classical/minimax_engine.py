"""Skeleton for Task 2.2 (NGƯỜI DÙNG TỰ VIẾT): Minimax + Alpha-Beta + Move Ordering.

Hướng dẫn ngắn cho bạn:
1. `evaluate(board)`: Chấm điểm thế cờ theo góc nhìn quân Trắng (dương = Trắng ưu, âm = Đen ưu).
   Gợi ý bắt đầu đơn giản: tổng giá trị quân (P=100, N=320, B=330, R=500, Q=900)
   + bảng vị trí (Piece-Square Tables).
2. `order_moves(board)`: Sắp xếp nước đi để Alpha-Beta cắt tỉa nhanh hơn
   (ưu tiên: phong cấp, ăn quân MVV-LVA, chiếu, rồi mới tới nước thường).
3. `alphabeta(board, depth, alpha, beta, maximizing)`: Tìm kiếm đệ quy có cắt tỉa Alpha-Beta,
   nhớ xử lý thế cờ kết thúc (chiếu hết ưu tiên chiếu hết sớm, hòa = 0).
4. `MinimaxEngine.get_move(fen, time_ms)`: Tạo bản sao board từ FEN, gọi tìm kiếm
   (có thể dùng iterative deepening kiểm tra thời gian `time_ms`), trả về UCI hợp lệ.
"""

import chess

from engine.base import ensure_legal_uci, parse_board_for_search

PIECE_VALUES = {
    chess.PAWN: 100,
    chess.KNIGHT: 320,
    chess.BISHOP: 330,
    chess.ROOK: 500,
    chess.QUEEN: 900,
    chess.KING: 0,  
}

def evaluate(board: chess.Board) -> int:

    score = 0
    for square in chess.SQUARES:
        piece = board.piece_at(square)
        if piece:
            value = PIECE_VALUES.get(piece.piece_type, 0)
            if piece.color == chess.WHITE:
                score += value
            else:
                score -= value


    return score


def order_moves(board: chess.Board) -> list[chess.Move]:
    def move_score(move: chess.Move) -> int:
        score = 0 
        if move.promotion is not None:
            score += 10000  # Prioritize promotions
        if board.is_capture(move):
            attacker = board.piece_at(move.from_square)
            attacker_val = PIECE_VALUES[attacker.piece_type] if attacker else 0
            if board.is_en_passant(move):
                victim_val = 100  # Prioritize en passant captures
            else:
                captured_piece = board.piece_at(move.to_square)
                victim_val = PIECE_VALUES[captured_piece.piece_type] if captured_piece else 0
            score += 10_000 + 10 * victim_val - attacker_val  # MVV-LVA heuristic
        if board.gives_check(move):
            score += 500  # Prioritize checks
        return score
    return sorted(board.legal_moves, key=move_score, reverse=True)


class MinimaxEngine:
    """Classical chess engine using Minimax with Alpha-Beta pruning and move ordering."""

    def __init__(self, max_depth: int = 3) -> None:
        self.max_depth = max_depth

    def _alphabeta(
        self,
        board: chess.Board,
        depth: int,
        alpha: int,
        beta: int,
        maximizing: bool,
    ) -> int:
        if board.is_checkmate():
            return -100_000 - depth if maximizing else 100_000 + depth

        if board.is_game_over(claim_draw=True): 
            return 0
        
        if depth == 0: 
            return evaluate(board)

        for move in order_moves(board):
            board.push(move)
            score = self._alphabeta(board, depth - 1, alpha, beta, not maximizing)
            board.pop()

            if maximizing:
                alpha = max(alpha, score)
                if beta <= alpha:
                    break  # Beta cut-off
            else:
                beta = min(beta, score)
                if beta <= alpha:
                    break  # Alpha cut-off

        return alpha if maximizing else beta

    def get_move(self, fen: str, time_ms: int) -> str:
        if time_ms <= 0:
            raise ValueError("time_ms must be a positive integer.")

        board = parse_board_for_search(fen)
        best_uci = self._search_best_move(board, time_ms)

        return ensure_legal_uci(board, best_uci)

    def _search_best_move(self, board: chess.Board, time_ms: int) -> str:
        is_white = board.turn == chess.WHITE
        moves = order_moves(board)
        best_move = moves[0]
        best_score = -1_000_000 if is_white else 1_000_000

        for move in moves:
            board.push(move)
            score = self._alphabeta(board, self.max_depth - 1, -1_000_000, 1_000_000, not is_white)
            board.pop()

            if is_white and score > best_score:
                best_score = score
                best_move = move
            elif not is_white and score < best_score:
                best_score = score
                best_move = move
        return best_move.uci()
