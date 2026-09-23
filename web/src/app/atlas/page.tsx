"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Tunnel } from "@/gl/Tunnel";
import { Panel, Skeleton } from "@/components/Panel";
import { Constellation } from "@/components/atlas/Constellation";
import { SaveButton } from "@/components/SaveButton";
import { TIER, pad } from "@/lib/format";
import { useAsync, useCities, useMoney } from "@/lib/hooks";
import { downloadCsv, toCsv } from "@/lib/csv";
import { data } from "@/lib/data";
import { usePrefs } from "@/lib/prefs";
import type { Tier } from "@/lib/types";

const SORTS = {
  "index-desc": "Index ↓",
  "index-asc": "Index ↑",
  cost: "Cost ↑",
  power: "Power ↓",
  name: "A – Z",
} as const;
type Sort = keyof typeof SORTS;

export default function AtlasPage() {
  const money = useMoney();
  const { cities, error } = useCities();
  const [view, setView] = useState<"map" | "index">("map");
  const [tiers, setTiers] = useState<Set<Tier>>(new Set(["Low", "Medium", "High"]));
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("index-desc");
  const [savedOnly, setSavedOnly] = useState(false);
  const { shortlist, currency } = usePrefs();
  const [country, setCountry] = useState("");
  const { data: countries } = useAsync(() => data.countries(currency), [currency]);
  const countryStats = countries?.find((c) => c.country === country);

  // The star map needs width; phones start on the list
  useEffect(() => {
    if (window.innerWidth < 768) setView("index");
  }, []);

  const filtered = useMemo(() => {
    if (!cities) return [];
    const n = q.trim().toLowerCase();
    const list = cities.filter(
      (c) => tiers.has(c.tier) && (!n || c.name.toLowerCase().includes(n)) && (!savedOnly || shortlist.includes(c.slug)) && (!country || c.country === country),
    );
    const by: Record<Sort, (a: (typeof list)[0], b: (typeof list)[0]) => number> = {
      "index-desc": (a, b) => b.score - a.score,
      "index-asc": (a, b) => a.score - b.score,
      cost: (a, b) => a.monthly - b.monthly,
      power: (a, b) => b.salary / b.monthly - a.salary / a.monthly,
      name: (a, b) => a.city.localeCompare(b.city),
    };
    return [...list].sort(by[sort]);
  }, [cities, tiers, q, sort, savedOnly, shortlist, country]);

  const highlight = useMemo(() => new Set(filtered.map((c) => c.slug)), [filtered]);

  const exportCsv = () => {
    const rows = filtered.map((c) => ({ ...c, power: (c.salary / c.monthly).toFixed(2) }));
    const csv = toCsv(rows, [
      ["city", "City"],
      ["country", "Country"],
      ["score", "Meridian Index"],
      ["tier", "Tier"],
      ["monthly", `Monthly cost (${currency})`],
      ["salary", `Take-home (${currency})`],
      ["power", "Purchasing power"],
    ]);
    downloadCsv(`meridian-atlas-${currency.toLowerCase()}.csv`, csv);
  };

  const toggleTier = (t: Tier) =>
    setTiers((s) => {
      const next = new Set(s);
      if (next.has(t) && next.size > 1) next.delete(t);
      else next.add(t);
      return next;
    });

  return (
    <>
      <Tunnel mode="drift" intensity={0.3} />
      <main className="mx-auto max-w-7xl px-5 pt-28 pb-40 sm:px-8">
        <p className="hud rise">Atlas · {cities?.length ?? "…"} cities</p>
        <h1 className="rise glow-text mt-4 text-5xl font-medium tracking-tight sm:text-7xl" style={{ animationDelay: "80ms" }}>
          The atlas
        </h1>
        <p className="rise mt-4 max-w-xl text-lg text-ice/80" style={{ animationDelay: "160ms" }}>
          Every charted city by what it costs and how far local pay stretches. Hover a star, click to enter.
        </p>

        {/* controls */}
        <div className="rise mt-10 flex flex-wrap items-center gap-3" style={{ animationDelay: "240ms" }}>
          <div className="glass flex h-10 rounded-sm p-1">
            {(["map", "index"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={clsx("hud rounded-sm px-3 transition", view === v ? "bg-pulse/25 !text-ice" : "hover:!text-ice")}
              >
                {v === "map" ? "Star map" : "Index"}
              </button>
            ))}
          </div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter by city or country"
            aria-label="Filter cities"
            className="glass h-10 w-full max-w-64 rounded-sm px-3 text-sm outline-none placeholder:text-dim focus:border-pulse"
          />
          <div className="flex gap-1">
            {(Object.keys(TIER) as Tier[]).map((t) => (
              <button
                key={t}
                onClick={() => toggleTier(t)}
                aria-pressed={tiers.has(t)}
                className={clsx("hud flex h-10 items-center gap-2 rounded-sm border px-3 transition", tiers.has(t) ? "border-edge !text-ice" : "border-transparent opacity-40")}
              >
                <span className="size-1.5 rounded-full" style={{ background: TIER[t].color }} />
                {TIER[t].name}
              </button>
            ))}
          </div>
          <button
            onClick={() => setSavedOnly((v) => !v)}
            aria-pressed={savedOnly}
            className={clsx("hud h-10 rounded-sm border px-3 transition", savedOnly ? "border-mid !text-mid" : "border-edge hover:!text-ice")}
          >
            ★ Saved {shortlist.length > 0 && `(${shortlist.length})`}
          </button>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            aria-label="Country"
            className="hud glass h-10 max-w-48 rounded-sm px-3 outline-none"
          >
            <option value="" className="bg-void">
              All countries
            </option>
            {(countries ?? [])
              .map((c) => c.country)
              .sort()
              .map((c) => (
                <option key={c} value={c} className="bg-void">
                  {c}
                </option>
              ))}
          </select>
          {view === "index" && (
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              aria-label="Sort"
              className="hud glass h-10 rounded-sm px-3 outline-none"
            >
              {Object.entries(SORTS).map(([k, v]) => (
                <option key={k} value={k} className="bg-void">
                  {v}
                </option>
              ))}
            </select>
          )}
          <span className="hud ml-auto">{filtered.length} shown</span>
          <button onClick={exportCsv} disabled={!filtered.length} className="hud hover:!text-ice disabled:opacity-30">
            ↓ CSV
          </button>
        </div>

        {countryStats && (
          <div className="mt-6 grid grid-cols-2 gap-y-4 sm:grid-cols-4">
            {[
              ["Cities charted", String(countryStats.cities)],
              ["Median index", countryStats.median_score.toFixed(1)],
              ["Median monthly", money(countryStats.median_monthly)],
              ["Median take-home", money(countryStats.median_salary)],
            ].map(([label, value]) => (
              <div key={label} className="border-l border-edge pl-4">
                <p className="hud">{label}</p>
                <p className="mt-1 text-2xl font-medium tabular-nums">{value}</p>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6">
          {error && <p className="text-high">Atlas unavailable: {error}</p>}
          {!cities && !error && <Skeleton className="h-[480px] w-full" />}

          {cities && view === "map" && (
            <Panel label="Cost × purchasing power" aside="log scale">
              <Constellation cities={cities} highlight={highlight} />
            </Panel>
          )}

          {cities && view === "index" && (
            <Panel label="Meridian Index" aside={SORTS[sort]}>
              {filtered.length === 0 ? (
                <p className="py-10 text-center text-haze">
                  {savedOnly && shortlist.length === 0
                    ? "Your shortlist is empty. Tap ☆ Save on any city page to add it here."
                    : "No cities match these filters."}
                </p>
              ) : (
                <ol>
                  <li className="hud hidden grid-cols-[3rem_1fr_10rem_6rem_6rem] gap-4 border-b border-edge pb-3 !text-[10px] md:grid">
                    <span>#</span>
                    <span>City</span>
                    <span>Index</span>
                    <span className="text-right">Monthly</span>
                    <span className="text-right">Power</span>
                  </li>
                  {filtered.map((c, i) => (
                    <li key={c.slug}>
                      <Link
                        href={`/city/${c.slug}`}
                        className="group grid grid-cols-[2.5rem_1fr_auto] items-center gap-4 border-b border-edge/60 py-3 transition hover:bg-pulse/5 md:grid-cols-[3rem_1fr_10rem_6rem_6rem]"
                      >
                        <span className="font-mono text-xs text-dim">{pad(i + 1, 3)}</span>
                        <span className="flex min-w-0 items-center gap-1">
                          <SaveButton slug={c.slug} city={c.city} compact />
                          <span className="truncate transition group-hover:translate-x-1 group-hover:text-glow">
                            {c.city} <span className="text-dim">· {c.country}</span>
                          </span>
                        </span>
                        <span className="flex items-center gap-3">
                          <span className="hidden h-px flex-1 bg-edge md:block">
                            <span className="block h-[3px] -translate-y-px" style={{ width: `${c.score * 10}%`, background: TIER[c.tier].color }} />
                          </span>
                          <span className="w-8 text-right font-mono tabular-nums" style={{ color: TIER[c.tier].color }}>
                            {c.score.toFixed(1)}
                          </span>
                        </span>
                        <span className="hidden text-right tabular-nums md:block">{money(c.monthly)}</span>
                        <span className="hidden text-right font-mono text-sm text-haze tabular-nums md:block">
                          {(c.salary / c.monthly).toFixed(2)}×
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          )}
        </div>
      </main>
    </>
  );
}
