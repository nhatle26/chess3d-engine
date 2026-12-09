from fastapi.testclient import TestClient


def test_register_login_and_me(client: TestClient) -> None:
    reg = client.post(
        "/api/auth/register",
        json={"username": "student01", "password": "secret123"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["username"] == "student01"

    # Duplicate username rejected
    dup = client.post(
        "/api/auth/register",
        json={"username": "student01", "password": "secret123"},
    )
    assert dup.status_code == 409

    # Login succeeds
    login = client.post(
        "/api/auth/login",
        json={"username": "student01", "password": "secret123"},
    )
    assert login.status_code == 200
    assert login.json()["access_token"]

    # Wrong password rejected
    bad_login = client.post(
        "/api/auth/login",
        json={"username": "student01", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # /me with and without token
    assert client.get("/api/auth/me").status_code == 401
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["username"] == "student01"


def test_list_games_filtered_by_user_and_export_pgn(client: TestClient) -> None:
    # Register two users
    tok1 = client.post(
        "/api/auth/register", json={"username": "alice", "password": "password1"}
    ).json()["access_token"]
    tok2 = client.post(
        "/api/auth/register", json={"username": "bob", "password": "password2"}
    ).json()["access_token"]

    # Alice creates a game and plays 1. e4 e5
    g1 = client.post(
        "/api/games",
        headers={"Authorization": f"Bearer {tok1}"},
        json={"mode": "pvp"},
    ).json()["game_id"]
    client.post(f"/api/games/{g1}/moves", json={"move": "e2e4"})
    client.post(f"/api/games/{g1}/moves", json={"move": "e7e5"})

    # Bob creates a game
    g2 = client.post(
        "/api/games",
        headers={"Authorization": f"Bearer {tok2}"},
        json={"mode": "pve", "engine": "minimax"},
    ).json()["game_id"]

    # Alice sees only her game
    alice_games = client.get("/api/games", headers={"Authorization": f"Bearer {tok1}"}).json()[
        "games"
    ]
    assert [g["game_id"] for g in alice_games] == [g1]
    assert alice_games[0]["move_count"] == 2

    # Bob sees only his game
    bob_games = client.get("/api/games", headers={"Authorization": f"Bearer {tok2}"}).json()[
        "games"
    ]
    assert [g["game_id"] for g in bob_games] == [g2]

    # PGN export contains moves
    pgn_res = client.get(f"/api/games/{g1}/pgn")
    assert pgn_res.status_code == 200
    pgn_text = pgn_res.json()["pgn"]
    assert "1. e4 e5" in pgn_text
    assert '[Event "Chess AI Web Game"]' in pgn_text

    # Missing game PGN -> 404
    assert client.get("/api/games/missing/pgn").status_code == 404
