import asyncio
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query

from ...core.errors import BadRequest, NotFound
from ...domain import discovery
from ...domain import household as hh
from ...domain.engine import get_engine
from ...domain.equivalence import salary_equivalent
from ...schemas import (
    BudgetMatch,
    CitySnapshot,
    CitySummary,
    Comparison,
    CountrySummary,
    Household,
    HouseholdInputs,
    SalaryEquivalent,
    SimilarCity,
    Tier,
)
from ...services import fx
from ..caching import live_cache, static_cache
from ..snapshots import resolve_profile, snapshot

router = APIRouter(tags=["cities"])

Currency = Query(None, min_length=3, max_length=3, description="ISO 4217 code, e.g. CAD, EUR (default USD)")


def to_domain(inputs: HouseholdInputs) -> hh.HouseholdInputs:
    return hh.HouseholdInputs(**inputs.model_dump())


@router.get("/currencies", response_model=list[str], dependencies=[Depends(live_cache)])
async def currencies():
    return sorted(await fx.rates())


@router.get("/cities", response_model=list[CitySummary], dependencies=[Depends(static_cache)])
async def list_cities(
    q: str | None = Query(None, max_length=80, description="Substring of city or country"),
    tier: Tier | None = None,
    country: str | None = None,
    max_monthly: int | None = Query(None, gt=0, description="Single-adult monthly cost ceiling (USD)"),
    sort: Literal["score", "monthly", "salary", "power", "name"] = "score",
    order: Literal["asc", "desc"] = "desc",
    limit: int = Query(200, ge=1, le=200),
    offset: int = Query(0, ge=0),
    currency: str | None = Currency,
):
    code, rate = await fx.rate_for(currency)
    ceiling = max_monthly / rate if max_monthly else None
    rows = discovery.filter_cities(get_engine(), q, tier, country, ceiling, sort, order)
    return [fx.convert_summary(r, code, rate) for r in rows[offset : offset + limit]]


@router.get("/countries", response_model=list[CountrySummary], dependencies=[Depends(static_cache)])
async def list_countries(currency: str | None = Currency):
    """Median cost, pay and index per country, with its cheapest and priciest charted city."""
    code, rate = await fx.rate_for(currency)
    rows = discovery.countries(get_engine())
    if code == "USD":
        return rows
    return [
        {**r, "median_monthly": round(r["median_monthly"] * rate), "median_salary": round(r["median_salary"] * rate)}
        for r in rows
    ]


@router.get("/city/{query}", response_model=CitySnapshot, dependencies=[Depends(live_cache)])
async def city(query: str, live: bool = True, currency: str | None = Currency):
    return await snapshot(query, live, currency)


@router.get("/city/{query}/household", response_model=Household, dependencies=[Depends(static_cache)])
async def household(query: str, inputs: Annotated[HouseholdInputs, Depends()], currency: str | None = Currency):
    code, rate = await fx.rate_for(currency)
    estimate = hh.estimate(await resolve_profile(query), to_domain(inputs))
    return fx.convert_household(estimate, code, rate)


@router.get("/city/{query}/similar", response_model=list[SimilarCity], dependencies=[Depends(static_cache)])
def similar(query: str, k: int = Query(5, ge=1, le=20), cheaper: bool = False):
    engine = get_engine()
    i = engine.find(query)
    if i is None:
        raise NotFound(f"'{query}' isn't in the atlas")
    return discovery.similar(engine, i, k, cheaper)


@router.get("/discover", response_model=list[BudgetMatch], dependencies=[Depends(static_cache)])
async def discover(
    inputs: Annotated[HouseholdInputs, Depends()],
    budget: float | None = Query(None, gt=0, description="Monthly budget for this household (USD)"),
    income: float | None = Query(None, gt=0, description="Monthly take-home income (USD); fits ≤ 70% of it"),
    limit: int = Query(20, ge=1, le=160),
    currency: str | None = Currency,
):
    """`budget` and `income` are read in `currency`; results are returned in it too."""
    if budget is not None and income is not None:
        raise BadRequest("Pass either budget or income, not both")
    code, rate = await fx.rate_for(currency)
    usd = lambda v: v / rate if v is not None else None
    rows = discovery.budget_fit(get_engine(), to_domain(inputs), usd(budget), usd(income), limit)
    return [fx.convert_summary(r, code, rate) for r in rows]


@router.get("/equivalent", response_model=SalaryEquivalent, dependencies=[Depends(static_cache)])
async def equivalent(
    inputs: Annotated[HouseholdInputs, Depends()],
    origin: str = Query(..., alias="from", description="City you live in now"),
    destination: str = Query(..., alias="to", description="City you're considering"),
    salary: float = Query(..., gt=0, description="Household take-home pay per month, in `currency`"),
    currency: str | None = Currency,
):
    """What take-home pay keeps the same life after moving from one city to another."""
    code, rate = await fx.rate_for(currency)
    a, b = await asyncio.gather(resolve_profile(origin), resolve_profile(destination))
    result = salary_equivalent(a, b, to_domain(inputs), salary / rate)
    return fx.convert_equivalent(result, code, rate)


@router.get("/compare", response_model=Comparison)
async def compare(a: str, b: str, currency: str | None = Currency):
    left, right = await asyncio.gather(snapshot(a, currency=currency), snapshot(b, currency=currency))
    return {"a": left, "b": right}
