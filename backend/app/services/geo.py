"""City geocoding via Open-Meteo (free, no key). Results are cached permanently."""

import logging

from ..core import http
from ..core.store import get_store
from ..domain.text import slugify

log = logging.getLogger(__name__)

GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"

US_STATES = {
    "AL": "Alabama",
    "AK": "Alaska",
    "AZ": "Arizona",
    "AR": "Arkansas",
    "CA": "California",
    "CO": "Colorado",
    "CT": "Connecticut",
    "DE": "Delaware",
    "FL": "Florida",
    "GA": "Georgia",
    "HI": "Hawaii",
    "ID": "Idaho",
    "IL": "Illinois",
    "IN": "Indiana",
    "IA": "Iowa",
    "KS": "Kansas",
    "KY": "Kentucky",
    "LA": "Louisiana",
    "ME": "Maine",
    "MD": "Maryland",
    "MA": "Massachusetts",
    "MI": "Michigan",
    "MN": "Minnesota",
    "MS": "Mississippi",
    "MO": "Missouri",
    "MT": "Montana",
    "NE": "Nebraska",
    "NV": "Nevada",
    "NH": "New Hampshire",
    "NJ": "New Jersey",
    "NM": "New Mexico",
    "NY": "New York",
    "NC": "North Carolina",
    "ND": "North Dakota",
    "OH": "Ohio",
    "OK": "Oklahoma",
    "OR": "Oregon",
    "PA": "Pennsylvania",
    "RI": "Rhode Island",
    "SC": "South Carolina",
    "SD": "South Dakota",
    "TN": "Tennessee",
    "TX": "Texas",
    "UT": "Utah",
    "VT": "Vermont",
    "VA": "Virginia",
    "WA": "Washington",
    "WV": "West Virginia",
    "WI": "Wisconsin",
    "WY": "Wyoming",
    "DC": "District of Columbia",
}


def parse_name(name: str) -> tuple[str, str | None, str | None]:
    """'Austin, TX, United States' -> ('Austin', 'Texas', 'United States')."""
    parts = [p.strip() for p in name.split(",") if p.strip()]
    city = parts[0]
    country = parts[-1] if len(parts) > 1 else None
    region = parts[1] if len(parts) > 2 else None
    if region and region.upper() in US_STATES:
        region = US_STATES[region.upper()]
    city = city.split("(")[0].strip()  # 'Krakow (Cracow)' -> 'Krakow'
    return city, region, country


def best_match(results: list[dict], region: str | None, country: str | None) -> dict | None:
    def score(r: dict) -> tuple:
        country_ok = bool(country) and country.lower() in (r.get("country") or "").lower()
        region_ok = bool(region) and region.lower() in (r.get("admin1") or "").lower()
        return (country_ok, region_ok, r.get("population") or 0)

    return max(results, key=score) if results else None


async def geocode(name: str) -> dict | None:
    """Coordinates and timezone for a 'City, [Region,] Country' name."""
    key = f"geo:{slugify(name)}"
    store = get_store()
    if hit := await store.get(key):
        return hit[0]

    city, region, country = parse_name(name)
    try:
        data = await http.get_json(GEOCODE_URL, params={"name": city, "count": 10, "language": "en"})
    except Exception as exc:
        log.warning("geocode failed for %s: %s", name, exc)
        return None

    match = best_match(data.get("results") or [], region, country)
    if not match:
        return None
    geo = {
        "lat": match["latitude"],
        "lon": match["longitude"],
        "timezone": match.get("timezone"),
        "country": match.get("country"),
        "region": match.get("admin1"),
        "population": match.get("population"),
    }
    await store.set(key, geo)  # coordinates don't change; no expiry
    return geo
