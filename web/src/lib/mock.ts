/**
 * Client-side simulation of the Meridian API.
 *
 * City profiles and model output are real (exported from the trained backend into
 * /public/mock). Weather, news and chat are deterministic simulations so every
 * screen can be built and reviewed before the live services are wired up.
 */

import { CATEGORY_LABEL, tierFor } from "./format";
import type {
  Article,
  BudgetMatch,
  CountrySummary,
  Channel,
  ChatResponse,
  CityProfile,
  CitySummary,
  Household,
  HouseholdInputs,
  SalaryEquivalent,
  IndexScore,
  News,
  SimilarCity,
  Weather,
} from "./types";

// ---- seeded randomness ------------------------------------------------------

function seeded(key: string) {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(r: () => number, xs: T[]) => xs[Math.floor(r() * xs.length)];
const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

// ---- weather ----------------------------------------------------------------

const CONDITIONS = ["Clear", "Mostly clear", "Partly cloudy", "Overcast", "Light rain", "Showers", "Fog"];

export function comfortScore(feels: number, humidity: number, wind: number, precip: number, aqi: number | null) {
  const temp = Math.exp(-(((feels - 21) / 11) ** 2));
  const hum = 1 - Math.min(Math.abs(humidity - 50) / 60, 0.6);
  const w = 1 - Math.min(Math.max(wind - 15, 0) / 50, 0.5);
  const rain = 1 - Math.min(precip / 10, 0.5);
  const air = aqi === null ? 1 : 1 - Math.min(Math.max(aqi - 50, 0) / 200, 0.6);
  return round(temp * 0.5 + hum * 0.15 + w * 0.1 + rain * 0.1 + air * 0.15, 3);
}

export function mockWeather(slug: string): Weather {
  const r = seeded(`wx:${slug}:${new Date().toDateString()}`);
  const temp = round(4 + r() * 26);
  const humidity = Math.round(30 + r() * 55);
  const wind = Math.round(4 + r() * 28);
  const condition = pick(r, CONDITIONS);
  const precip = condition.includes("rain") || condition === "Showers" ? round(r() * 6) : 0;
  const aqi = Math.round(15 + r() * 110);
  const feels = round(temp - wind / 12 + (humidity - 50) / 25);
  const today = new Date();
  return {
    temp_c: temp,
    feels_like_c: feels,
    humidity,
    wind_kph: wind,
    precip_mm: precip,
    condition,
    aqi,
    comfort: comfortScore(feels, humidity, wind, precip, aqi),
    forecast: Array.from({ length: 5 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      const hi = round(temp + (r() - 0.4) * 8);
      return { date: d.toISOString().slice(0, 10), max_c: hi, min_c: round(hi - 5 - r() * 6), condition: pick(r, CONDITIONS) };
    }),
    source: "simulated",
  };
}

// ---- news -------------------------------------------------------------------

const HEADLINES: Record<Channel, [string, number][]> = {
  safety: [
    ["{c} reports lowest burglary rate in a decade", 0.45],
    ["Police investigate overnight shooting in {c}", -0.62],
    ["{c} expands community safety patrols downtown", 0.34],
    ["Residents raise concerns over rising thefts in {c}", -0.48],
    ["New street lighting rolled out across {c} neighbourhoods", 0.3],
  ],
  economy: [
    ["{c} rents ease for the third month in a row", 0.38],
    ["Housing shortage pushes {c} prices to record high", -0.52],
    ["{c} approves 12,000 new affordable homes", 0.56],
    ["Grocery inflation squeezes {c} households", -0.41],
    ["Tech hiring surge lifts wages in {c}", 0.5],
  ],
  transport: [
    ["New metro line in {c} opens ahead of schedule", 0.58],
    ["{c} transit strike disrupts morning commute", -0.55],
    ["{c} adds 40 km of protected bike lanes", 0.42],
    ["Fare increase announced for {c} public transport", -0.3],
  ],
  events: [
    ["{c} film festival draws record crowds", 0.62],
    ["Night market returns to {c} this weekend", 0.4],
    ["{c} named one of the year's best food cities", 0.7],
    ["Marathon road closures across {c} on Sunday", -0.12],
  ],
};

const OUTLETS = ["The Ledger", "Metro Wire", "City Desk", "Daily Signal", "Civic Post", "Northline"];

export function mockNews(slug: string, city: string): News {
  const r = seeded(`news:${slug}`);
  const categories = {} as News["categories"];
  const all: number[] = [];
  for (const channel of Object.keys(HEADLINES) as Channel[]) {
    const pool = [...HEADLINES[channel]].sort(() => r() - 0.5).slice(0, 2 + Math.floor(r() * 3));
    const articles: Article[] = pool.map(([t, s]) => ({
      title: t.replace("{c}", city),
      url: null,
      source: pick(r, OUTLETS),
      published: new Date(Date.now() - r() * 13 * 86_400_000).toISOString(),
      sentiment: round(s + (r() - 0.5) * 0.2, 3),
    }));
    const scores = articles.map((a) => a.sentiment);
    all.push(...scores);
    categories[channel] = { articles, sentiment: round(scores.reduce((a, b) => a + b, 0) / scores.length, 3) };
  }
  return { sentiment: round(all.reduce((a, b) => a + b, 0) / all.length, 3), article_count: all.length, categories };
}

// ---- Meridian Index ----------------------------------------------------------

export const WEIGHTS = { model: 0.7, sentiment: 0.15, weather: 0.1, purchasing_power: 0.05 } as const;

export function meridianIndex(profile: CityProfile, sentiment: number | null, comfort: number | null): IndexScore {
  const base = profile.model.score;
  const clip = (v: number) => Math.min(10, Math.max(0, v));
  const values = {
    model: base,
    sentiment: sentiment === null ? null : clip(base - 3 * sentiment),
    weather: comfort === null ? null : clip(base + 5 * (0.6 - comfort)),
    purchasing_power: clip(base + 6 * (0.5 - profile.purchasing_power)),
  };
  let total = 0;
  let weight = 0;
  for (const [k, v] of Object.entries(values)) {
    if (v === null) continue;
    total += WEIGHTS[k as keyof typeof WEIGHTS] * v;
    weight += WEIGHTS[k as keyof typeof WEIGHTS];
  }
  const score = round(total / weight);
  return {
    score,
    tier: tierFor(score),
    components: Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, { weight: WEIGHTS[k as keyof typeof WEIGHTS], value: v === null ? null : round(v, 2) }]),
    ) as IndexScore["components"],
  };
}

