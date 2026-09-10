"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Tunnel } from "@/gl/Tunnel";
import { Constellation } from "@/components/atlas/Constellation";
import { HouseholdControls } from "@/components/HouseholdControls";
import { Panel, Skeleton } from "@/components/Panel";
import { data } from "@/lib/data";
import { TIER, pad } from "@/lib/format";
import { useCities, useMoney } from "@/lib/hooks";
import { DEFAULT_HOUSEHOLD, setPrefs, usePrefs } from "@/lib/prefs";
import type { BudgetMatch } from "@/lib/types";

type Mode = "budget" | "income" | "share";

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: "budget", label: "Monthly budget", hint: "Cities where your household's costs fit under this amount" },
  { id: "income", label: "Take-home income", hint: "Cities where costs stay under 70% of what you earn" },
  { id: "share", label: "Local salaries", hint: "Cities where local pay covers your household most easily" },
];

export default function DiscoverPage() {
  const money = useMoney();
  const { currency, household } = usePrefs();
  const { cities } = useCities();
  const [mode, setMode] = useState<Mode>("budget");
  const [amount, setAmount] = useState(3000);
  const [results, setResults] = useState<BudgetMatch[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true);
    const timer = setTimeout(() => {
      data
        .discover({
          household,
          budget: mode === "budget" ? amount : undefined,
          income: mode === "income" ? amount : undefined,
          limit: 160,
        })
        .then((r) => live && (setResults(r), setError(null)))
        .catch((e: Error) => live && setError(e.message))
        .finally(() => live && setLoading(false));
    }, 250); // debounce typing
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [household, mode, amount, currency]);

  const highlight = useMemo(() => (results ? new Set(results.map((r) => r.slug)) : undefined), [results]);
  const top = results?.slice(0, 30) ?? [];

  return (
    <>
      <Tunnel mode="drift" intensity={0.3} />
      <main className="mx-auto max-w-7xl px-5 pt-28 pb-40 sm:px-8">
        <p className="hud rise">Discover</p>
        <h1 className="rise glow-text mt-4 text-5xl font-medium tracking-tight sm:text-7xl" style={{ animationDelay: "80ms" }}>
          Where can we afford?
        </h1>
        <p className="rise mt-4 max-w-xl text-lg text-ice/80" style={{ animationDelay: "160ms" }}>
          Describe your household once. Meridian prices it in all 160 cities and shows where it fits.
        </p>

        <div className="mt-12 grid gap-5 lg:grid-cols-[22rem_1fr]">
          <div className="space-y-5">
            <Panel index="01" label="Your household">
              <HouseholdControls
                value={household}
                onChange={(h) => setPrefs({ household: h })}
                onReset={() => setPrefs({ household: DEFAULT_HOUSEHOLD })}
              />
            </Panel>

            <Panel index="02" label="Measure against">
              <div className="space-y-1" role="radiogroup" aria-label="Affordability measure">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    role="radio"
                    aria-checked={mode === m.id}
                    onClick={() => setMode(m.id)}
                    className={clsx(
                      "block w-full border-l-2 px-3 py-2 text-left transition",
                      mode === m.id ? "border-pulse bg-pulse/10" : "border-transparent hover:bg-pulse/5",
                    )}
                  >
                    <span className={clsx("text-sm", mode === m.id ? "text-ice" : "text-haze")}>{m.label}</span>
                    <span className="block text-xs text-dim">{m.hint}</span>
                  </button>
                ))}
              </div>

              {mode !== "share" && (
                <label className="mt-5 block">
                  <span className="hud">{mode === "budget" ? "Budget per month" : "Take-home per month"}</span>
                  <div className="mt-2 flex items-center gap-2 border-b border-edge pb-2 focus-within:border-pulse">
                    <span className="font-mono text-haze">{currency}</span>
                    <input
                      type="number"
                      min={100}
                      step={100}
                      value={amount}
                      onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                      className="w-full bg-transparent text-3xl font-medium text-ice tabular-nums outline-none"
                      aria-label="Amount"
                    />
                  </div>
                </label>
              )}
            </Panel>
          </div>

          <div className="space-y-5">
            <Panel label="Matches" aside={results ? `${results.length} of 160 cities` : "…"}>
              {cities ? (
                <div className={clsx("transition-opacity", loading && "opacity-60")}>
                  <Constellation cities={cities} highlight={highlight} />
                </div>
              ) : (
                <Skeleton className="h-[360px]" />
              )}
            </Panel>

            <Panel label="Ranked" aside={mode === "budget" ? "most room left" : mode === "income" ? "highest savings rate" : "lowest share of local pay"}>
              {error && <p className="text-sm text-high">{error}</p>}
              {!results && !error && <Skeleton className="h-64" />}
              {results && results.length === 0 && (
                <p className="py-8 text-center text-haze">
                  No city fits this household {mode === "budget" ? `under ${money(amount)}` : `on ${money(amount)}`}. Try a bigger
                  number or fewer cars.
                </p>
              )}
              {top.length > 0 && (
                <ol className={clsx("transition-opacity", loading && "opacity-60")}>
                  {top.map((c, i) => (
                    <li key={c.slug}>
                      <Link
                        href={`/city/${c.slug}`}
                        className="group grid grid-cols-[2.5rem_1fr_auto] items-center gap-4 border-b border-edge/60 py-3 transition hover:bg-pulse/5 sm:grid-cols-[2.5rem_1fr_7rem_7rem]"
                      >
                        <span className="font-mono text-xs text-dim">{pad(i + 1)}</span>
                        <span className="truncate transition group-hover:translate-x-1 group-hover:text-glow">
                          {c.city} <span className="text-dim">· {c.country}</span>
                          <span className="ml-2 font-mono text-xs" style={{ color: TIER[c.tier].color }}>
                            {c.score.toFixed(1)}
                          </span>
                        </span>
                        <span className="text-right tabular-nums">{money(c.household_total)}</span>
                        <span className="hidden text-right font-mono text-sm text-low tabular-nums sm:block">
                          {c.headroom != null && `+${money(c.headroom)}`}
                          {c.savings_rate != null && `${Math.round(c.savings_rate * 100)}% saved`}
                          {mode === "share" && c.income_share != null && (
                            <span className={c.income_share > 1 ? "text-high" : "text-low"}>{Math.round(c.income_share * 100)}% of pay</span>
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
              {results && results.length > top.length && (
                <p className="hud mt-4 text-center">+ {results.length - top.length} more highlighted on the map</p>
              )}
            </Panel>
          </div>
        </div>
      </main>
    </>
  );
}
