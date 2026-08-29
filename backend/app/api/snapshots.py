"""Assembles city snapshots: profile + live signals + index."""

import asyncio

from ..core.errors import NotFound
from ..domain.engine import get_engine
from ..domain.index import meridian_index
from ..domain.text import slugify
from ..services import assistant
from ..services.cache import TTLCache
from ..services.news import get_news
from ..services.weather import get_weather
from ..core.config import get_settings

live_cache = TTLCache(get_settings().cache_ttl_seconds)
estimate_cache = TTLCache(60 * 60 * 24)


async def resolve_profile(query: str) -> dict:
    engine = get_engine()
    idx = engine.find(query)
    if idx is not None:
        return engine.profile(idx)

    est = await estimate_cache.get_or_set(f"est:{slugify(query)}", lambda: assistant.estimate_city(query))
    if not est:
        raise NotFound(f"'{query}' isn't in the atlas. Add a GEMINI_API_KEY to estimate cities outside it.")
    return engine.profile_from_estimate(query.strip().title(), est)


async def fetch_signals(name: str) -> dict:
    weather, news = await asyncio.gather(get_weather(name), get_news(name))
    return {"weather": weather, "news": news}


async def snapshot(query: str, live: bool = True) -> dict:
    profile = await resolve_profile(query)
    if live:
        signals = await live_cache.get_or_set(f"live:{profile['slug']}", lambda: fetch_signals(profile["name"]))
    else:
        signals = {"weather": None, "news": None}

    sentiment = (signals["news"] or {}).get("sentiment")
    comfort = (signals["weather"] or {}).get("comfort")
    return {**profile, **signals, "index": meridian_index(profile, sentiment, comfort)}