// ---- household --------------------------------------------------------------

/** Mirrors backend/app/domain/household.py so mock and live modes agree. */
export function household(profile: CityProfile, h: HouseholdInputs): Household {
  const p = profile.prices;
  const b = profile.breakdown;
  const bedrooms = 1 + Math.ceil(h.kids / 2);
  const underSix = Math.min(h.young_kids ?? Math.ceil(h.kids / 2), h.kids);
  const earners = Math.min(h.earners ?? Math.min(h.adults, 2), h.adults);
  const downPayment = h.down_payment ?? 0.2;
  const years = h.mortgage_years ?? 25;

  let home: number;
  let purchase: Household["purchase"] = null;
  if (h.housing === "buy") {
    const value = p[`sqm_buy_${h.area}`] * (45 + 20 * (bedrooms - 1));
    const r = Math.max(p.interest_rate ?? 5, 0.1) / 100 / 12;
    const mortgage = (value * (1 - downPayment) * r) / (1 - (1 + r) ** -(years * 12));
    home = mortgage + (value * 0.01) / 12;
    purchase = { price: Math.round(value), down_payment: Math.round(value * downPayment) };
  } else {
    const one = p[`apt1_${h.area}`];
    const three = p[`apt3_${h.area}`];
    home = one + ((three - one) * (bedrooms - 1)) / 2;
  }

  const pass = p.monthly_pass ?? b.transport;
  const car = p.car_price / 96 + p.gasoline * 70 + (p.car_price * 0.04) / 12;
  const lines: Record<string, number> = {
    housing: home,
    groceries: b.groceries * (1 + 0.5 * (h.adults - 1) + 0.3 * h.kids),
    dining: b.dining * (h.adults + 0.4 * h.kids),
    transport: Math.max(h.adults - h.cars, 0) * pass + Math.max(b.transport - pass, 0) * h.adults + h.cars * car,
    utilities: b.utilities * (1 + 0.25 * (bedrooms - 1)),
    lifestyle: b.lifestyle * (h.adults + 0.5 * h.kids),
    childcare: underSix * p.pre_school,
  };
  const total = Object.values(lines).reduce((a, v) => a + v, 0);
  for (const k in lines) lines[k] = Math.round(lines[k]);
  const income = profile.salary * earners;
  return {
    inputs: { ...h, young_kids: underSix, earners, down_payment: downPayment, mortgage_years: years },
    lines,
    total: Math.round(total),
    range: [Math.round(total * 0.88), Math.round(total * 1.18)],
    local_income: Math.round(income),
    income_share: income ? Math.round((total / income) * 100) / 100 : null,
    bedrooms,
    purchase,
    currency: "USD",
  };
}

