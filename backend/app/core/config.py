from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_ROOT / ".env", env_file_encoding="utf-8", extra="ignore")

    env: str = "development"
    log_level: str = "INFO"

    gemini_api_key: str | None = None
    gemini_model: str = "gemini-2.5-flash"
    weatherapi_key: str | None = None
    newsdata_api_key: str | None = None

    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])
    cache_ttl_seconds: int = 1800
    http_timeout_seconds: float = 8.0
    database_path: str | None = None
    chat_rate_per_minute: int = 20
    session_ttl_days: int = 7

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, v):
        if isinstance(v, str):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v

    @field_validator("gemini_api_key", "weatherapi_key", "newsdata_api_key", mode="before")
    @classmethod
    def blank_is_none(cls, v):
        return v or None


@lru_cache
def get_settings() -> Settings:
    return Settings()
