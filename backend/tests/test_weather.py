import httpx
import pytest

from app.core import http
from app.services import geo, weather
from tests.helpers import FakeUpstream

GEO = "geocoding-api.open-meteo.com/v1/search"
WX = "api.open-meteo.com/v1/forecast"
AQ = "air-quality-api.open-meteo.com/v1/air-quality"

AUSTINS = {
    "results": [
        {
            "name": "Austin",
            "latitude": 43.6,
            "longitude": -92.9,
            "country": "United States",
            "admin1": "Minnesota",
            "population": 25000,
        },
        {
            "name": "Austin",
            "latitude": 30.27,
            "longitude": -97.74,
            "country": "United States",
            "admin1": "Texas",
            "population": 960000,
            "timezone": "America/Chicago",
        },
    ]
}

FORECAST = {
    "current": {
        "temperature_2m": 22,
        "apparent_temperature": 21,
        "relative_humidity_2m": 50,
        "precipitation": 0,
        "weather_code": 1,
        "wind_speed_10m": 10,
    },
    "daily": {
        "time": ["2026-10-01", "2026-10-02"],
        "temperature_2m_max": [24, 30],
        "temperature_2m_min": [14, 20],
        "apparent_temperature_max": [24, 34],
        "apparent_temperature_min": [16, 24],
        "precipitation_sum": [0, 12],
        "wind_speed_10m_max": [12, 30],
        "weather_code": [0, 63],
    },
}


@pytest.fixture
def upstream():
    fake = FakeUpstream(
        {
            GEO: httpx.Response(200, json=AUSTINS),
            WX: httpx.Response(200, json=FORECAST),
            AQ: httpx.Response(200, json={"current": {"us_aqi": 42}}),
        }
    ).install()
    yield fake
    http.set_client(None)


def test_parse_name_expands_us_states():
    assert geo.parse_name("Austin, TX, United States") == ("Austin", "Texas", "United States")
    assert geo.parse_name("Krakow (Cracow), Poland") == ("Krakow", None, "Poland")


async def test_geocode_picks_region_match_and_caches(upstream):
    first = await geo.geocode("Austin, TX, United States")
    second = await geo.geocode("Austin, TX, United States")
    assert first["region"] == "Texas" and first == second
    assert upstream.count(GEO) == 1


@pytest.mark.parametrize("pm25,aqi", [(0, 0), (9.0, 50), (35.4, 100), (55.4, 150), (150, 225)])
def test_pm25_to_aqi_matches_epa_breakpoints(pm25, aqi):
    assert weather.pm25_to_aqi(pm25) == aqi


def test_comfort_prefers_mild_dry_days():
    mild = weather.comfort_score(21, 50, 10, 0, 30)
    hot_humid = weather.comfort_score(36, 85, 10, 0, 30)
    freezing = weather.comfort_score(-12, 70, 35, 3, 30)
    assert mild > hot_humid > 0 and mild > freezing
    assert 0.95 <= mild <= 1


async def test_open_meteo_reading_blends_forecast(upstream):
    wx = await weather.get_weather("Austin, TX, United States")
    assert wx["source"] == "open-meteo" and wx["aqi"] == 42
    assert wx["condition"] == "Mostly clear"
    assert [f["condition"] for f in wx["forecast"]] == ["Clear", "Rain"]
    # a hot, rainy day tomorrow pulls the blended score below today's reading
    assert wx["comfort"] < wx["comfort_now"]


async def test_weather_returns_none_when_upstream_down():
    http.set_client(httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(503))))
    try:
        assert await weather.get_weather("Nowhere, Atlantis") is None
    finally:
        http.set_client(None)