// ---- chat -------------------------------------------------------------------

const WORDS: Record<string, number> = { no: 0, zero: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4 };

function count(text: string, noun: string) {
  const m = text.match(new RegExp(`\\b(\\d+|${Object.keys(WORDS).join("|")})\\s+(?:\\w+\\s+)?${noun}`));
  if (!m) return undefined;
  return /\d/.test(m[1]) ? Number(m[1]) : WORDS[m[1]];
}

export function parseHousehold(text: string): Partial<HouseholdInputs> {
  const t = text.toLowerCase();
  const out: Partial<HouseholdInputs> = {};
  const kids = count(t, "(?:kids?|children|child|sons?|daughters?)");
  const cars = count(t, "cars?");
  if (kids !== undefined) out.kids = Math.min(kids, 6);
  if (cars !== undefined) out.cars = Math.min(cars, 3);
  if (/\b(wife|husband|partner|spouse|couple|we are|we're|2 adults|two adults)\b/.test(t)) out.adults = 2;
  if (/\b(buy|buying|purchase|mortgage)\b/.test(t)) out.housing = "buy";
  else if (/\b(rent|renting|lease)\b/.test(t)) out.housing = "rent";
  if (/\b(suburbs?|suburban|outskirts|outside)\b/.test(t)) out.area = "outside";
  else if (/\b(downtown|centre|center|central)\b/.test(t)) out.area = "centre";
  return out;
}

export function findCities(text: string, cities: CitySummary[]) {
  const t = text.toLowerCase();
  return cities.filter((c) => new RegExp(`\\b${c.city.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(t));
}

export function chatReply(
  message: string,
  snap: (CityProfile & { index: IndexScore; weather: Weather | null }) | null,
  hh: Household | null,
  compare: (CityProfile & { index: IndexScore }) | null,
): string {
  if (!snap) {
    return "Which city are you weighing up? Name it — and tell me who's moving, whether you'll rent or buy, and if you need a car.";
  }
  const top = snap.model.contributions.filter((d) => d.value > 0).slice(0, 2).map((d) => d.label.toLowerCase());
  const lines = [
    `**${snap.city}** reads **${snap.index.score.toFixed(1)}** on the Meridian Index — #${snap.rank} of ${snap.of} cities by cost.`,
    `One adult needs about **$${snap.monthly.toLocaleString()}/mo**${top.length ? `, mostly ${top.join(" and ")}` : ""}.`,
  ];
  if (hh) {
    const i = hh.inputs;
    const who = [`${i.adults} adult${i.adults > 1 ? "s" : ""}`];
    if (i.kids) who.push(`${i.kids} kid${i.kids > 1 ? "s" : ""}`);
    if (i.cars) who.push(`${i.cars} car${i.cars > 1 ? "s" : ""}`);
    lines.push(
      `For ${who.join(", ")}, ${i.housing === "buy" ? "buying" : "renting"} ${i.area === "centre" ? "downtown" : "in the suburbs"}: **$${hh.range[0].toLocaleString()}–$${hh.range[1].toLocaleString()}/mo**` +
        (hh.income_share ? ` — about ${Math.round(hh.income_share * 100)}% of local take-home pay.` : "."),
    );
  }
  if (compare) {
    const diff = snap.monthly - compare.monthly;
    lines.push(
      `Against **${compare.city}** (${compare.index.score.toFixed(1)}), ${snap.city} runs **$${Math.abs(diff).toLocaleString()}/mo ${diff > 0 ? "higher" : "lower"}** for one adult.`,
    );
  }
  if (/weather|climate|cold|hot/i.test(message) && snap.weather) {
    lines.push(`Right now: ${Math.round(snap.weather.temp_c)}°C, ${snap.weather.condition.toLowerCase()}, comfort ${Math.round(snap.weather.comfort * 100)}/100.`);
  }
  if (/cheap|save|afford|budget/i.test(message)) {
    const biggest = Object.entries(snap.breakdown).sort((a, b) => b[1] - a[1])[0];
    lines.push(`Biggest lever: ${CATEGORY_LABEL[biggest[0]].toLowerCase()} at $${biggest[1].toLocaleString()}/mo — living outside the centre usually trims it 15–30%.`);
  }
  return lines.join("\n\n");
}

// ---- currency (simulated rates; live mode uses daily ECB rates) -----------------

export const SIM_RATES: Record<string, number> = {
  USD: 1, CAD: 1.37, EUR: 0.92, GBP: 0.78, AUD: 1.5, INR: 83.5, JPY: 149, CHF: 0.88, MXN: 18.2, SGD: 1.34,
};

export const rateFor = (currency: string) => SIM_RATES[currency] ?? 1;
const conv = (v: number, k: number) => Math.round(v * k);

export function convertSummary<T extends CitySummary & Partial<BudgetMatch>>(c: T, k: number): T {
  if (k === 1) return c;
  const out = { ...c, monthly: conv(c.monthly, k), salary: conv(c.salary, k) };
  if (c.household_total != null) out.household_total = conv(c.household_total, k);
  if (c.headroom != null) out.headroom = conv(c.headroom, k);
  return out;
}

export function convertProfile(p: CityProfile, currency: string): CityProfile {
  const k = rateFor(currency);
  if (k === 1) return { ...p, currency: "USD" };
  return {
    ...p,
    salary: conv(p.salary, k),
    monthly: conv(p.monthly, k),
    breakdown: Object.fromEntries(Object.entries(p.breakdown).map(([c, v]) => [c, conv(v, k)])) as CityProfile["breakdown"],
    prices: Object.fromEntries(Object.entries(p.prices).map(([f, v]) => [f, f === "interest_rate" ? v : Math.round(v * k * 100) / 100])),
    currency,
  };
}

export function convertHousehold(h: Household, currency: string): Household {
  const k = rateFor(currency);
  if (k === 1) return { ...h, currency: "USD" };
  return {
    ...h,
    lines: Object.fromEntries(Object.entries(h.lines).map(([n, v]) => [n, conv(v, k)])),
    total: conv(h.total, k),
    range: [conv(h.range[0], k), conv(h.range[1], k)],
    local_income: conv(h.local_income, k),
    purchase: h.purchase ? { price: conv(h.purchase.price, k), down_payment: conv(h.purchase.down_payment, k) } : h.purchase,
    currency,
  };
}

// ---- discovery (mirrors backend/app/domain/discovery.py) -------------------------

const FEATURES = [
  "rent_index", "price_to_income", "grocery_index", "restaurant_index",
  "transport_index", "utilities_index", "lifestyle_index", "purchasing_power",
];

export function summarize(p: CityProfile): CitySummary {
  const score = Math.round(p.model.score * 10) / 10;
  return { name: p.name, slug: p.slug, city: p.city, country: p.country, score, tier: tierFor(p.model.score), monthly: p.monthly, salary: p.salary };
}

const featureVector = (p: CityProfile) => {
  const byName = Object.fromEntries(p.model.contributions.map((c) => [c.feature, c.index]));
  return FEATURES.map((f) => byName[f] ?? 0);
};

export function similar(target: CityProfile, all: CityProfile[], k: number, cheaper: boolean): SimilarCity[] {
  const v = featureVector(target);
  return all
    .filter((p) => p.slug !== target.slug && (!cheaper || p.model.score < target.model.score))
    .map((p) => {
      const d = Math.hypot(...featureVector(p).map((x, i) => x - v[i]));
      return { ...summarize(p), similarity: round(1 - d / Math.sqrt(FEATURES.length), 3) };
    })
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, k);
}

export function budgetFit(all: CityProfile[], h: HouseholdInputs, budget?: number, income?: number, limit = 20): BudgetMatch[] {
  const rows: BudgetMatch[] = [];
  for (const p of all) {
    const est = household(p, h);
    const row: BudgetMatch = { ...summarize(p), household_total: est.total, income_share: est.income_share };
    if (budget !== undefined) {
      if (est.total > budget) continue;
      row.headroom = Math.round(budget - est.total);
    } else if (income !== undefined) {
      if (est.total > income * 0.7) continue;
      row.savings_rate = round(1 - est.total / income, 3);
    }
    rows.push(row);
  }
  if (budget !== undefined) rows.sort((a, b) => b.headroom! - a.headroom!);
  else if (income !== undefined) rows.sort((a, b) => b.savings_rate! - a.savings_rate!);
  else rows.sort((a, b) => (a.income_share ?? 99) - (b.income_share ?? 99));
  return rows.slice(0, limit);
}

// ---- countries (mirrors discovery.countries) ------------------------------------

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function countries(cities: CitySummary[]): CountrySummary[] {
  const groups = new Map<string, CitySummary[]>();
  for (const c of cities) groups.set(c.country, [...(groups.get(c.country) ?? []), c]);
  return [...groups.entries()]
    .map(([country, rows]) => {
      const sorted = [...rows].sort((a, b) => a.score - b.score);
      return {
        country,
        cities: rows.length,
        median_score: round(median(rows.map((r) => r.score)), 1),
        median_monthly: Math.round(median(rows.map((r) => r.monthly))),
        median_salary: Math.round(median(rows.map((r) => r.salary))),
        cheapest: sorted[0].slug,
        priciest: sorted[sorted.length - 1].slug,
      };
    })
    .sort((a, b) => b.median_score - a.median_score);
}

// ---- salary equivalence (mirrors backend/app/domain/equivalence.py) -------------

export function salaryEquivalent(origin: CityProfile, destination: CityProfile, h: HouseholdInputs, salary: number): SalaryEquivalent {
  const a = household(origin, h);
  const b = household(destination, h);
  const sameLifestyle = salary - a.total + b.total;
  return {
    origin: { name: origin.name, slug: origin.slug, household_total: a.total },
    destination: { name: destination.name, slug: destination.slug, household_total: b.total },
    salary: Math.round(salary),
    leftover: Math.round(salary - a.total),
    same_lifestyle: Math.round(sameLifestyle),
    same_savings_rate: a.total ? Math.round((salary * b.total) / a.total) : null,
    cost_ratio: a.total ? round(b.total / a.total, 3) : null,
    destination_local_income: b.local_income,
    vs_local_income: b.local_income ? round(sameLifestyle / b.local_income, 2) : null,
    lines: Object.fromEntries(Object.keys(a.lines).map((k) => [k, { origin: a.lines[k], destination: b.lines[k] }])),
  };
}

export function convertEquivalent(e: SalaryEquivalent, currency: string): SalaryEquivalent {
  const k = rateFor(currency);
  if (k === 1) return { ...e, currency: "USD" };
  const c = (v: number) => conv(v, k);
  return {
    ...e,
    salary: c(e.salary),
    leftover: c(e.leftover),
    same_lifestyle: c(e.same_lifestyle),
    same_savings_rate: e.same_savings_rate === null ? null : c(e.same_savings_rate),
    destination_local_income: c(e.destination_local_income),
    origin: { ...e.origin, household_total: c(e.origin.household_total) },
    destination: { ...e.destination, household_total: c(e.destination.household_total) },
    lines: Object.fromEntries(Object.entries(e.lines).map(([n, p]) => [n, { origin: c(p.origin), destination: c(p.destination) }])),
    currency,
  };
}

export type { ChatResponse };
