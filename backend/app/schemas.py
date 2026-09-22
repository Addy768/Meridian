"""Response and request models — the public API contract."""

from typing import Literal

from pydantic import BaseModel, Field

Tier = Literal["Low", "Medium", "High"]


class CitySummary(BaseModel):
    name: str
    slug: str
    city: str
    country: str
    score: float
    tier: Tier
    monthly: int
    salary: int


class CountrySummary(BaseModel):
    country: str
    cities: int
    median_score: float
    median_monthly: int
    median_salary: int
    cheapest: str
    priciest: str


class SimilarCity(CitySummary):
    similarity: float


class BudgetMatch(CitySummary):
    household_total: int
    income_share: float | None
    headroom: int | None = None
    savings_rate: float | None = None


class Contribution(BaseModel):
    feature: str
    label: str
    value: float
    index: float


class ModelOutput(BaseModel):
    score: float
    tier: Tier
    tier_probabilities: dict[Tier, float]
    baseline: float
    contributions: list[Contribution]


class Component(BaseModel):
    weight: float
    value: float | None


class IndexScore(BaseModel):
    score: float
    tier: Tier
    components: dict[str, Component]


class Forecast(BaseModel):
    date: str
    max_c: float
    min_c: float
    condition: str


class Weather(BaseModel):
    lat: float | None = None
    lon: float | None = None
    temp_c: float
    feels_like_c: float
    humidity: float
    wind_kph: float
    precip_mm: float
    condition: str
    aqi: float | None
    comfort: float
    comfort_now: float | None = None
    forecast: list[Forecast]
    source: str


class Article(BaseModel):
    title: str
    url: str | None
    source: str
    published: str | None
    sentiment: float


class Channel(BaseModel):
    articles: list[Article]
    sentiment: float | None
    confidence: float = 0


class News(BaseModel):
    sentiment: float | None
    confidence: float = 0
    article_count: int
    categories: dict[str, Channel]


class CityProfile(BaseModel):
    name: str
    slug: str
    city: str
    country: str
    source: Literal["dataset", "estimated"]
    salary: int
    monthly: int
    breakdown: dict[str, int]
    rank: int
    of: int
    prices: dict[str, float]
    model: ModelOutput
    purchasing_power: float
    currency: str = "USD"


class CitySnapshot(CityProfile):
    weather: Weather | None
    news: News | None
    index: IndexScore


class HouseholdInputs(BaseModel):
    adults: int = Field(1, ge=1, le=4)
    kids: int = Field(0, ge=0, le=6)
    cars: int = Field(0, ge=0, le=3)
    housing: Literal["rent", "buy"] = "rent"
    area: Literal["centre", "outside"] = "centre"
    young_kids: int | None = Field(None, ge=0, le=6, description="Children under six (default: half, rounded up)")
    earners: int | None = Field(None, ge=0, le=4, description="Adults earning the local average (default: up to two)")
    down_payment: float = Field(0.2, ge=0.05, le=0.9)
    mortgage_years: int = Field(25, ge=5, le=35)


class Purchase(BaseModel):
    price: int
    down_payment: int


class Household(BaseModel):
    inputs: HouseholdInputs
    lines: dict[str, int]
    total: int
    range: tuple[int, int]
    local_income: int
    income_share: float | None
    bedrooms: int
    purchase: Purchase | None = None
    currency: str = "USD"


class Place(BaseModel):
    name: str
    slug: str
    household_total: int


class LinePair(BaseModel):
    origin: int
    destination: int


class SalaryEquivalent(BaseModel):
    origin: Place
    destination: Place
    salary: int
    leftover: int
    same_lifestyle: int
    same_savings_rate: int | None
    cost_ratio: float | None
    destination_local_income: int
    vs_local_income: float | None
    lines: dict[str, LinePair]
    currency: str = "USD"


class Comparison(BaseModel):
    a: CitySnapshot
    b: CitySnapshot


class ChatRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=100)
    message: str = Field(min_length=1, max_length=2000)
    city: str | None = None


class ChatResponse(BaseModel):
    reply: str
    city: str | None = None
    slug: str | None = None
    household: Household | None = None


class Health(BaseModel):
    ok: bool
    version: str
    uptime_seconds: int
    cache: dict[str, int]
    gemini: bool
    weather_source: str
    news_source: str
