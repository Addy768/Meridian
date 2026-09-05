import type { Tier } from "./types";

const formatters = new Map<string, Intl.NumberFormat>();

/** Format an amount already expressed in `currency` (the API converts server-side). */
export function money(n: number, currency = "USD") {
  if (!formatters.has(currency)) {
    formatters.set(
      currency,
      new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }),
    );
  }
  return formatters.get(currency)!.format(n);
}

export const usd = (n: number) => money(n, "USD");

export const pad = (n: number, len = 2) => String(n).padStart(len, "0");

export const TIER = {
  Low: { name: "Accessible", color: "var(--color-low)", range: "0.0 – 3.9" },
  Medium: { name: "Balanced", color: "var(--color-mid)", range: "4.0 – 7.4" },
  High: { name: "Premium", color: "var(--color-high)", range: "7.5 – 10" },
} satisfies Record<Tier, { name: string; color: string; range: string }>;

export const tierFor = (score: number): Tier => (score < 4 ? "Low" : score < 7.5 ? "Medium" : "High");

export const CATEGORY_LABEL: Record<string, string> = {
  housing: "Housing",
  groceries: "Groceries",
  dining: "Dining",
  transport: "Transport",
  utilities: "Utilities",
  lifestyle: "Lifestyle",
  childcare: "Childcare",
};

export const CHANNEL_LABEL = {
  safety: "Safety",
  economy: "Housing & economy",
  transport: "Transit",
  events: "Culture",
} as const;

export function sentimentTone(s: number | null) {
  if (s === null) return { label: "Silent", color: "var(--color-dim)" };
  if (s > 0.15) return { label: "Positive", color: "var(--color-low)" };
  if (s < -0.15) return { label: "Tense", color: "var(--color-high)" };
  return { label: "Neutral", color: "var(--color-mid)" };
}

export const ago = (iso: string | null) => {
  if (!iso) return "";
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000);
  if (h < 1) return "now";
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
};
