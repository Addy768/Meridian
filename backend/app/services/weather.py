"""Live weather + comfort score.

Uses WeatherAPI.com when WEATHERAPI_KEY is set, otherwise Open-Meteo (no key).
"""

import math

import httpx

from ..core.config import get_settings

WMO = {
    0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Fog",
    51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 61: "Light rain", 63: "Rain",
    65: "Heavy rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 80: "Showers",
    81: "Showers", 82: "Heavy showers", 95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm",
}


def comfort_score(feels_c: float, humidity: float, wind_kph: float, precip_mm: float, aqi: float | None) -> float:
    """0 (miserable) – 1 (ideal)."""
    temp = math.exp(-(((feels_c - 21) / 11) ** 2))
    hum = 1 - min(abs(humidity - 50) / 60, 0.6)
    wind = 1 - min(max(wind_kph - 15, 0) / 50, 0.5)
    rain = 1 - min(precip_mm / 10, 0.5)
    air = 1.0 if aqi is None else 1 - min(max(aqi - 50, 0) / 200, 0.6)
    return round(temp * 0.5 + hum * 0.15 + wind * 0.1 + rain * 0.1 + air * 0.15, 3)


async def geocode(client: httpx.AsyncClient, city: str) -> dict | None:
    parts = [p.strip() for p in city.split(",")]
    name, country = parts[0], parts[-1] if len(parts) > 1 else None
    r = await client.get(
        "https://geocoding-api.open-meteo.com/v1/search",
        params={"name": name, "count": 10, "language": "en"},
    )
    results = r.json().get("results") or []
    if not results:
        return None
    if country:
        for res in results:
            if country.lower() in (res.get("country") or "").lower():
                return res
    return results[0]


async def _open_meteo(client: httpx.AsyncClient, city: str) -> dict | None:
    geo = await geocode(client, city)
    if not geo:
        return None
    lat, lon = geo["latitude"], geo["longitude"]
    wx = (
        await client.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": lat,
                "longitude": lon,
                "current": "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
                "daily": "temperature_2m_max,temperature_2m_min,weather_code",
                "forecast_days": 5,
                "timezone": "auto",
            },
        )
    ).json()
    try:
        aq = (
            await client.get(
                "https://air-quality-api.open-meteo.com/v1/air-quality",
                params={"latitude": lat, "longitude": lon, "current": "us_aqi"},
            )
        ).json()
        aqi = aq.get("current", {}).get("us_aqi")
    except httpx.HTTPError:
        aqi = None

    cur = wx["current"]
    daily = wx.get("daily", {})
    forecast = [
        {"date": d, "max_c": hi, "min_c": lo, "condition": WMO.get(code, "—")}
        for d, hi, lo, code in zip(
            daily.get("time", []),
            daily.get("temperature_2m_max", []),
            daily.get("temperature_2m_min", []),
            daily.get("weather_code", []),
        )
    ]
    return {
        "lat": lat,
        "lon": lon,
        "temp_c": cur["temperature_2m"],
        "feels_like_c": cur["apparent_temperature"],
        "humidity": cur["relative_humidity_2m"],
        "wind_kph": cur["wind_speed_10m"],
        "precip_mm": cur["precipitation"],
        "condition": WMO.get(cur["weather_code"], "—"),
        "aqi": aqi,
        "forecast": forecast,
        "source": "open-meteo",
    }


async def _weatherapi(client: httpx.AsyncClient, city: str, key: str) -> dict | None:
    r = await client.get(
        "https://api.weatherapi.com/v1/forecast.json",
        params={"key": key, "q": city, "days": 5, "aqi": "yes"},
    )
    if r.status_code != 200:
        return None
    data = r.json()
    cur = data["current"]
    aqi = cur.get("air_quality", {}).get("pm2_5")
    return {
        "lat": data["location"]["lat"],
        "lon": data["location"]["lon"],
        "temp_c": cur["temp_c"],
        "feels_like_c": cur["feelslike_c"],
        "humidity": cur["humidity"],
        "wind_kph": cur["wind_kph"],
        "precip_mm": cur["precip_mm"],
        "condition": cur["condition"]["text"],
        "aqi": round(aqi * 4) if aqi is not None else None,  # rough PM2.5 → AQI scale
        "forecast": [
            {
                "date": d["date"],
                "max_c": d["day"]["maxtemp_c"],
                "min_c": d["day"]["mintemp_c"],
                "condition": d["day"]["condition"]["text"],
            }
            for d in data["forecast"]["forecastday"]
        ],
        "source": "weatherapi",
    }


async def get_weather(city: str) -> dict | None:
    key = get_settings().weatherapi_key
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            wx = await _weatherapi(client, city, key) if key else None
            wx = wx or await _open_meteo(client, city)
    except (httpx.HTTPError, KeyError, ValueError):
        return None
    if not wx:
        return None
    wx["comfort"] = comfort_score(wx["feels_like_c"], wx["humidity"], wx["wind_kph"], wx["precip_mm"], wx["aqi"])
    return wx
