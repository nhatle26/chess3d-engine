from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    model_config = SettingsConfigDict(
        env_file=("../.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    cors_origins: str = "http://localhost:3000"
    default_think_time_ms: int = 1000
    log_level: str = "INFO"
    stockfish_path: str = "/usr/local/bin/stockfish"
    database_url: str = "postgresql+psycopg://chess:change_me@localhost:5432/chess"
    jwt_secret_key: str = "dev-secret-change-me-in-production"
    jwt_expire_minutes: int = 10080

    @property
    def cors_origins_list(self) -> list[str]:
        """Return parsed list of allowed CORS origins."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
