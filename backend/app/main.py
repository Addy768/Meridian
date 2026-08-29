import asyncio
import json
import re
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .config import get_settings
from .engine import ROOT, get_engine, slugify
from .services import assistant
from .services.cache import TTLCache
from .services.news import get_news
from .services.weather import get_weather

settings = get_settings()
app = FastAPI(title="Meridian API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

live_cache = TTLCache(settings.cache_ttl)
estimate_cache = TTLCache(60 * 60 * 24)
sessions: dict[str, dict] = {}


# ---- helpers ----------------------------------------------------------------


async def resolve_profile(query: str) -> dict:
    engine = get_engine()
    idx = engine.find(query)
    if idx is not None:
        return engine.profile(idx)

    est = await estimate_cache.get_or_set(f"est:{slugify(query)}", lambda: assistant.estimate_city(query))
    if not est:
        raise HTTPException(404, f"No data for '{query}'. Set GEMINI_API_KEY to estimate cities outside the dataset.")
    return engine.profile_from_estimate(query.strip().title(), est)


async def snapshot(query: str, live: bool = True) -> dict:
    profile = await resolve_profile(query)

    if live:

        async def fetch_live():
            weather, news = await asyncio.gather(get_weather(profile["name"]), get_news(profile["name"]))
            return {"weather": weather, "news": news}

        signals = await live_cache.get_or_set(f"live:{profile['slug']}", fetch_live)
    else:
        signals = {"weather": None, "news": None}

    sentiment = (signals["news"] or {}).get("sentiment")
    comfort = (signals["weather"] or {}).get("comfort")
    return {
        **profile,
        **signals,
        "index": get_engine().meridian_index(profile, sentiment, comfort),
    }


def clean_household(data: dict) -> dict:
    out = {}
    limits = {"adults": (1, 4), "kids": (0, 6), "cars": (0, 3)}
    for key, (lo, hi) in limits.items():
        try:
            if data.get(key) is not None:
                out[key] = max(lo, min(hi, int(data[key])))
        except (TypeError, ValueError):
            pass
    if data.get("housing") in ("rent", "buy"):
        out["housing"] = data["housing"]
    if data.get("area") in ("centre", "outside"):
        out["area"] = data["area"]
    return out


# ---- routes -----------------------------------------------------------------


@app.get("/api/health")
def health():
    return {
        "ok": True,
        "gemini": bool(settings.gemini_api_key),
        "weather_source": "weatherapi" if settings.weatherapi_key else "open-meteo",
        "news_source": "newsdata" if settings.newsdata_api_key else "google-news-rss",
    }


@app.get("/api/cities")
def cities():
    return get_engine().list_cities()


@app.get("/api/model")
def model_info():
    return json.loads((ROOT / "artifacts" / "metrics.json").read_text())


@app.get("/api/city/{query}")
async def city(query: str, live: bool = True):
    return await snapshot(query, live)


@app.get("/api/city/{query}/household")
async def household(
    query: str,
    adults: int = Query(1, ge=1, le=4),
    kids: int = Query(0, ge=0, le=6),
    cars: int = Query(0, ge=0, le=3),
    housing: Literal["rent", "buy"] = "rent",
    area: Literal["centre", "outside"] = "centre",
):
    profile = await resolve_profile(query)
    return get_engine().household(profile, adults, kids, cars, housing, area)


@app.get("/api/compare")
async def compare(a: str, b: str):
    left, right = await asyncio.gather(snapshot(a), snapshot(b))
    return {"a": left, "b": right}


class ChatRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=100)
    message: str = Field(min_length=1, max_length=2000)
    city: str | None = None


class ChatResponse(BaseModel):
    reply: str
    city: str | None = None
    slug: str | None = None
    household: dict | None = None


@app.post("/api/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    engine = get_engine()
    state = sessions.setdefault(req.session_id, {"history": [], "city": None, "household": {}})

    intent = await assistant.extract_intent(req.message, list(engine.df["City"]))
    city_name = intent.get("city") or req.city or state["city"]
    # On a city page, "compare to X" means X is the comparison, not a switch
    if req.city and intent.get("city") and slugify(intent["city"]) != slugify(req.city):
        if re.search(r"\b(compare|compared|vs\.?|versus|than)\b", req.message.lower()):
            intent["compare_city"] = intent["city"]
            city_name = req.city

    household_inputs = {**state["household"], **clean_household(intent)}

    snap = compare_snap = household_est = None
    if city_name:
        try:
            snap = await snapshot(city_name)
            state["city"] = snap["name"]
        except HTTPException:
            snap = None
    if snap and household_inputs:
        household_est = engine.household(snap, **household_inputs)
    if snap and intent.get("compare_city"):
        try:
            compare_snap = await snapshot(intent["compare_city"])
        except HTTPException:
            pass

    reply = await assistant.chat_reply(req.message, state["history"], snap, household_est, compare_snap)

    state["household"] = household_inputs
    state["history"] += [{"role": "user", "content": req.message}, {"role": "assistant", "content": reply}]
    state["history"] = state["history"][-20:]

    return ChatResponse(
        reply=reply,
        city=snap["name"] if snap else None,
        slug=snap["slug"] if snap else None,
        household=household_est,
    )
