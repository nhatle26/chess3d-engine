"""Task 2.2: Negamax + Alpha-Beta + Iterative Deepening + Quiescence + Transposition Table."""

import time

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

MATE = 100_000
MATE_BOUND = MATE - 1_000  # |score| > MATE_BOUND nghĩa là chiếu hết
INF = 1_000_000
EXACT, LOWER, UPPER = 0, 1, 2

# Piece-Square Tables, viết theo góc nhìn Trắng: dòng đầu là hàng 8.
PST = {
    chess.PAWN: [
         0,  0,  0,  0,  0,  0,  0,  0,
        50, 50, 50, 50, 50, 50, 50, 50,
        10, 10, 20, 30, 30, 20, 10, 10,
         5,  5, 10, 25, 25, 10,  5,  5,
         0,  0,  0, 20, 20,  0,  0,  0,
         5, -5,-10,  0,  0,-10, -5,  5,
         5, 10, 10,-20,-20, 10, 10,  5,
         0,  0,  0,  0,  0,  0,  0,  0],
    chess.KNIGHT: [
        -50,-40,-30,-30,-30,-30,-40,-50,
        -40,-20,  0,  0,  0,  0,-20,-40,
        -30,  0, 10, 15, 15, 10,  0,-30,
        -30,  5, 15, 20, 20, 15,  5,-30,
        -30,  0, 15, 20, 20, 15,  0,-30,
        -30,  5, 10, 15, 15, 10,  5,-30,
        -40,-20,  0,  5,  5,  0,-20,-40,
        -50,-40,-30,-30,-30,-30,-40,-50],
    chess.BISHOP: [
        -20,-10,-10,-10,-10,-10,-10,-20,
        -10,  0,  0,  0,  0,  0,  0,-10,
        -10,  0,  5, 10, 10,  5,  0,-10,
        -10,  5,  5, 10, 10,  5,  5,-10,
        -10,  0, 10, 10, 10, 10,  0,-10,
        -10, 10, 10, 10, 10, 10, 10,-10,
        -10,  5,  0,  0,  0,  0,  5,-10,
        -20,-10,-10,-10,-10,-10,-10,-20],
    chess.ROOK: [
         0,  0,  0,  0,  0,  0,  0,  0,
         5, 10, 10, 10, 10, 10, 10,  5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
         0,  0,  0,  5,  5,  0,  0,  0],
    chess.QUEEN: [
        -20,-10,-10, -5, -5,-10,-10,-20,
        -10,  0,  0,  0,  0,  0,  0,-10,
        -10,  0,  5,  5,  5,  5,  0,-10,
         -5,  0,  5,  5,  5,  5,  0, -5,
          0,  0,  5,  5,  5,  5,  0, -5,
        -10,  5,  5,  5,  5,  5,  0,-10,
        -10,  0,  5,  0,  0,  0,  0,-10,
        -20,-10,-10, -5, -5,-10,-10,-20],
}
KING_MID = [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20]
KING_END = [
    -50,-40,-30,-20,-20,-30,-40,-50,
    -30,-20,-10,  0,  0,-10,-20,-30,
    -30,-10, 20, 30, 30, 20,-10,-30,
    -30,-10, 30, 40, 40, 30,-10,-30,
    -30,-10, 30, 40, 40, 30,-10,-30,
    -30,-10, 20, 30, 30, 20,-10,-30,
    -30,-30,  0,  0,  0,  0,-30,-30,
    -50,-30,-30,-30,-30,-30,-30,-50]

PHASE_WEIGHT = {chess.KNIGHT: 1, chess.BISHOP: 1, chess.ROOK: 2, chess.QUEEN: 4}


def evaluate(board: chess.Board) -> int:
    """Điểm theo góc nhìn Trắng: vật chất + vị trí + cặp tượng + tốt thông."""
    score = 0
    phase = 0  # 24 = khai cuộc, 0 = tàn cuộc
    kings = []

    for square, piece in board.piece_map().items():
        sign = 1 if piece.color == chess.WHITE else -1
        index = square ^ 56 if piece.color == chess.WHITE else square
        if piece.piece_type == chess.KING:
            kings.append((sign, index))
            continue
        score += sign * (PIECE_VALUES[piece.piece_type] + PST[piece.piece_type][index])
        phase += PHASE_WEIGHT.get(piece.piece_type, 0)

    phase = min(phase, 24)
    for sign, index in kings:
        score += sign * (KING_MID[index] * phase + KING_END[index] * (24 - phase)) // 24

    for color, sign in ((chess.WHITE, 1), (chess.BLACK, -1)):
        if chess.popcount(board.bishops & board.occupied_co[color]) >= 2:
            score += sign * 30

        enemy_pawns = board.pawns & board.occupied_co[not color]
        for square in board.pieces(chess.PAWN, color):
            file = chess.square_file(square)
            rank = chess.square_rank(square)
            files = chess.BB_FILES[file]
            if file > 0:
                files |= chess.BB_FILES[file - 1]
            if file < 7:
                files |= chess.BB_FILES[file + 1]
            ahead = range(rank + 1, 8) if color == chess.WHITE else range(rank)
            front = 0
            for r in ahead:
                front |= chess.BB_RANKS[r]
            if not enemy_pawns & files & front:  # tốt thông
                advance = rank if color == chess.WHITE else 7 - rank
                score += sign * advance * advance * 3

    return score


def _capture_score(board: chess.Board, move: chess.Move) -> int:
    """MVV-LVA."""
    victim = board.piece_type_at(move.to_square) or chess.PAWN  # en passant
    attacker = board.piece_type_at(move.from_square)
    return 10 * PIECE_VALUES[victim] - PIECE_VALUES[attacker]


