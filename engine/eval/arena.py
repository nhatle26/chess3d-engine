"""Task 5.4: Engine Arena & Elo Evaluation."""

import math
import random
import re
from pathlib import Path

import chess

from engine.base import ChessEngine


def expected_score(rating_a: float, rating_b: float) -> float:
    """Compute expected score of player A against player B using the standard Elo formula."""
    return 1.0 / (1.0 + 10.0 ** ((rating_b - rating_a) / 400.0))


def calculate_elo_delta(score: float, expected: float, k_factor: float = 32.0) -> float:
    """Compute Elo rating change given actual score (1.0, 0.5, 0.0) and expected score."""
    return k_factor * (score - expected)


def estimate_elo_difference(wins: int, draws: int, losses: int) -> tuple[float, float]:
    """Estimate Elo difference and approximate 95% confidence margin from match record."""
    total = wins + draws + losses
    if total == 0:
        return 0.0, 0.0

    score = (wins + 0.5 * draws) / total
    clamped = min(0.99, max(0.01, score))
    elo_diff = -400.0 * math.log10((1.0 / clamped) - 1.0)

    # Approximate standard error of score -> Elo margin (95% CI)
    se_score = math.sqrt((clamped * (1.0 - clamped)) / total)
    elo_margin = 1.96 * (400.0 / (math.log(10.0) * clamped * (1.0 - clamped))) * se_score
    return round(elo_diff, 1), round(elo_margin, 1)


def generate_random_opening(rng: random.Random, plies: int = 4) -> list[str]:
    """Generate a short random legal opening sequence without ending the game."""
    board = chess.Board()
    opening: list[str] = []
    for _ in range(plies):
        if board.is_game_over(claim_draw=True):
            break
        legal = list(board.legal_moves)
        if not legal:
            break
        candidates = []
        for move in legal:
            board.push(move)
            if not board.is_game_over(claim_draw=True):
                candidates.append(move)
            board.pop()
        chosen = rng.choice(candidates if candidates else legal)
        opening.append(chosen.uci())
        board.push(chosen)
    return opening


def play_game(
    white: ChessEngine,
    black: ChessEngine,
    time_ms: int = 200,
    opening_moves: list[str] | None = None,
    max_plies: int = 300,
) -> str:
    """Play a single game between white and black engines and return '1-0', '0-1', or '1/2-1/2'."""
    board = chess.Board()
    if opening_moves:
        for uci in opening_moves:
            move = chess.Move.from_uci(uci)
            if move not in board.legal_moves:
                raise ValueError(f"Illegal opening move '{uci}' in sequence.")
            board.push(move)

    while not board.is_game_over(claim_draw=True) and board.ply() < max_plies:
        active_engine = white if board.turn == chess.WHITE else black
        uci_move = active_engine.get_move(board.fen(), time_ms)
        move = chess.Move.from_uci(uci_move)
        if move not in board.legal_moves:
            # Illegal move forfeits the game for the offending side
            return "0-1" if board.turn == chess.WHITE else "1-0"
        board.push(move)

    if board.is_game_over(claim_draw=True):
        outcome = board.outcome(claim_draw=True)
        if outcome is not None and outcome.winner is not None:
            return "1-0" if outcome.winner == chess.WHITE else "0-1"
    return "1/2-1/2"


def run_match(
    engine_a: ChessEngine,
    engine_b: ChessEngine,
    num_games: int = 100,
    time_ms: int = 200,
    seed: int = 42,
    opening_plies: int = 4,
) -> dict[str, float]:
    """Run an alternating-color match between two engines and return match statistics."""
    rng = random.Random(seed)
    a_wins = 0
    b_wins = 0
    draws = 0

    for game_idx in range(num_games):
        opening = generate_random_opening(rng, plies=opening_plies) if opening_plies > 0 else None
        a_is_white = game_idx % 2 == 0
        if a_is_white:
            result = play_game(engine_a, engine_b, time_ms=time_ms, opening_moves=opening)
            if result == "1-0":
                a_wins += 1
            elif result == "0-1":
                b_wins += 1
            else:
                draws += 1
        else:
            result = play_game(engine_b, engine_a, time_ms=time_ms, opening_moves=opening)
            if result == "1-0":
                b_wins += 1
            elif result == "0-1":
                a_wins += 1
            else:
                draws += 1

    total = a_wins + draws + b_wins
    a_score = (a_wins + 0.5 * draws) / total if total > 0 else 0.0
    elo_diff, elo_margin = estimate_elo_difference(a_wins, draws, b_wins)

    return {
        "games": float(total),
        "a_wins": float(a_wins),
        "draws": float(draws),
        "b_wins": float(b_wins),
        "a_score": round(a_score, 4),
        "elo_diff": elo_diff,
        "elo_margin": elo_margin,
    }


def export_results_markdown(
    results: list[dict[str, object]],
    readme_path: str = "README.md",
    results_dir: str = "engine/eval/results",
) -> None:
    """Format Elo evaluation results as a Markdown table and update README.md."""
    header = "| Engine | Mô tả | Elo ước lượng (±) | Số ván | Ghi chú |"
    sep = "| --- | --- | --- | --- | --- |"
    rows = [header, sep]
    for item in results:
        engine_name = str(item.get("engine", ""))
        description = str(item.get("description", ""))
        elo = str(item.get("elo", "TBD"))
        games = str(item.get("games", "TBD"))
        notes = str(item.get("notes", ""))
        rows.append(f"| {engine_name} | {description} | {elo} | {games} | {notes} |")

    table_md = "\n".join(rows)

    out_dir = Path(results_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "elo_summary.md").write_text(f"# Kết quả Elo\n\n{table_md}\n", encoding="utf-8")

    readme_file = Path(readme_path)
    if readme_file.is_file():
        content = readme_file.read_text(encoding="utf-8")
        pattern = re.compile(
            r"(\| Engine \| Mô tả \| Elo ước lượng \(±\) \| Số ván \| Ghi chú \|\r?\n"
            r"\| --- \| --- \| --- \| --- \| --- \|\r?\n"
            r"(?:\|.*\|\r?\n?)*)",
            re.MULTILINE,
        )
        if pattern.search(content):
            updated = pattern.sub(f"{table_md}\n", content, count=1)
            readme_file.write_text(updated, encoding="utf-8")
