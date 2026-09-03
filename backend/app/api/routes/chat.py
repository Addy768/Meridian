import re

from fastapi import APIRouter, Depends

from ...core.config import get_settings
from ...core.errors import AppError
from ...core.ratelimit import RateLimiter
from ...core.store import get_store
from ...domain import household as hh
from ...domain.engine import get_engine
from ...domain.text import slugify
from ...schemas import ChatRequest, ChatResponse
from ...services import assistant
from ..snapshots import snapshot

router = APIRouter(tags=["guide"])

chat_limit = RateLimiter(get_settings().chat_rate_per_minute)
COMPARE_WORDS = re.compile(r"\b(compare|compared|vs\.?|versus|than)\b", re.I)
HOUSEHOLD_KEYS = ("adults", "kids", "cars", "housing", "area")
HISTORY_TURNS = 20


async def load_session(session_id: str) -> dict:
    hit = await get_store().get(f"session:{session_id}")
    return hit[0] if hit else {"history": [], "city": None, "household": {}}


async def save_session(session_id: str, state: dict) -> None:
    await get_store().set(f"session:{session_id}", state, ttl=get_settings().session_ttl_days * 86400)


async def try_snapshot(name: str | None) -> dict | None:
    if not name:
        return None
    try:
        return await snapshot(name)
    except AppError:
        return None


@router.post("/chat", response_model=ChatResponse, dependencies=[Depends(chat_limit)])
async def chat(req: ChatRequest):
    state = await load_session(req.session_id)
    intent = await assistant.extract_intent(req.message, get_engine().names)

    city_name = intent.get("city") or req.city or state["city"]
    # On a city page, "compare to X" means X is the comparison, not a switch
    if (
        req.city
        and intent.get("city")
        and slugify(intent["city"]) != slugify(req.city)
        and COMPARE_WORDS.search(req.message)
    ):
        intent["compare_city"] = intent["city"]
        city_name = req.city

    snap = await try_snapshot(city_name)
    compare = await try_snapshot(intent.get("compare_city")) if snap else None

    household_raw = {**state["household"], **{k: v for k in HOUSEHOLD_KEYS if (v := intent.get(k)) is not None}}
    household = hh.estimate(snap, hh.HouseholdInputs.from_partial(household_raw)) if snap and household_raw else None

    reply = await assistant.chat_reply(req.message, state["history"], snap, household, compare)

    if snap:
        state["city"] = snap["name"]
    state["household"] = household_raw
    state["history"] = (
        state["history"] + [{"role": "user", "content": req.message}, {"role": "assistant", "content": reply}]
    )[-HISTORY_TURNS:]
    await save_session(req.session_id, state)

    return ChatResponse(reply=reply, city=snap and snap["name"], slug=snap and snap["slug"], household=household)


@router.delete("/chat/{session_id}", status_code=204)
async def reset_chat(session_id: str):
    await get_store().delete(f"session:{session_id}")
