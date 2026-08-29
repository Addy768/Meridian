"""Gemini-powered assistant with a deterministic fallback when no key is configured."""

import json
import re

from ..core.config import get_settings

_client = None


def _gemini():
    global _client
    key = get_settings().gemini_api_key
    if not key:
        return None
    if _client is None:
        from google import genai

        _client = genai.Client(api_key=key)
    return _client


def _parse_json(raw: str) -> dict:
    cleaned = re.sub(r"^```(?:json)?|```$", "", raw.strip(), flags=re.MULTILINE).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        return json.loads(match.group(0)) if match else {}


async def _generate(prompt: str, temperature: float = 0.4, json_mode: bool = False) -> str | None:
    client = _gemini()
    if not client:
        return None
    config = {"temperature": temperature}
    if json_mode:
        config["response_mime_type"] = "application/json"
    try:
        resp = await client.aio.models.generate_content(
            model=get_settings().gemini_model, contents=prompt, config=config
        )
        return resp.text
    except Exception as exc:  # network / quota / safety errors shouldn't break the API
        print(f"Gemini error: {exc}")
        return None


# ---- household extraction ------------------------------------------------

_WORDS = {"no": 0, "zero": 0, "one": 1, "a": 1, "an": 1, "two": 2, "three": 3, "four": 4, "five": 5}


def _count(text: str, pattern: str) -> int | None:
    m = re.search(rf"\b(\d+|{'|'.join(_WORDS)})\s+(?:\w+\s+)?{pattern}", text)
    if not m:
        return None
    tok = m.group(1)
    return int(tok) if tok.isdigit() else _WORDS[tok]


def extract_household_rules(text: str) -> dict:
    t = text.lower()
    out: dict = {}
    if (kids := _count(t, r"(?:kids?|children|child|sons?|daughters?)")) is not None:
        out["kids"] = kids
    if (cars := _count(t, r"cars?")) is not None:
        out["cars"] = cars
    if re.search(r"\b(wife|husband|partner|spouse|couple|we're|we are|my family)\b", t):
        out["adults"] = 2
    if re.search(r"\b(buy|purchase|mortgage|own a home)\b", t):
        out["housing"] = "buy"
    elif re.search(r"\b(rent|renting|lease)\b", t):
        out["housing"] = "rent"
    if re.search(r"\b(suburbs?|suburban|outside|outskirts)\b", t):
        out["area"] = "outside"
    elif re.search(r"\b(downtown|city cent(?:re|er)|central)\b", t):
        out["area"] = "centre"
    return out


async def extract_intent(text: str, known_cities: list[str]) -> dict:
    """Pull city + household details from a free-text message."""
    rules = extract_household_rules(text)
    lowered = text.lower()
    mentioned = [c for c in known_cities if re.search(rf"\b{re.escape(c.split(',')[0].lower())}\b", lowered)]

    raw = await _generate(
        f"""Extract relocation details from the message. Return JSON with keys:
city (string "City, Country" or null), adults (int or null), kids (int or null),
cars (int or null), housing ("rent"|"buy"|null), area ("centre"|"outside"|null),
compare_city (string or null — a second city if the user is comparing).

Message: {text!r}""",
        temperature=0.1,
        json_mode=True,
    )
    data = _parse_json(raw) if raw else {}
    merged = {k: v for k, v in {**rules, **{k: v for k, v in data.items() if v is not None}}.items()}
    if mentioned:
        merged.setdefault("city", mentioned[0])
        if len(mentioned) > 1:
            merged.setdefault("compare_city", mentioned[1])
    return merged


# ---- unknown-city estimation --------------------------------------------


async def estimate_city(name: str) -> dict | None:
    raw = await _generate(
        f"""Estimate cost-of-living for one adult in "{name}" in USD per month.
Return JSON only with numeric keys:
housing (1-bedroom rent, blended centre/outside), groceries, dining (eating out, coffee),
transport (transit pass + occasional taxi), utilities (power, heat, water, internet, phone),
lifestyle (gym, cinema, clothing), salary (average monthly net salary),
sqm_buy_centre (price per square metre to buy in the centre).
Be realistic and specific to the city.""",
        temperature=0.2,
        json_mode=True,
    )
    if not raw:
        return None
    data = _parse_json(raw)
    keys = ["housing", "groceries", "dining", "transport", "utilities", "lifestyle", "salary", "sqm_buy_centre"]
    try:
        return {k: float(data[k]) for k in keys}
    except (KeyError, TypeError, ValueError):
        return None


