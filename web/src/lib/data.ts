/**
 * Single data access layer.
 *
 * NEXT_PUBLIC_DATA_SOURCE=api  → the FastAPI backend (default for deployments)
 * NEXT_PUBLIC_DATA_SOURCE=mock → runs in the browser against /public/mock, mirroring the
 *                                API's shapes and maths so the UI can be built offline.
 *
 * Every call reads the viewer's currency from prefs; money comes back already converted.
 */

import * as sim from "./mock";
import { getPrefs, setPrefs } from "./prefs";
import { notify } from "./toast";
import type {
  BudgetMatch,
  ChatResponse,
  CityProfile,
  CitySnapshot,
  CitySummary,
  CountrySummary,
  Household,
  HouseholdInputs,
  ModelInfo,
  SalaryEquivalent,
  SimilarCity,
} from "./types";

export const DATA_SOURCE = process.env.NEXT_PUBLIC_DATA_SOURCE === "mock" ? "mock" : "api";
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

export interface DiscoverQuery {
  household: HouseholdInputs;
  budget?: number;
  income?: number;
  limit?: number;
}

const latency = (ms = 350) => new Promise((r) => setTimeout(r, ms + Math.random() * 250));

const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const query = (params: Record<string, unknown>) =>
  new URLSearchParams(
    Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([k, v]) => [k, String(v)]),
  ).toString();

// ---- live -------------------------------------------------------------------

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new ApiError("Can't reach the Meridian API. Check that the backend is running.", 0, "offline");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail = typeof body.detail === "string" ? body.detail : `Request failed (${res.status})`;
    throw new ApiError(detail, res.status, body.code ?? "error");
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

const live = {
  currencies: () => request<string[]>("/api/currencies"),
  cities: (currency: string) => request<CitySummary[]>(`/api/cities?${query({ currency })}`),
  countries: (currency: string) => request<CountrySummary[]>(`/api/countries?${query({ currency })}`),
  city: (q: string, currency: string) => request<CitySnapshot>(`/api/city/${encodeURIComponent(q)}?${query({ currency })}`),
  household: (q: string, h: HouseholdInputs, currency: string) =>
    request<Household>(`/api/city/${encodeURIComponent(q)}/household?${query({ ...h, currency })}`),
  similar: (q: string, cheaper: boolean, currency: string) =>
    request<SimilarCity[]>(`/api/city/${encodeURIComponent(q)}/similar?${query({ k: 6, cheaper, currency })}`),
  discover: (d: DiscoverQuery, currency: string) =>
    request<BudgetMatch[]>(`/api/discover?${query({ ...d.household, budget: d.budget, income: d.income, limit: d.limit, currency })}`),
  equivalent: (from: string, to: string, h: HouseholdInputs, salary: number, currency: string) =>
    request<SalaryEquivalent>(`/api/equivalent?${query({ from, to, salary, ...h, currency })}`),
  model: () => request<ModelInfo>("/api/model"),
  chat: (session_id: string, message: string, city?: string) =>
    request<ChatResponse>("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id, message, city }),
    }),
  resetChat: (session_id: string) => request<void>(`/api/chat/${encodeURIComponent(session_id)}`, { method: "DELETE" }),
};

// ---- mock -------------------------------------------------------------------

const memo = new Map<string, Promise<unknown>>();
function once<T>(key: string, fn: () => Promise<T>): Promise<T> {
  if (!memo.has(key)) memo.set(key, fn());
  return memo.get(key) as Promise<T>;
}

async function staticJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) throw new ApiError(`Missing mock data at ${path}`, res.status, "not_found");
  return res.json();
}

