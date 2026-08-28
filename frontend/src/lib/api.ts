export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Tier = "Low" | "Medium" | "High";

export const CATEGORIES = ["housing", "groceries", "dining", "transport", "utilities", "lifestyle"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface CitySummary {
  name: string;
  slug: string;
  city: string;
  country: string;
  score: number;
  tier: Tier;
  monthly: number;
}

export interface Contribution {
  feature: string;
  label: string;
  value: number;
  index: number;
}

export interface Weather {
  temp_c: number;
  feels_like_c: number;
  humidity: number;
  wind_kph: number;
  precip_mm: number;
  condition: string;
  aqi: number | null;
  comfort: number;
  forecast: { date: string; max_c: number; min_c: number; condition: string }[];
  source: string;
}

export interface Article {
  title: string;
  url: string | null;
  source: string;
  published: string | null;
  sentiment: number;
}

export interface News {
  sentiment: number | null;
  article_count: number;
  categories: Record<string, { articles: Article[]; sentiment: number | null }>;
}

export interface Component {
  weight: number;
  value: number | null;
}

export interface CitySnapshot {
  name: string;
  slug: string;
  city: string;
  country: string;
  source: "dataset" | "estimated";
  salary: number;
  breakdown: Record<Category, number>;
  monthly: number;
  rank: number;
  of: number;
  purchasing_power: number;
  model: {
    score: number;
    tier: Tier;
    tier_probabilities: Record<Tier, number>;
    baseline: number;
    contributions: Contribution[];
  };
  avoscore: {
    score: number;
    tier: Tier;
    components: Record<"model" | "sentiment" | "weather" | "purchasing_power", Component>;
  };
  weather: Weather | null;
  news: News | null;
}

export interface HouseholdInputs {
  adults: number;
  kids: number;
  cars: number;
  housing: "rent" | "buy";
  area: "centre" | "outside";
}

export interface Household {
  inputs: HouseholdInputs;
  lines: Record<string, number>;
  total: number;
  range: [number, number];
  local_income: number;
  income_share: number | null;
}

export interface ModelInfo {
  rows: number;
  regressor: { mae: number; r2: number };
  classifier: {
    accuracy: number;
    per_class: Record<Tier, { precision: number; recall: number; "f1-score": number; support: number }>;
  };
  feature_importance: Record<string, number>;
}

export interface ChatResponse {
  reply: string;
  city: string | null;
  slug: string | null;
  household: Household | null;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  cities: () => get<CitySummary[]>("/api/cities"),
  city: (slug: string) => get<CitySnapshot>(`/api/city/${encodeURIComponent(slug)}`),
  household: (slug: string, h: HouseholdInputs) =>
    get<Household>(
      `/api/city/${encodeURIComponent(slug)}/household?${new URLSearchParams(
        Object.entries(h).map(([k, v]) => [k, String(v)]),
      )}`,
    ),
  model: () => get<ModelInfo>("/api/model"),
  chat: async (session_id: string, message: string, city?: string): Promise<ChatResponse> => {
    const res = await fetch(`${API_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id, message, city }),
    });
    if (!res.ok) throw new Error("Chat request failed");
    return res.json();
  },
};

export const usd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

export const tierColor: Record<Tier, string> = {
  Low: "var(--color-low)",
  Medium: "var(--color-mid)",
  High: "var(--color-high)",
};

export const tierLabel: Record<Tier, string> = {
  Low: "Low cost",
  Medium: "Mid cost",
  High: "Expensive",
};
