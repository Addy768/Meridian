"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { CitySearch } from "@/components/CitySearch";
import { CityCard } from "@/components/CityCard";
import { Tier, tierColor, tierLabel } from "@/lib/api";
import { useCities } from "@/lib/useCities";

const QUICK = ["toronto-canada", "lisbon-portugal", "tokyo-japan", "berlin-germany", "mexico-city-mexico", "bangalore-india"];
const SORTS = { score: "Most expensive", cheap: "Most affordable", name: "A–Z" } as const;

export default function Home() {
  const { cities, error } = useCities();
  const [tier, setTier] = useState<Tier | "All">("All");
  const [sort, setSort] = useState<keyof typeof SORTS>("score");
  const [showAll, setShowAll] = useState(false);

  const list = useMemo(() => {
    if (!cities) return [];
    const filtered = cities.filter((c) => tier === "All" || c.tier === tier);
    return [...filtered].sort((a, b) =>
      sort === "name" ? a.city.localeCompare(b.city) : sort === "score" ? b.score - a.score : a.score - b.score,
    );
  }, [cities, tier, sort]);

  const quick = cities?.filter((c) => QUICK.includes(c.slug)) ?? [];

  return (
    <>
      <section className="relative pt-16 pb-14 text-center sm:pt-24">
        <p className="label mb-4">Affordability intelligence</p>
        <h1 className="mx-auto max-w-3xl font-display text-4xl leading-[1.05] font-semibold tracking-tight sm:text-6xl">
          Plan your next move, <span className="text-avo-600">down to the avocado.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
          Rent, groceries, transit, weather and the local news mood — rolled into one AvoScore so you know what life in a
          city really costs.
        </p>
        <div className="mx-auto mt-9 max-w-xl">
          <CitySearch large />
        </div>
        {quick.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {quick.map((c) => (
              <Link
                key={c.slug}
                href={`/city/${c.slug}`}
                className="rounded-full border border-line bg-paper px-3 py-1 text-sm text-muted hover:border-avo-200 hover:text-ink"
              >
                {c.city}
              </Link>
            ))}
          </div>
        )}
        <div className="mt-10 flex flex-wrap justify-center gap-6 text-sm">
          {([
            ["Low", "0 – 3.9"],
            ["Medium", "4 – 7.4"],
            ["High", "7.5 – 10"],
          ] as [Tier, string][]).map(([t, range]) => (
            <span key={t} className="flex items-center gap-2 text-muted">
              <span className="size-2.5 rounded-full" style={{ background: tierColor[t] }} />
              <span className="font-medium text-ink">{tierLabel[t]}</span> {range}
            </span>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold">Explore {cities?.length ?? ""} cities</h2>
            <p className="text-sm text-muted">Base AvoScore from the cost model. Open a city for live signals.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="flex rounded-full border border-line bg-paper p-1 text-sm">
              {(["All", "Low", "Medium", "High"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTier(t)}
                  className={clsx(
                    "rounded-full px-3 py-1 transition",
                    tier === t ? "bg-avo-800 text-avo-50" : "text-muted hover:text-ink",
                  )}
                >
                  {t === "All" ? "All" : tierLabel[t]}
                </button>
              ))}
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}
              className="rounded-full border border-line bg-paper px-3 text-sm"
              aria-label="Sort cities"
            >
              {Object.entries(SORTS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="card text-sm text-high">
            Couldn&apos;t reach the Avocado API ({error}). Is the backend running on{" "}
            {process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"}?
          </div>
        )}
        {!cities && !error && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="card h-[120px] animate-pulse bg-line/30" />
            ))}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(showAll ? list : list.slice(0, 16)).map((c) => (
            <CityCard key={c.slug} city={c} />
          ))}
        </div>
        {list.length > 16 && (
          <div className="mt-6 text-center">
            <button
              onClick={() => setShowAll((s) => !s)}
              className="rounded-full border border-line bg-paper px-5 py-2 text-sm font-medium hover:border-avo-200"
            >
              {showAll ? "Show fewer" : `Show all ${list.length}`}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
