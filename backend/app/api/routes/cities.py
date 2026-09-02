import asyncio
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query

from ...core.errors import BadRequest, NotFound
from ...domain import discovery
from ...domain import household as hh
from ...domain.engine import get_engine
from ...schemas import BudgetMatch, CitySnapshot, CitySummary, Comparison, Household, HouseholdInputs, SimilarCity, Tier
from ..snapshots import resolve_profile, snapshot

router = APIRouter(tags=["cities"])


def to_domain(inputs: HouseholdInputs) -> hh.HouseholdInputs:
    return hh.HouseholdInputs(**inputs.model_dump())


@router.get("/cities", response_model=list[CitySummary])
def list_cities(
    q: str | None = Query(None, max_length=80, description="Substring of city or country"),
    tier: Tier | None = None,
    country: str | None = None,
    max_monthly: int | None = Query(None, gt=0, description="Single-adult monthly cost ceiling (USD)"),
    sort: Literal["score", "monthly", "salary", "power", "name"] = "score",
    order: Literal["asc", "desc"] = "desc",
    limit: int = Query(200, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    rows = discovery.filter_cities(get_engine(), q, tier, country, max_monthly, sort, order)
    return rows[offset : offset + limit]


@router.get("/city/{query}", response_model=CitySnapshot)
async def city(query: str, live: bool = True):
    return await snapshot(query, live)


@router.get("/city/{query}/household", response_model=Household)
async def household(query: str, inputs: Annotated[HouseholdInputs, Depends()]):
    return hh.estimate(await resolve_profile(query), to_domain(inputs))


@router.get("/city/{query}/similar", response_model=list[SimilarCity])
def similar(query: str, k: int = Query(5, ge=1, le=20), cheaper: bool = False):
    engine = get_engine()
    i = engine.find(query)
    if i is None:
        raise NotFound(f"'{query}' isn't in the atlas")
    return discovery.similar(engine, i, k, cheaper)


@router.get("/discover", response_model=list[BudgetMatch])
def discover(
    inputs: Annotated[HouseholdInputs, Depends()],
    budget: float | None = Query(None, gt=0, description="Monthly budget for this household (USD)"),
    income: float | None = Query(None, gt=0, description="Monthly take-home income (USD); fits ≤ 70% of it"),
    limit: int = Query(20, ge=1, le=160),
):
    if budget is not None and income is not None:
        raise BadRequest("Pass either budget or income, not both")
    return discovery.budget_fit(get_engine(), to_domain(inputs), budget, income, limit)


@router.get("/compare", response_model=Comparison)
async def compare(a: str, b: str):
    left, right = await asyncio.gather(snapshot(a), snapshot(b))
    return {"a": left, "b": right}
