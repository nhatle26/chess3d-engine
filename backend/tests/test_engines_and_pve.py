from unittest.mock import MagicMock, patch

import chess
import pytest
from fastapi.testclient import TestClient

from app.api.games import get_game_service
from app.main import app
from app.services.game_service import GameService


@pytest.fixture(autouse=True)
def reset_game_service() -> None:
    """Use a fresh GameService instance for each test."""
    service = GameService(
        default_think_time_ms=500,
        stockfish_path="/nonexistent/stockfish",
    )
    app.dependency_overrides[get_game_service] = lambda: service
    yield
    app.dependency_overrides.clear()


@pytest.fixture
def client() -> TestClient:
    """Return a FastAPI TestClient."""
    return TestClient(app)


def test_list_engines_excludes_unfinished_neural_engine(client: TestClient) -> None:
    response = client.get("/api/engines")
    assert response.status_code == 200
    engines = response.json()["engines"]
    ids = [item["id"] for item in engines]
    assert "stockfish" in ids
    assert "minimax" in ids
    assert "neural" not in ids

    sf = next(item for item in engines if item["id"] == "stockfish")
    assert sf["supports_elo"] is True
    assert sf["elo_min"] == 1320
    assert sf["elo_max"] == 3190


def test_create_pve_game_rejects_unregistered_engine(client: TestClient) -> None:
    response = client.post(
        "/api/games",
        json={"mode": "pve", "player_color": "white", "engine": "neural"},
    )
    assert response.status_code == 400


def test_ai_move_with_minimax_engine(client: TestClient) -> None:
    create_res = client.post(
        "/api/games",
        json={
            "mode": "pve",
            "player_color": "white",
            "engine": "minimax",
            "depth": 2,
        },
    )
    assert create_res.status_code == 201
    game_id = create_res.json()["game_id"]

    # Human plays e2e4
    move_res = client.post(f"/api/games/{game_id}/moves", json={"move": "e2e4"})
    assert move_res.status_code == 200

    # Minimax replies for Black
    ai_res = client.post(f"/api/games/{game_id}/ai-move")
    assert ai_res.status_code == 200
    data = ai_res.json()
    assert data["turn"] == "white"
    assert data["ai_move"] is not None
    assert data["last_move"] == data["ai_move"]
    assert len(data["moves"]) == 2


def test_ai_move_with_mocked_stockfish_and_elo(client: TestClient) -> None:
    create_res = client.post(
        "/api/games",
        json={
            "mode": "pve",
            "player_color": "black",
            "engine": "stockfish",
            "elo": 1400,
        },
    )
    assert create_res.status_code == 201
    game_id = create_res.json()["game_id"]

    mock_engine = MagicMock()
    mock_engine.get_move.return_value = "d2d4"

    with patch("app.services.engine_registry.StockfishEngine", return_value=mock_engine) as sf_cls:
        ai_res = client.post(f"/api/games/{game_id}/ai-move")

    assert ai_res.status_code == 200
    data = ai_res.json()
    assert data["ai_move"] == "d2d4"
    assert data["turn"] == "black"
    sf_cls.assert_called_once_with(stockfish_path="/nonexistent/stockfish", elo=1400)
    mock_engine.get_move.assert_called_once_with(chess.STARTING_FEN, 500)
    mock_engine.close.assert_called_once()


def test_ai_move_returns_503_when_stockfish_binary_missing(client: TestClient) -> None:
    create_res = client.post(
        "/api/games",
        json={"mode": "pve", "player_color": "white", "engine": "stockfish", "elo": 1500},
    )
    game_id = create_res.json()["game_id"]

    ai_res = client.post(f"/api/games/{game_id}/ai-move")
    assert ai_res.status_code == 503


def test_ai_move_rejects_finished_game(client: TestClient) -> None:
    # Scholar's mate already completed
    mate_fen = "r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4"
    create_res = client.post(
        "/api/games",
        json={"fen": mate_fen, "mode": "pve", "engine": "minimax"},
    )
    game_id = create_res.json()["game_id"]

    ai_res = client.post(f"/api/games/{game_id}/ai-move")
    assert ai_res.status_code == 400
