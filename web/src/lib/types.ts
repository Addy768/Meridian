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
  salary: number;
}

export interface CountrySummary {
  country: string;
  cities: number;
  median_score: number;
  median_monthly: number;
  median_salary: number;
  cheapest: string;
  priciest: string;
}

export interface SimilarCity extends CitySummary {
  similarity: number;
}

export interface BudgetMatch extends CitySummary {
  household_total: number;
  income_share: number | null;
  headroom?: number | null;
  savings_rate?: number | null;
}

export interface Contribution {
  feature: string;
  label: string;
  value: number;
  index: number;
}

export interface CityProfile {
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
  prices: Record<string, number>;
  currency?: string;
  model: {
    score: number;
    tier: Tier;
    tier_probabilities: Record<Tier, number>;
    baseline: number;
    contributions: Contribution[];
  };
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
  comfort_now?: number | null;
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

export type Channel = "safety" | "economy" | "transport" | "events";

export interface News {
  sentiment: number | null;
  confidence?: number;
  article_count: number;
  categories: Record<Channel, { articles: Article[]; sentiment: number | null }>;
}

export type SignalKey = "model" | "sentiment" | "weather" | "purchasing_power";

export interface IndexScore {
  score: number;
  tier: Tier;
  components: Record<SignalKey, { weight: number; value: number | null }>;
}

export interface CitySnapshot extends CityProfile {
  weather: Weather | null;
  news: News | null;
  index: IndexScore;
}

export interface HouseholdInputs {
  adults: number;
  kids: number;
  cars: number;
  housing: "rent" | "buy";
  area: "centre" | "outside";
  young_kids?: number | null;
  earners?: number | null;
  down_payment?: number;
  mortgage_years?: number;
}

export interface Household {
  inputs: HouseholdInputs;
  lines: Record<string, number>;
  total: number;
  range: [number, number];
  local_income: number;
  income_share: number | null;
  bedrooms: number;
  purchase?: { price: number; down_payment: number } | null;
  currency?: string;
}

export interface SalaryEquivalent {
  origin: { name: string; slug: string; household_total: number };
  destination: { name: string; slug: string; household_total: number };
  salary: number;
  leftover: number;
  same_lifestyle: number;
  same_savings_rate: number | null;
  cost_ratio: number | null;
  destination_local_income: number;
  vs_local_income: number | null;
  lines: Record<string, { origin: number; destination: number }>;
  currency?: string;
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
