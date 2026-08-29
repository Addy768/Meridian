import json

from fastapi import APIRouter

from ...core.config import BACKEND_ROOT, get_settings
from ...schemas import Health

router = APIRouter(tags=["meta"])

VERSION = "1.1.0"


@router.get("/health", response_model=Health)
def health():
    s = get_settings()
    return Health(
        ok=True,
        version=VERSION,
        gemini=bool(s.gemini_api_key),
        weather_source="weatherapi" if s.weatherapi_key else "open-meteo",
        news_source="newsdata" if s.newsdata_api_key else "google-news-rss",
    )


@router.get("/model")
def model_info():
    return json.loads((BACKEND_ROOT / "artifacts" / "metrics.json").read_text())
