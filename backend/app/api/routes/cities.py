import asyncio
from typing import Annotated

from fastapi import APIRouter, Depends

from ...domain import household as hh
from ...domain.engine import get_engine
from ...schemas import CitySnapshot, CitySummary, Comparison, Household, HouseholdInputs
from ..snapshots import resolve_profile, snapshot

router = APIRouter(tags=["cities"])


@router.get("/cities", response_model=list[CitySummary])
def list_cities():
    return get_engine().list_cities()


@router.get("/city/{query}", response_model=CitySnapshot)
async def city(query: str, live: bool = True):
    return await snapshot(query, live)


@router.get("/city/{query}/household", response_model=Household)
async def household(query: str, inputs: Annotated[HouseholdInputs, Depends()]):
    profile = await resolve_profile(query)
    return hh.estimate(profile, hh.HouseholdInputs(**inputs.model_dump()))


@router.get("/compare", response_model=Comparison)
async def compare(a: str, b: str):
    left, right = await asyncio.gather(snapshot(a), snapshot(b))
    return {"a": left, "b": right}
