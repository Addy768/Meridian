"""Currency conversion with daily ECB reference rates from Frankfurter (free, no key).

All source prices are USD. Rates are cached for 12 hours; if Frankfurter is down
the last known rates are served.
"""

from ..core import http
from ..core.cache import cached
from ..core.errors import AppError, BadRequest

RATES_URL = "https://api.frankfurter.dev/v1/latest"
TTL = 12 * 3600

# Fields in each payload that hold money (everything else is left untouched)
CITY_MONEY = ("salary", "monthly")
NON_MONEY_PRICES = {"interest_rate"}


class FxUnavailable(AppError):
    status_code = 503
    code = "fx_unavailable"


async def rates() -> dict[str, float]:
    async def fetch():
        data = await http.get_json(RATES_URL, params={"base": "USD"})
        return {"USD": 1.0, **data["rates"]}

    table = await cached("fx:usd", TTL, fetch)
    if not table:
        raise FxUnavailable("Exchange rates are unavailable right now; try USD")
    return table


async def rate_for(currency: str | None) -> tuple[str, float]:
    code = (currency or "USD").upper()
    if code == "USD":
        return "USD", 1.0
    table = await rates()
    if code not in table:
        raise BadRequest(f"Unsupported currency '{code}'. Supported: {', '.join(sorted(table))}")
    return code, table[code]


def _r(v: float, k: float) -> int:
    return round(v * k)


def convert_profile(p: dict, code: str, k: float) -> dict:
    if code == "USD":
        return {**p, "currency": "USD"}
    return {
        **p,
        **{f: _r(p[f], k) for f in CITY_MONEY},
        "breakdown": {c: _r(v, k) for c, v in p["breakdown"].items()},
        "prices": {f: (v if f in NON_MONEY_PRICES else round(v * k, 2)) for f, v in p["prices"].items()},
        "currency": code,
    }


def convert_household(h: dict, code: str, k: float) -> dict:
    if code == "USD":
        return {**h, "currency": "USD"}
    out = {
        **h,
        "lines": {n: _r(v, k) for n, v in h["lines"].items()},
        "total": _r(h["total"], k),
        "range": [_r(v, k) for v in h["range"]],
        "local_income": _r(h["local_income"], k),
        "currency": code,
    }
    if h.get("purchase"):
        out["purchase"] = {n: _r(v, k) for n, v in h["purchase"].items()}
    return out


def convert_summary(row: dict, code: str, k: float) -> dict:
    if code == "USD":
        return row
    out = {**row, "monthly": _r(row["monthly"], k), "salary": _r(row["salary"], k)}
    for f in ("household_total", "headroom"):
        if row.get(f) is not None:
            out[f] = _r(row[f], k)
    return out


def convert_equivalent(e: dict, code: str, k: float) -> dict:
    if code == "USD":
        return {**e, "currency": "USD"}
    money = ("salary", "leftover", "same_lifestyle", "same_savings_rate", "destination_local_income")
    return {
        **e,
        **{f: _r(e[f], k) for f in money if e[f] is not None},
        "origin": {**e["origin"], "household_total": _r(e["origin"]["household_total"], k)},
        "destination": {**e["destination"], "household_total": _r(e["destination"]["household_total"], k)},
        "lines": {n: {s: _r(v, k) for s, v in pair.items()} for n, pair in e["lines"].items()},
        "currency": code,
    }
