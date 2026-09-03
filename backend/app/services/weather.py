"""Live conditions and a comfort score.

Uses WeatherAPI.com when WEATHERAPI_KEY is set, otherwise Open-Meteo (free, no key).
Comfort blends the current reading with the forecast so one cold snap or a single
rainy hour doesn't swing a city's index.
"""

import logging
import math

from ..core import http
from ..core.config import get_settings
from .geo import geocode

log = logging.getLogger(__name__)

WMO = {
    0: "Clear",
    1: "Mostly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Fog",
    51: "Light drizzle",
    53: "Drizzle",
    55: "Heavy drizzle",
    56: "Freezing drizzle",
    57: "Freezing drizzle",
    61: "Light rain",
    63: "Rain",
    65: "Heavy rain",
    66: "Freezing rain",
    67: "Freezing rain",
    71: "Light snow",
    73: "Snow",
    75: "Heavy snow",
    77: "Snow grains",
    80: "Showers",
    81: "Showers",
    82: "Heavy showers",
    85: "Snow showers",
    86: "Snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm",
    99: "Thunderstorm",
}

# US EPA PM2.5 (µg/m³, 24h) → AQI breakpoints
PM25_BREAKPOINTS = [
    (0.0, 9.0, 0, 50),
    (9.1, 35.4, 51, 100),
    (35.5, 55.4, 101, 150),
    (55.5, 125.4, 151, 200),
    (125.5, 225.4, 201, 300),
    (225.5, 500.4, 301, 500),
]


def pm25_to_aqi(pm25: float) -> int:
    c = max(0.0, math.floor(pm25 * 10) / 10)
    for c_lo, c_hi, i_lo, i_hi in PM25_BREAKPOINTS:
        if c <= c_hi:
            return round((i_hi - i_lo) / (c_hi - c_lo) * (max(c, c_lo) - c_lo) + i_lo)
    return 500


def comfort_score(feels_c: float, humidity: float, wind_kph: float, precip_mm: float, aqi: float | None) -> float:
    """0 (miserable) – 1 (ideal). Peaks around a 21 °C feels-like with moderate humidity."""
    temp = math.exp(-(((feels_c - 21) / 11) ** 2))
    hum = 1 - min(abs(humidity - 50) / 60, 0.6)
    wind = 1 - min(max(wind_kph - 15, 0) / 50, 0.5)
    rain = 1 - min(precip_mm / 10, 0.5)
    air = 1.0 if aqi is None else 1 - min(max(aqi - 50, 0) / 200, 0.6)
    return round(temp * 0.5 + hum * 0.15 + wind * 0.1 + rain * 0.1 + air * 0.15, 3)


def blended_comfort(now: float, days: list[float]) -> float:
    """40% right now, 60% the coming days."""
    if not days:
        return now
    return round(0.4 * now + 0.6 * sum(days) / len(days), 3)


async def _open_meteo(name: str) -> dict | None:
    geo = await geocode(name)
    if not geo:
        return None
    coords = {"latitude": geo["lat"], "longitude": geo["lon"]}
    wx = await http.get_json(
        "https://api.open-meteo.com/v1/forecast",
        params={
            **coords,
            "current": "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
            "daily": "temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,"
            "precipitation_sum,wind_speed_10m_max,weather_code",
            "forecast_days": 5,
            "timezone": "auto",
        },
    )
    try:
        aq = await http.get_json(
            "https://air-quality-api.open-meteo.com/v1/air-quality", params={**coords, "current": "us_aqi"}
        )
        aqi = aq.get("current", {}).get("us_aqi")
    except Exception:
        aqi = None

    cur, d = wx["current"], wx.get("daily", {})
    humidity = cur["relative_humidity_2m"]
    forecast, day_comfort = [], []
    for i, date in enumerate(d.get("time", [])):
        forecast.append(
            {
                "date": date,
                "max_c": d["temperature_2m_max"][i],
                "min_c": d["temperature_2m_min"][i],
                "condition": WMO.get(d["weather_code"][i], "—"),
            }
        )
        feels = (d["apparent_temperature_max"][i] + d["apparent_temperature_min"][i]) / 2
        day_comfort.append(
            comfort_score(feels, humidity, d["wind_speed_10m_max"][i], d["precipitation_sum"][i] / 4, aqi)
        )

    now = comfort_score(cur["apparent_temperature"], humidity, cur["wind_speed_10m"], cur["precipitation"], aqi)
    return {
        "lat": geo["lat"],
        "lon": geo["lon"],
        "temp_c": cur["temperature_2m"],
        "feels_like_c": cur["apparent_temperature"],
        "humidity": humidity,
        "wind_kph": cur["wind_speed_10m"],
        "precip_mm": cur["precipitation"],
        "condition": WMO.get(cur["weather_code"], "—"),
        "aqi": aqi,
        "comfort_now": now,
        "comfort": blended_comfort(now, day_comfort),
        "forecast": forecast,
        "source": "open-meteo",
    }


async def _weatherapi(name: str, key: str) -> dict | None:
    resp = await http.get(
        "https://api.weatherapi.com/v1/forecast.json", params={"key": key, "q": name, "days": 5, "aqi": "yes"}
    )
    if resp.status_code != 200:
        log.warning("weatherapi %s for %s", resp.status_code, name)
        return None
    data = resp.json()
    cur = data["current"]
    pm25 = cur.get("air_quality", {}).get("pm2_5")
    aqi = pm25_to_aqi(pm25) if pm25 is not None else None
    days = data["forecast"]["forecastday"]
    now = comfort_score(cur["feelslike_c"], cur["humidity"], cur["wind_kph"], cur["precip_mm"], aqi)
    day_comfort = [
        comfort_score(
            d["day"]["avgtemp_c"], d["day"]["avghumidity"], d["day"]["maxwind_kph"], d["day"]["totalprecip_mm"] / 4, aqi
        )
        for d in days
    ]
    return {
        "lat": data["location"]["lat"],
        "lon": data["location"]["lon"],
        "temp_c": cur["temp_c"],
        "feels_like_c": cur["feelslike_c"],
        "humidity": cur["humidity"],
        "wind_kph": cur["wind_kph"],
        "precip_mm": cur["precip_mm"],
        "condition": cur["condition"]["text"],
        "aqi": aqi,
        "comfort_now": now,
        "comfort": blended_comfort(now, day_comfort),
        "forecast": [
            {
                "date": d["date"],
                "max_c": d["day"]["maxtemp_c"],
                "min_c": d["day"]["mintemp_c"],
                "condition": d["day"]["condition"]["text"],
            }
            for d in days
        ],
        "source": "weatherapi",
    }


async def get_weather(name: str) -> dict | None:
    key = get_settings().weatherapi_key
    try:
        if key and (wx := await _weatherapi(name, key)):
            return wx
        return await _open_meteo(name)
    except Exception as exc:
        log.warning("weather unavailable for %s: %s", name, exc)
        return None
