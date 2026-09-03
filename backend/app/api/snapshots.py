"""Assembles city snapshots: profile + live signals + index."""

import asyncio

from ..core.errors import NotFound
from ..domain.engine import get_engine
from ..domain.index import meridian_index
from ..domain.text import slugify
from ..services import assistant
from ..core.cache import cached
from ..core.config import get_settings
from ..services import fx
from ..services.news import get_news
from ..services.weather import get_weather

ESTIMATE_TTL = 7 * 86400


async def resolve_profile(query: str) -> dict:
    engine = get_engine()
    idx = engine.find(query)
    if idx is not None:
        return engine.profile(idx)

    est = await cached(f"estimate:{slugify(query)}", ESTIMATE_TTL, lambda: assistant.estimate_city(query))
    if not est:
        raise NotFound(f"'{query}' isn't in the atlas. Add a GEMINI_API_KEY to estimate cities outside it.")
    return engine.profile_from_estimate(query.strip().title(), est)


async def fetch_signals(name: str) -> dict:
    weather, news = await asyncio.gather(get_weather(name), get_news(name))
    return {"weather": weather, "news": news}


async def snapshot(query: str, live: bool = True, currency: str | None = None) -> dict:
    code, rate = await fx.rate_for(currency)
    profile = await resolve_profile(query)
    if live:
        ttl = get_settings().cache_ttl_seconds
        signals = await cached(f"signals:{profile['slug']}", ttl, lambda: fetch_signals(profile["name"]))
    else:
        signals = {"weather": None, "news": None}

    sentiment = (signals["news"] or {}).get("sentiment")
    comfort = (signals["weather"] or {}).get("comfort")
    index = meridian_index(profile, sentiment, comfort)
    return {**fx.convert_profile(profile, code, rate), **signals, "index": index}
