from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    """SQLAlchemy declarative base class for all ORM models."""


def normalize_database_url(database_url: str) -> str:
    """Normalize Render/Railway postgres:// or postgresql:// URLs to psycopg v3 driver."""
    if database_url.startswith("postgres://"):
        return database_url.replace("postgres://", "postgresql+psycopg://", 1)
    if database_url.startswith("postgresql://"):
        return database_url.replace("postgresql://", "postgresql+psycopg://", 1)
    return database_url


def build_engine(database_url: str) -> Engine:
    """Create a SQLAlchemy engine with appropriate connect args."""
    normalized = normalize_database_url(database_url)
    connect_args = {"check_same_thread": False} if normalized.startswith("sqlite") else {}
    return create_engine(normalized, pool_pre_ping=True, connect_args=connect_args)


_engine: Engine | None = None
_session_factory: sessionmaker[Session] | None = None


def get_engine() -> Engine:
    """Return the lazily initialized application SQLAlchemy engine."""
    global _engine
    if _engine is None:
        settings = get_settings()
        _engine = build_engine(settings.database_url)
    return _engine


def get_session_factory() -> sessionmaker[Session]:
    """Return the lazily initialized sessionmaker."""
    global _session_factory
    if _session_factory is None:
        _session_factory = sessionmaker(
            bind=get_engine(),
            autoflush=False,
            autocommit=False,
            expire_on_commit=False,
        )
    return _session_factory


def init_db() -> None:
    """Create database tables if they do not exist and apply lightweight column additions."""
    import app.models.chess_models  # noqa: F401

    engine = get_engine()
    Base.metadata.create_all(bind=engine)
    _ensure_columns(engine)


def _ensure_columns(engine: Engine) -> None:
    """Add new nullable columns to existing tables without requiring Alembic."""
    dialect = engine.dialect.name
    with engine.begin() as conn:
        if dialect == "postgresql":
            conn.execute(
                text("ALTER TABLE games ADD COLUMN IF NOT EXISTS time_control_seconds INTEGER")
            )
        elif dialect == "sqlite":
            cols = {row[1] for row in conn.execute(text("PRAGMA table_info(games)")).fetchall()}
            if "time_control_seconds" not in cols:
                conn.execute(text("ALTER TABLE games ADD COLUMN time_control_seconds INTEGER"))


def get_db() -> Generator[Session]:
    """Yield a database session and close it after request completion."""
    session = get_session_factory()()
    try:
        yield session
    finally:
        session.close()
