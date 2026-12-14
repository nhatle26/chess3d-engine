from unittest.mock import MagicMock

import chess
import chess.engine
from fastapi.testclient import TestClient

from app.models.chess_models import MoveModel
from app.services.review_service import analyze_game_with_engine


def test_undo_pvp_reverts_one_ply(client: TestClient) -> None:
    created = client.post("/api/games", json={"mode": "pvp"}).json()
    game_id = created["game_id"]

    client.post(f"/api/games/{game_id}/moves", json={"move": "e2e4"})
    after_second = client.post(f"/api/games/{game_id}/moves", json={"move": "e7e5"}).json()
    assert len(after_second["moves"]) == 2

    undone = client.post(f"/api/games/{game_id}/undo")
    assert undone.status_code == 200
    body = undone.json()
    assert len(body["moves"]) == 1
    assert body["turn"] == "black"
    assert body["last_move"] == "e2e4"


def test_undo_pve_reverts_back_to_player_turn(client: TestClient) -> None:
    created = client.post(
        "/api/games",
        json={"mode": "pve", "player_color": "white", "engine": "minimax", "depth": 1},
    ).json()
    game_id = created["game_id"]

    client.post(f"/api/games/{game_id}/moves", json={"move": "e2e4"})
    after_ai = client.post(f"/api/games/{game_id}/ai-move", json={"engine": "minimax", "depth": 1})
    assert after_ai.status_code == 200
    assert len(after_ai.json()["moves"]) == 2

    undone = client.post(f"/api/games/{game_id}/undo")
    assert undone.status_code == 200
    body = undone.json()
    assert len(body["moves"]) == 0
    assert body["turn"] == "white"


def test_timeout_marks_game_finished_and_blocks_moves(client: TestClient) -> None:
    created = client.post(
        "/api/games",
        json={
            "mode": "pve",
            "player_color": "white",
            "engine": "minimax",
            "time_control_seconds": 180,
        },
    ).json()
    assert created["time_control_seconds"] == 180
    game_id = created["game_id"]

    timed_out = client.post(f"/api/games/{game_id}/timeout", json={"loser": "white"})
    assert timed_out.status_code == 200
    body = timed_out.json()
    assert body["status"] == "timeout"
    assert body["result"] == "0-1"
    assert body["legal_moves"] == []

    illegal_after = client.post(f"/api/games/{game_id}/moves", json={"move": "e2e4"})
    assert illegal_after.status_code == 400


def test_fork_game_creates_new_branch_at_ply(client: TestClient) -> None:
    created = client.post("/api/games", json={"mode": "pvp"}).json()
    game_id = created["game_id"]
    client.post(f"/api/games/{game_id}/moves", json={"move": "e2e4"})
    client.post(f"/api/games/{game_id}/moves", json={"move": "e7e5"})

    forked = client.post(
        f"/api/games/{game_id}/fork",
        json={"ply": 1, "mode": "pve", "player_color": "black", "engine": "minimax"},
    )
    assert forked.status_code == 201
    body = forked.json()
    assert body["game_id"] != game_id
    assert len(body["moves"]) == 1
    assert body["moves"][0]["uci"] == "e2e4"
    assert body["turn"] == "black"
    assert body["mode"] == "pve"


def test_review_service_classifies_moves_with_mock_engine() -> None:
    mock_engine = MagicMock()
    # Initial position: best move e2e4, eval +20cp
    # After 1. e4 (best): eval +20cp -> best
    # After 1... g5 (blunder, best was e7e5): eval +300cp -> blunder (280cp loss for black)
    mock_engine.analyse.side_effect = [
        {
            "score": chess.engine.PovScore(chess.engine.Cp(20), chess.WHITE),
            "pv": [chess.Move.from_uci("e2e4")],
        },
        {
            "score": chess.engine.PovScore(chess.engine.Cp(20), chess.WHITE),
            "pv": [chess.Move.from_uci("e7e5")],
        },
        {
            "score": chess.engine.PovScore(chess.engine.Cp(300), chess.WHITE),
            "pv": [chess.Move.from_uci("d2d4")],
        },
    ]

    moves = [
        MoveModel(game_id="g1", ply=1, uci="e2e4", san="e4", fen_after=""),
        MoveModel(game_id="g1", ply=2, uci="g7g5", san="g5", fen_after=""),
    ]
    review = analyze_game_with_engine("g1", chess.STARTING_FEN, moves, mock_engine)
    assert review.summary["best"] == 1
    assert review.summary["blunder"] == 1
    assert review.moves[0].classification == "best"
    assert review.moves[1].classification == "blunder"
    assert review.moves[1].best_move == "e7e5"
    assert review.moves[1].cp_loss == 280


def test_review_service_detects_great_and_brilliant_moves() -> None:
    mock_engine = MagicMock()
    # Position with White Queen sacrifice Qh5+ or Bxh7+ style:
    # Position where White sacrifices a knight (Nxf7) with no defender on f7 (Kxf7 is legal)
    # and multipv=2 shows second best move is 180cp worse.
    fen = "r1bqkbnr/pppp1ppp/2n5/4p1N1/4P3/8/PPPP1PPP/RNBQKB1R w KQkq - 0 1"
    mock_engine.analyse.side_effect = [
        [
            {
                "score": chess.engine.PovScore(chess.engine.Cp(220), chess.WHITE),
                "pv": [chess.Move.from_uci("g5f7")],
            },
            {
                "score": chess.engine.PovScore(chess.engine.Cp(40), chess.WHITE),
                "pv": [chess.Move.from_uci("c4f7")],
            },
        ],
        [
            {
                "score": chess.engine.PovScore(chess.engine.Cp(220), chess.WHITE),
                "pv": [chess.Move.from_uci("d8e7")],
            }
        ],
    ]
    moves = [MoveModel(game_id="g2", ply=1, uci="g5f7", san="Nxf7", fen_after="")]
    review = analyze_game_with_engine("g2", fen, moves, mock_engine)
    assert review.summary["brilliant"] == 1
    assert review.moves[0].classification == "brilliant"


def test_stats_aggregates_finished_pve_games_and_updates_elo(client: TestClient) -> None:
    g1 = client.post(
        "/api/games",
        json={"mode": "pve", "player_color": "white", "engine": "minimax"},
    ).json()["game_id"]
    # Black times out -> White (player) wins
    client.post(f"/api/games/{g1}/timeout", json={"loser": "black"})

    stats = client.get("/api/games/stats")
    assert stats.status_code == 200
    body = stats.json()
    assert body["total_games"] == 1
    assert body["wins"] == 1
    assert body["losses"] == 0
    assert body["estimated_elo"] > 1200
    assert body["by_engine"][0]["engine"] == "minimax"
    assert body["by_engine"][0]["win_rate"] == 100.0

    # Player loses by timeout -> estimated_elo must decrease
    elo_after_win = body["estimated_elo"]
    g2 = client.post(
        "/api/games",
        json={"mode": "pve", "player_color": "white", "engine": "minimax"},
    ).json()["game_id"]
    client.post(f"/api/games/{g2}/timeout", json={"loser": "white"})
    stats_after_loss = client.get("/api/games/stats").json()
    assert stats_after_loss["losses"] == 1
    assert stats_after_loss["estimated_elo"] < elo_after_win
