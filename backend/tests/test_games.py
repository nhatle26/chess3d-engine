import chess
import pytest
from fastapi.testclient import TestClient

from app.api.games import get_game_service
from app.main import app
from app.services.game_service import GameService


@pytest.fixture(autouse=True)
def reset_game_service() -> None:
    """Use a fresh GameService instance for each test."""
    service = GameService(default_think_time_ms=1000)
    app.dependency_overrides[get_game_service] = lambda: service
    yield
    app.dependency_overrides.clear()


@pytest.fixture
def client() -> TestClient:
    """Return a FastAPI TestClient."""
    return TestClient(app)


def test_health_check(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_create_game_default(client: TestClient) -> None:
    response = client.post("/api/games")
    assert response.status_code == 201
    data = response.json()
    assert data["game_id"]
    assert data["fen"] == chess.STARTING_FEN
    assert data["turn"] == "white"
    assert data["status"] == "ongoing"
    assert data["result"] is None
    assert data["is_check"] is False
    assert len(data["legal_moves"]) == 20
    assert data["moves"] == []


def test_create_game_with_custom_fen_and_think_time(client: TestClient) -> None:
    custom_fen = "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"
    response = client.post("/api/games", json={"fen": custom_fen, "think_time_ms": 500})
    assert response.status_code == 201
    data = response.json()
    assert data["fen"] == custom_fen
    assert data["turn"] == "white"


def test_create_game_invalid_fen(client: TestClient) -> None:
    response = client.post("/api/games", json={"fen": "not-a-valid-fen"})
    assert response.status_code == 400


def test_get_game_and_not_found(client: TestClient) -> None:
    created = client.post("/api/games").json()
    game_id = created["game_id"]

    found = client.get(f"/api/games/{game_id}")
    assert found.status_code == 200
    assert found.json()["game_id"] == game_id

    missing = client.get("/api/games/non-existent-id")
    assert missing.status_code == 404


def test_make_legal_move(client: TestClient) -> None:
    game_id = client.post("/api/games").json()["game_id"]

    response = client.post(f"/api/games/{game_id}/moves", json={"move": "e2e4"})
    assert response.status_code == 200
    data = response.json()
    assert data["turn"] == "black"
    assert data["status"] == "ongoing"
    assert data["result"] is None
    assert data["last_move"] == "e2e4"
    assert data["san"] == "e4"
    assert data["moves"] == [{"uci": "e2e4", "san": "e4"}]
    assert data["fen"] != chess.STARTING_FEN


def test_make_illegal_and_malformed_move(client: TestClient) -> None:
    game_id = client.post("/api/games").json()["game_id"]

    illegal = client.post(f"/api/games/{game_id}/moves", json={"move": "e2e5"})
    assert illegal.status_code == 400

    malformed = client.post(f"/api/games/{game_id}/moves", json={"move": "zzzz"})
    assert malformed.status_code == 400

    missing = client.post("/api/games/unknown/moves", json={"move": "e2e4"})
    assert missing.status_code == 404


def test_scholars_mate_checkmate_and_blocks_further_moves(client: TestClient) -> None:
    game_id = client.post("/api/games").json()["game_id"]
    moves = ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6", "h5f7"]

    last_data = None
    for uci in moves:
        res = client.post(f"/api/games/{game_id}/moves", json={"move": uci})
        assert res.status_code == 200
        last_data = res.json()

    assert last_data is not None
    assert last_data["status"] == "checkmate"
    assert last_data["result"] == "1-0"
    assert last_data["is_check"] is True
    assert last_data["legal_moves"] == []
    assert last_data["san"] == "Qxf7#"

    after_end = client.post(f"/api/games/{game_id}/moves", json={"move": "e8e7"})
    assert after_end.status_code == 400


def test_stalemate_detection(client: TestClient) -> None:
    # White plays Qc7 causing stalemate (Black king on a8, White king on b6)
    fen = "k7/8/1K1Q4/8/8/8/8/8 w - - 0 1"
    game_id = client.post("/api/games", json={"fen": fen}).json()["game_id"]

    res = client.post(f"/api/games/{game_id}/moves", json={"move": "d6c7"})
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "stalemate"
    assert data["result"] == "1/2-1/2"
    assert data["is_check"] is False
    assert data["legal_moves"] == []


def test_insufficient_material_and_promotion(client: TestClient) -> None:
    # K+P vs K -> promote to Queen
    promo_fen = "4k3/P7/8/8/8/8/8/4K3 w - - 0 1"
    promo_id = client.post("/api/games", json={"fen": promo_fen}).json()["game_id"]
    promo_res = client.post(f"/api/games/{promo_id}/moves", json={"move": "a7a8q"})
    assert promo_res.status_code == 200
    assert promo_res.json()["san"] == "a8=Q+"
    assert promo_res.json()["is_check"] is True

    # K vs K
    kvk_fen = "4k3/8/8/8/8/8/8/4K3 w - - 0 1"
    kvk_data = client.post("/api/games", json={"fen": kvk_fen}).json()
    assert kvk_data["status"] == "draw_insufficient_material"
    assert kvk_data["result"] == "1/2-1/2"
