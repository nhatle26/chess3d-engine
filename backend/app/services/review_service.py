from pathlib import Path

import chess
import chess.engine

from app.models.chess_models import MoveModel
from app.schemas.game import GameReviewResponse, MoveClassification, MoveReviewItem

MATE_EVAL_CP = 10000


def score_to_white_cp_and_mate(score: chess.engine.PovScore) -> tuple[int, int | None]:
    """Convert a python-chess PovScore into White-perspective centipawns and optional mate-in."""
    white_score = score.white()
    if white_score.is_mate():
        mate_in = white_score.mate()
        if mate_in is None:
            return 0, None
        sign = 1 if mate_in > 0 else -1
        eval_cp = sign * (MATE_EVAL_CP - min(999, abs(mate_in) * 10))
        return eval_cp, mate_in

    cp = white_score.score(mate_score=MATE_EVAL_CP)
    if cp is None:
        return 0, None
    return max(-MATE_EVAL_CP, min(MATE_EVAL_CP, cp)), None


def classify_cp_loss(cp_loss: int, is_best: bool) -> MoveClassification:
    """Classify a move quality based on centipawn loss."""
    if is_best:
        return "best"
    if cp_loss <= 30:
        return "good"
    if cp_loss <= 90:
        return "inaccuracy"
    if cp_loss <= 200:
        return "mistake"
    return "blunder"


def analyze_game_with_engine(
    game_id: str,
    initial_fen: str,
    moves: list[MoveModel],
    engine: chess.engine.SimpleEngine,
    *,
    time_per_move_s: float = 0.06,
) -> GameReviewResponse:
    """Evaluate every ply in a game using an open Stockfish SimpleEngine instance."""
    summary: dict[str, int] = {
        "best": 0,
        "good": 0,
        "inaccuracy": 0,
        "mistake": 0,
        "blunder": 0,
    }
    if not moves:
        return GameReviewResponse(game_id=game_id, summary=summary, moves=[])

    board = chess.Board(initial_fen)
    limit = chess.engine.Limit(time=time_per_move_s)
    info_curr = engine.analyse(board, limit)
    review_items: list[MoveReviewItem] = []

    for move_model in moves:
        eval_before, _ = score_to_white_cp_and_mate(info_curr["score"])
        pv = info_curr.get("pv") or []
        best_move_obj = pv[0] if pv else None
        best_uci: str | None = None
        best_san: str | None = None
        if isinstance(best_move_obj, chess.Move) and best_move_obj in board.legal_moves:
            best_uci = best_move_obj.uci()
            best_san = board.san(best_move_obj)

        mover_is_white = board.turn == chess.WHITE
        board.push(chess.Move.from_uci(move_model.uci))
        info_next = engine.analyse(board, limit)
        eval_after, mate_in = score_to_white_cp_and_mate(info_next["score"])

        is_best = best_uci == move_model.uci
        raw_loss = (eval_before - eval_after) if mover_is_white else (eval_after - eval_before)
        cp_loss = 0 if is_best else max(0, raw_loss)
        classification = classify_cp_loss(cp_loss, is_best)
        summary[classification] += 1

        review_items.append(
            MoveReviewItem(
                ply=move_model.ply,
                uci=move_model.uci,
                san=move_model.san,
                eval_cp=eval_after,
                mate_in=mate_in,
                cp_loss=cp_loss,
                classification=classification,
                best_move=best_uci,
                best_san=best_san,
            )
        )
        info_curr = info_next

    return GameReviewResponse(game_id=game_id, summary=summary, moves=review_items)


def review_game_stockfish(
    game_id: str,
    initial_fen: str,
    moves: list[MoveModel],
    stockfish_path: str,
    *,
    time_per_move_s: float = 0.06,
) -> GameReviewResponse:
    """Open Stockfish, analyze the full game, and close the engine cleanly."""
    path = Path(stockfish_path)
    if not path.is_file():
        raise FileNotFoundError(f"Stockfish binary not found at '{stockfish_path}'.")

    engine = chess.engine.SimpleEngine.popen_uci(str(path))
    try:
        return analyze_game_with_engine(
            game_id,
            initial_fen,
            moves,
            engine,
            time_per_move_s=time_per_move_s,
        )
    finally:
        engine.quit()
