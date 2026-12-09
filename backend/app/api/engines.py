from fastapi import APIRouter

from app.schemas.game import EngineInfo, EnginesResponse
from app.services.engine_registry import list_engines

router = APIRouter(prefix="/api/engines", tags=["engines"])


@router.get("", response_model=EnginesResponse)
def get_engines() -> EnginesResponse:
    """List all chess AI engines currently ready for play."""
    specs = list_engines()
    return EnginesResponse(
        engines=[
            EngineInfo(
                id=spec.id,
                name=spec.name,
                supports_elo=spec.supports_elo,
                elo_min=spec.elo_min,
                elo_max=spec.elo_max,
            )
            for spec in specs
        ]
    )
