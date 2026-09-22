import json
import time

from fastapi import APIRouter, Depends

from ...core.config import BACKEND_ROOT, get_settings
from ...schemas import Health
from ..caching import static_cache

router = APIRouter(tags=["meta"])

VERSION = "1.2.0"
STARTED = time.monotonic()


@router.get("/health", response_model=Health)
async def health():
    from ...core.store import get_store

    s = get_settings()
    return Health(
        uptime_seconds=round(time.monotonic() - STARTED),
        cache=await get_store().stats(),
        ok=True,
        version=VERSION,
        gemini=bool(s.gemini_api_key),
        weather_source="weatherapi" if s.weatherapi_key else "open-meteo",
        news_source="newsdata" if s.newsdata_api_key else "google-news-rss",
    )


@router.get("/ready")
async def ready():
    """Readiness probe: model loaded and cache store writable."""
    from ...core.store import get_store
    from ...domain.engine import get_engine

    await get_store().set("ready:probe", 1, ttl=60)
    return {"ready": True, "cities": len(get_engine().df)}


@router.get("/model", dependencies=[Depends(static_cache)])
def model_info():
    return json.loads((BACKEND_ROOT / "artifacts" / "metrics.json").read_text())
