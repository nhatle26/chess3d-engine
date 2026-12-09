from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.engines import router as engines_router
from app.api.games import router as games_router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(title="Chess AI API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(engines_router)
app.include_router(games_router)


@app.get("/health", tags=["system"])
def health_check() -> dict[str, str]:
    """Return service health status."""
    return {"status": "ok"}
