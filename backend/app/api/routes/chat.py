import re

from fastapi import APIRouter

from ...core.errors import AppError
from ...domain import household as hh
from ...domain.engine import get_engine
from ...domain.text import slugify
from ...schemas import ChatRequest, ChatResponse
from ...services import assistant
from ..snapshots import snapshot

router = APIRouter(tags=["guide"])

sessions: dict[str, dict] = {}
COMPARE_WORDS = re.compile(r"\b(compare|compared|vs\.?|versus|than)\b", re.I)


async def try_snapshot(name: str | None) -> dict | None:
    if not name:
        return None
    try:
        return await snapshot(name)
    except AppError:
        return None


@router.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    state = sessions.setdefault(req.session_id, {"history": [], "city": None, "household": {}})
    intent = await assistant.extract_intent(req.message, get_engine().names)

    city_name = intent.get("city") or req.city or state["city"]
    # On a city page, "compare to X" means X is the comparison, not a switch
    if req.city and intent.get("city") and slugify(intent["city"]) != slugify(req.city) and COMPARE_WORDS.search(req.message):
        intent["compare_city"] = intent["city"]
        city_name = req.city

    snap = await try_snapshot(city_name)
    compare = await try_snapshot(intent.get("compare_city")) if snap else None

    household_raw = {**state["household"], **{k: v for k, v in intent.items() if k in ("adults", "kids", "cars", "housing", "area")}}
    household = hh.estimate(snap, hh.HouseholdInputs.from_partial(household_raw)) if snap and household_raw else None

    reply = await assistant.chat_reply(req.message, state["history"], snap, household, compare)

    if snap:
        state["city"] = snap["name"]
    state["household"] = household_raw
    state["history"] = (state["history"] + [{"role": "user", "content": req.message}, {"role": "assistant", "content": reply}])[-20:]

    return ChatResponse(reply=reply, city=snap and snap["name"], slug=snap and snap["slug"], household=household)