# ---- chat -----------------------------------------------------------------


def _context(snapshot: dict, household: dict | None) -> str:
    slim = {
        "city": snapshot["name"],
        "index": snapshot["index"],
        "model_tier_probabilities": snapshot["model"]["tier_probabilities"],
        "top_drivers": snapshot["model"]["contributions"][:4],
        "single_adult_monthly_usd": snapshot["breakdown"],
        "avg_net_salary_usd": snapshot["salary"],
        "rank_most_expensive": f"{snapshot['rank']} of {snapshot['of']}",
        "weather": {k: snapshot["weather"].get(k) for k in ("temp_c", "condition", "comfort", "aqi")}
        if snapshot.get("weather")
        else None,
        "news_sentiment": snapshot["news"]["sentiment"] if snapshot.get("news") else None,
        "headlines": [
            a["title"]
            for cat in (snapshot.get("news") or {}).get("categories", {}).values()
            for a in cat["articles"][:2]
        ],
    }
    if household:
        slim["household_estimate"] = household
    return json.dumps(slim, default=str)


def _fallback_reply(snapshot: dict, household: dict | None, compare: dict | None) -> str:
    av = snapshot["index"]
    drivers = " and ".join(d["label"].lower() for d in snapshot["model"]["contributions"][:2] if d["value"] > 0)
    lines = [
        f"{snapshot['city']} scores **{av['score']}/10** on the Meridian Index ({ {'Low': 'accessible', 'Medium': 'balanced', 'High': 'premium'}[av['tier']] }), "
        f"ranking #{snapshot['rank']} most expensive of {snapshot['of']} cities.",
        f"A single adult should budget about **${snapshot['monthly']:,}/month**"
        + (f", driven mostly by {drivers}." if drivers else "."),
    ]
    if household:
        i = household["inputs"]
        plural = lambda n, word: f"{n} {word}{'' if n == 1 else 's'}"
        who = [plural(i["adults"], "adult")]
        if i["kids"]:
            who.append(plural(i["kids"], "kid"))
        if i["cars"]:
            who.append(plural(i["cars"], "car"))
        tenure = "buying" if i["housing"] == "buy" else "renting"
        where = "downtown" if i["area"] == "centre" else "outside the centre"
        low, high = household["range"]
        lines.append(f"For {', '.join(who)}, {tenure} {where}: roughly **${low:,}–${high:,}/month**.")
        if household.get("income_share"):
            lines.append(f"That's about {round(household['income_share'] * 100)}% of typical local take-home pay.")
    if compare:
        diff = snapshot["monthly"] - compare["monthly"]
        lines.append(
            f"Compared with {compare['city']} (index {compare['index']['score']}), "
            f"{snapshot['city']} is about ${abs(diff):,}/month {'more' if diff > 0 else 'less'} expensive for one adult."
        )
    if snapshot.get("weather"):
        w = snapshot["weather"]
        lines.append(f"Right now it's {round(w['temp_c'])}°C and {w['condition'].lower()}.")
    lines.append("_Connect a Gemini API key on the backend for full conversational answers._")
    return "\n\n".join(lines)


async def chat_reply(
    message: str,
    history: list[dict],
    snapshot: dict | None,
    household: dict | None,
    compare: dict | None,
) -> str:
    if snapshot is None:
        prompt_ctx = "No city selected yet."
    else:
        prompt_ctx = _context(snapshot, household)
        if compare:
            prompt_ctx += "\nCOMPARISON CITY: " + _context(compare, None)

    convo = "\n".join(f"{m['role'].upper()}: {m['content']}" for m in history[-8:])
    raw = await _generate(
        f"""You are the Meridian guide, a calm, precise relocation & cost-of-living navigator.
Answer using ONLY the data below where numbers are concerned; all money is USD/month.
The Meridian Index is 0–10 (under 4 Accessible, 4–7.4 Balanced, 7.5+ Premium). Be concise (under 170 words),
use short paragraphs or bullets, bold key numbers, and never mention models or JSON.
If no city is known, ask which city they're considering.

DATA: {prompt_ctx}

CONVERSATION:
{convo}
USER: {message}
MERIDIAN:""",
        temperature=0.6,
    )
    if raw:
        return raw.strip()
    if snapshot is None:
        return "Which city are you thinking about? Tell me the city and a bit about your household (kids, cars, rent or buy) and I'll break down the costs."
    return _fallback_reply(snapshot, household, compare)