def order_moves(board: chess.Board, tt_move=None, killers=(), history=None) -> list[chess.Move]:
    def move_score(move: chess.Move) -> int:
        if move == tt_move:
            return 10_000_000
        if board.is_capture(move):
            return 1_000_000 + _capture_score(board, move)
        if move.promotion:
            return 900_000 + PIECE_VALUES[move.promotion]
        if move in killers:
            return 800_000
        return history.get((board.turn, move.from_square, move.to_square), 0) if history else 0

    return sorted(board.legal_moves, key=move_score, reverse=True)


class SearchTimeout(Exception):
    pass


class MinimaxEngine:
    """Negamax Alpha-Beta. Điểm luôn tính theo góc nhìn bên đang đến lượt."""

    def __init__(self, max_depth: int = 64) -> None:
        self.max_depth = max_depth
        self.tt = {}
        self.killers = {}
        self.history = {}
        self.deadline = 0.0
        self.nodes = 0

    def get_move(self, fen: str, time_ms: int) -> str:
        if time_ms <= 0:
            raise ValueError("time_ms must be a positive integer.")

        board = parse_board_for_search(fen)
        return ensure_legal_uci(board, self._search_best_move(board, time_ms))

    def _search_best_move(self, board: chess.Board, time_ms: int) -> str:
        # Chừa 10% thời gian làm biên an toàn
        self.deadline = time.perf_counter() + time_ms * 0.9 / 1000
        self.killers, self.history, self.nodes = {}, {}, 0
        if len(self.tt) > 500_000:
            self.tt.clear()

        moves = order_moves(board)
        if not moves:
            raise ValueError("No legal moves in this position.")
        best_move = moves[0]
        if len(moves) == 1:
            return best_move.uci()

        root_len = len(board.move_stack)
        try:
            for depth in range(1, self.max_depth + 1):
                alpha = -INF
                # Nước tốt nhất của độ sâu trước được xét đầu tiên
                moves.sort(key=lambda m: m != best_move)
                for move in moves:
                    board.push(move)
                    score = -self._negamax(board, depth - 1, -INF, -alpha, 1)
                    board.pop()
                    if score > alpha:
                        alpha = score
                        best_move = move  # an toàn kể cả khi hết giờ giữa chừng
                if abs(alpha) > MATE_BOUND:
                    break
        except SearchTimeout:
            while len(board.move_stack) > root_len:
                board.pop()

        return best_move.uci()

    def _check_time(self) -> None:
        self.nodes += 1
        if self.nodes & 255 == 0 and time.perf_counter() > self.deadline:
            raise SearchTimeout

    def _negamax(self, board, depth, alpha, beta, ply) -> int:
        self._check_time()

        if board.halfmove_clock >= 100 and not board.is_checkmate():
            return 0
        if board.is_insufficient_material() or board.is_repetition(2):
            return 0

        in_check = board.is_check()
        if in_check and ply < 32:
            depth += 1  # check extension: không dừng tìm khi đang bị chiếu
        if depth <= 0:
            return self._quiescence(board, alpha, beta, ply)

        key = board._transposition_key()
        entry = self.tt.get(key)
        tt_move = None
        if entry:
            e_depth, e_score, e_flag, tt_move = entry
            if e_score > MATE_BOUND:
                e_score -= ply
            elif e_score < -MATE_BOUND:
                e_score += ply
            if e_depth >= depth and (
                e_flag == EXACT
                or (e_flag == LOWER and e_score >= beta)
                or (e_flag == UPPER and e_score <= alpha)
            ):
                return e_score

        killers = self.killers.setdefault(ply, [])
        moves = order_moves(board, tt_move, killers, self.history)
        if not moves:
            return -MATE + ply if in_check else 0

        original_alpha = alpha
        best_score, best_move = -INF, moves[0]
        for move in moves:
            quiet = not board.is_capture(move) and not move.promotion
            board.push(move)
            score = -self._negamax(board, depth - 1, -beta, -alpha, ply + 1)
            board.pop()

            if score > best_score:
                best_score, best_move = score, move
            alpha = max(alpha, score)
            if alpha >= beta:
                if quiet:
                    if move not in killers:
                        killers.insert(0, move)
                        del killers[2:]
                    h = (board.turn, move.from_square, move.to_square)
                    self.history[h] = self.history.get(h, 0) + depth * depth
                break

        flag = EXACT
        if best_score <= original_alpha:
            flag = UPPER
        elif best_score >= beta:
            flag = LOWER
        stored = best_score
        if stored > MATE_BOUND:
            stored += ply
        elif stored < -MATE_BOUND:
            stored -= ply
        self.tt[key] = (depth, stored, flag, best_move)
        return best_score

    def _quiescence(self, board, alpha, beta, ply) -> int:
        """Tìm tiếp các nước ăn quân/phong cấp cho tới khi thế cờ 'yên tĩnh'."""
        self._check_time()

        in_check = board.is_check()
        if in_check:
            moves = order_moves(board)  # bị chiếu: phải xét mọi nước thoát
            if not moves:
                return -MATE + ply
        else:
            stand_pat = evaluate(board) if board.turn == chess.WHITE else -evaluate(board)
            if stand_pat >= beta:
                return stand_pat
            alpha = max(alpha, stand_pat)
            moves = [
                m for m in board.legal_moves
                if board.is_capture(m) or m.promotion == chess.QUEEN
            ]
            moves.sort(
                key=lambda m: _capture_score(board, m) if board.is_capture(m) else 8000,
                reverse=True,
            )

        for move in moves:
            if ply >= 40:
                break
            board.push(move)
            score = -self._quiescence(board, -beta, -alpha, ply + 1)
            board.pop()
            if score >= beta:
                return score
            alpha = max(alpha, score)

        return alpha