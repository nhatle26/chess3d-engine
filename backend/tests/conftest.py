from collections.abc import Generator
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

import app.models.chess_models  # noqa: F401
from app.api.games import get_game_service
from app.db.database import Base, build_engine, get_db
from app.main import app
from app.services.game_service import GameService


@pytest.fixture
def client(tmp_path: Path) -> Generator[TestClient]:
    """Provide a FastAPI TestClient backed by an isolated temporary SQLite database."""
    db_file = tmp_path / "test_chess.db"
    engine = build_engine(f"sqlite:///{db_file}")
    Base.metadata.create_all(bind=engine)
    session_local = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
    )

    def override_get_db() -> Generator[Session]:
        session = session_local()
        try:
            yield session
        finally:
            session.close()

    service = GameService(
        default_think_time_ms=500,
        stockfish_path="/nonexistent/stockfish",
    )

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_game_service] = lambda: service

    with patch("app.main.init_db"), TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