const mock = {
  summaries: () => once("cities", () => staticJson<CitySummary[]>("/mock/cities.json")),
  profiles: () => once("profiles", () => staticJson<CityProfile[]>("/mock/profiles.json")),

  async resolve(q: string): Promise<CityProfile> {
    const cities = await mock.summaries();
    const s = slugify(decodeURIComponent(q));
    const hit = cities.find((c) => c.slug === s) ?? cities.find((c) => c.slug.startsWith(s + "-") || slugify(c.city) === s);
    if (!hit) throw new ApiError(`'${decodeURIComponent(q)}' isn't in the atlas.`, 404, "not_found");
    return once(`city:${hit.slug}`, () => staticJson<CityProfile>(`/mock/city/${hit.slug}.json`));
  },

  async currencies() {
    return Object.keys(sim.SIM_RATES).sort();
  },

  async cities(currency: string) {
    const rate = sim.rateFor(currency);
    return (await mock.summaries()).map((c) => sim.convertSummary(c, rate));
  },

  async countries(currency: string) {
    return sim.countries(await mock.cities(currency));
  },

  async city(q: string, currency: string): Promise<CitySnapshot> {
    const [profile] = await Promise.all([mock.resolve(q), latency(600)]);
    const weather = sim.mockWeather(profile.slug);
    const news = sim.mockNews(profile.slug, profile.city);
    const index = sim.meridianIndex(profile, news.sentiment, weather.comfort);
    return { ...sim.convertProfile(profile, currency), weather, news, index };
  },

  async household(q: string, h: HouseholdInputs, currency: string) {
    const profile = await mock.resolve(q);
    await latency(100);
    return sim.convertHousehold(sim.household(profile, h), currency);
  },

  async similar(q: string, cheaper: boolean, currency: string) {
    const [profile, all] = await Promise.all([mock.resolve(q), mock.profiles()]);
    const rate = sim.rateFor(currency);
    return sim.similar(profile, all, 6, cheaper).map((c) => ({ ...sim.convertSummary(c, rate), similarity: c.similarity }));
  },

  async discover(d: DiscoverQuery, currency: string) {
    const rate = sim.rateFor(currency);
    const toUsd = (v?: number) => (v === undefined ? undefined : v / rate);
    const rows = sim.budgetFit(await mock.profiles(), d.household, toUsd(d.budget), toUsd(d.income), d.limit ?? 20);
    await latency(250);
    return rows.map((r) => sim.convertSummary(r, rate) as BudgetMatch);
  },

  async equivalent(from: string, to: string, h: HouseholdInputs, salary: number, currency: string) {
    const [a, b] = await Promise.all([mock.resolve(from), mock.resolve(to)]);
    await latency(120);
    return sim.convertEquivalent(sim.salaryEquivalent(a, b, h, salary / sim.rateFor(currency)), currency);
  },

  model: () => staticJson<ModelInfo>("/mock/model.json"),

  sessions: new Map<string, { city: string | null; household: Partial<HouseholdInputs> }>(),

  async chat(session: string, message: string, city?: string): Promise<ChatResponse> {
    const cities = await mock.summaries();
    const state = mock.sessions.get(session) ?? { city: null, household: {} };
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
    const snap = target ? await mock.city(target, "USD").catch(() => null) : null;
    const cmp = compareName ? await mock.city(compareName, "USD").catch(() => null) : null;
    const hh = snap && Object.keys(state.household).length ? sim.household(snap, { ...getPrefs().household, ...state.household }) : null;

    state.city = snap?.name ?? state.city;
    mock.sessions.set(session, state);
    await latency(500);
    return { reply: sim.chatReply(message, snap, hh, cmp), city: snap?.name ?? null, slug: snap?.slug ?? null, household: hh };
  },

  async resetChat(session: string) {
    mock.sessions.delete(session);
  },
};

// ---- public -----------------------------------------------------------------

const cur = () => getPrefs().currency;
const api = DATA_SOURCE === "api";

/** If exchange rates are down, switch the viewer to USD (which never needs rates) and retry once. */
async function withCurrency<T>(currency: string, call: (currency: string) => Promise<T>): Promise<T> {
  try {
    return await call(currency);
  } catch (e) {
    if (e instanceof ApiError && e.code === "fx_unavailable" && currency !== "USD") {
      notify(`Exchange rates are unavailable right now, so prices are shown in USD.`, "warn");
      setPrefs({ currency: "USD" });
      return call("USD");
    }
    throw e;
  }
}

export const data = {
  currencies: () => (api ? live.currencies() : mock.currencies()),
  cities: (currency = cur()) => withCurrency(currency, (c) => (api ? live.cities(c) : mock.cities(c))),
  countries: (currency = cur()) => withCurrency(currency, (c) => (api ? live.countries(c) : mock.countries(c))),
  city: (q: string, currency = cur()) => withCurrency(currency, (c) => (api ? live.city(q, c) : mock.city(q, c))),
  household: (q: string, h: HouseholdInputs, currency = cur()) =>
    withCurrency(currency, (c) => (api ? live.household(q, h, c) : mock.household(q, h, c))),
  similar: (q: string, cheaper = false, currency = cur()) =>
    withCurrency(currency, (c) => (api ? live.similar(q, cheaper, c) : mock.similar(q, cheaper, c))),
  discover: (d: DiscoverQuery, currency = cur()) => withCurrency(currency, (c) => (api ? live.discover(d, c) : mock.discover(d, c))),
  equivalent: (from: string, to: string, h: HouseholdInputs, salary: number, currency = cur()) =>
    withCurrency(currency, (c) => (api ? live.equivalent(from, to, h, salary, c) : mock.equivalent(from, to, h, salary, c))),
  model: () => (api ? live.model() : mock.model()),
  chat: (session: string, message: string, city?: string) => (api ? live.chat(session, message, city) : mock.chat(session, message, city)),
  resetChat: (session: string) => (api ? live.resetChat(session) : mock.resetChat(session)),
};
