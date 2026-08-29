/**
 * Single data access layer. NEXT_PUBLIC_DATA_SOURCE=mock runs entirely in the browser
 * against /public/mock; =api talks to the FastAPI backend with the same shapes.
 */

import * as sim from "./mock";
import type {
  ChatResponse,
  CityProfile,
  CitySnapshot,
  CitySummary,
  Household,
  HouseholdInputs,
  ModelInfo,
} from "./types";

export const DATA_SOURCE = process.env.NEXT_PUBLIC_DATA_SOURCE === "api" ? "api" : "mock";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const latency = (ms = 350) => new Promise((r) => setTimeout(r, ms + Math.random() * 250));

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
}

const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// ---- mock implementation -----------------------------------------------------

let citiesCache: Promise<CitySummary[]> | null = null;
const profileCache = new Map<string, Promise<CityProfile>>();

const mock = {
  cities() {
    citiesCache ??= json<CitySummary[]>("/mock/cities.json");
    return citiesCache;
  },

  async resolve(query: string): Promise<CityProfile> {
    const cities = await mock.cities();
    const q = slugify(decodeURIComponent(query));
    const hit = cities.find((c) => c.slug === q) ?? cities.find((c) => c.slug.startsWith(q + "-") || slugify(c.city) === q);
    if (!hit) throw new Error(`"${decodeURIComponent(query)}" isn't charted yet. Live mode can estimate it with Gemini.`);
    if (!profileCache.has(hit.slug)) profileCache.set(hit.slug, json<CityProfile>(`/mock/city/${hit.slug}.json`));
    return profileCache.get(hit.slug)!;
  },

  async city(query: string): Promise<CitySnapshot> {
    const [profile] = await Promise.all([mock.resolve(query), latency(600)]);
    const weather = sim.mockWeather(profile.slug);
    const news = sim.mockNews(profile.slug, profile.city);
    return { ...profile, weather, news, index: sim.meridianIndex(profile, news.sentiment, weather.comfort) };
  },

  async household(query: string, inputs: HouseholdInputs): Promise<Household> {
    const profile = await mock.resolve(query);
    await latency(120);
    return sim.household(profile, inputs);
  },

  async model(): Promise<ModelInfo> {
    return json<ModelInfo>("/mock/model.json");
  },

  memory: new Map<string, { city: string | null; household: Partial<HouseholdInputs> }>(),

  async chat(session: string, message: string, city?: string): Promise<ChatResponse> {
    const cities = await mock.cities();
    const state = mock.memory.get(session) ?? { city: null, household: {} };
    const mentioned = sim.findCities(message, cities);
    const comparing = /\b(compare|vs\.?|versus|than)\b/i.test(message);

    let target = city ?? state.city;
    let compareName: string | null = null;
    if (mentioned.length) {
      if (city && comparing && mentioned[0].name !== city) compareName = mentioned[0].name;
      else {
        target = mentioned[0].name;
        if (mentioned[1]) compareName = mentioned[1].name;
      }
    }

    state.household = { ...state.household, ...sim.parseHousehold(message) };
    const snap = target ? await mock.city(target).catch(() => null) : null;
    const cmp = compareName ? await mock.city(compareName).catch(() => null) : null;
    const hh =
      snap && Object.keys(state.household).length
        ? sim.household(snap, { adults: 1, kids: 0, cars: 0, housing: "rent", area: "centre", ...state.household })
        : null;

    state.city = snap?.name ?? state.city;
    mock.memory.set(session, state);
    await latency(500);
    return { reply: sim.chatReply(message, snap, hh, cmp), city: snap?.name ?? null, slug: snap?.slug ?? null, household: hh };
  },
};

// ---- live implementation -----------------------------------------------------

const live = {
  cities: () => json<CitySummary[]>(`${API_URL}/api/cities`),
  city: (q: string) => json<CitySnapshot>(`${API_URL}/api/city/${encodeURIComponent(q)}`),
  household: (q: string, h: HouseholdInputs) =>
    json<Household>(
      `${API_URL}/api/city/${encodeURIComponent(q)}/household?${new URLSearchParams(Object.entries(h).map(([k, v]) => [k, String(v)]))}`,
    ),
  model: () => json<ModelInfo>(`${API_URL}/api/model`),
  async chat(session_id: string, message: string, city?: string): Promise<ChatResponse> {
    const res = await fetch(`${API_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id, message, city }),
    });
    if (!res.ok) throw new Error("The guide is offline");
    return res.json();
  },
};

export const data = {
  cities: () => (DATA_SOURCE === "api" ? live.cities() : mock.cities()),
  city: (q: string) => (DATA_SOURCE === "api" ? live.city(q) : mock.city(q)),
  household: (q: string, h: HouseholdInputs) => (DATA_SOURCE === "api" ? live.household(q, h) : mock.household(q, h)),
  model: () => (DATA_SOURCE === "api" ? live.model() : mock.model()),
  chat: (s: string, m: string, c?: string) => (DATA_SOURCE === "api" ? live.chat(s, m, c) : mock.chat(s, m, c)),
};
