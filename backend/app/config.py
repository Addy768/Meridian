import os
from functools import lru_cache

from dotenv import load_dotenv

load_dotenv()


class Settings:
    gemini_api_key: str | None = os.getenv("GEMINI_API_KEY") or None
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    weatherapi_key: str | None = os.getenv("WEATHERAPI_KEY") or None
    newsdata_api_key: str | None = os.getenv("NEWSDATA_API_KEY") or None
    cors_origins: list[str] = [
        o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()
    ]
    cache_ttl: int = int(os.getenv("CACHE_TTL_SECONDS", "1800"))


@lru_cache
def get_settings() -> Settings:
    return Settings()
