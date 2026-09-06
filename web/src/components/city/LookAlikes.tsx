"use client";

import Link from "next/link";
import clsx from "clsx";
import { useState } from "react";
import { data } from "@/lib/data";
import { TIER } from "@/lib/format";
import { useAsync, useMoney } from "@/lib/hooks";
import { usePrefs } from "@/lib/prefs";
import { Skeleton } from "../Panel";

/** Cities with the closest cost *profile* in the model's feature space. */
export function LookAlikes({ slug, score }: { slug: string; score: number }) {
  const money = useMoney();
  const { currency } = usePrefs();
  const [cheaper, setCheaper] = useState(false);
  const { data: cities, error, loading } = useAsync(() => data.similar(slug, cheaper, currency), [slug, cheaper, currency]);

  return (
    <div>
      <div className="mb-5 flex gap-1" role="radiogroup" aria-label="Look-alike filter">
        {([false, true] as const).map((c) => (
          <button
            key={String(c)}
            role="radio"
            aria-checked={cheaper === c}
            onClick={() => setCheaper(c)}
            className={clsx("hud rounded-sm px-2.5 py-1 transition", cheaper === c ? "bg-pulse/25 !text-ice" : "hover:!text-ice")}
          >
            {c ? "Cheaper" : "Closest"}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-high">{error}</p>}
      {loading && !cities && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      )}
      {cities && cities.length === 0 && <p className="text-haze">Nothing cheaper with a similar profile.</p>}
      {cities && cities.length > 0 && (
        <ul className={clsx("grid gap-px bg-edge sm:grid-cols-2 lg:grid-cols-3", loading && "opacity-50")}>
          {cities.map((c) => {
            const delta = c.score - score;
            return (
              <li key={c.slug} className="bg-void/80">
                <Link href={`/city/${c.slug}`} className="group block p-4 transition hover:bg-pulse/10">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-lg transition group-hover:text-glow">{c.city}</span>
                    <span className="font-mono tabular-nums" style={{ color: TIER[c.tier].color }}>
                      {c.score.toFixed(1)}
                    </span>
                  </div>
                  <p className="hud mt-0.5 !text-[10px]">{c.country}</p>
                  <div className="mt-3 flex items-baseline justify-between font-mono text-xs">
                    <span className="text-haze">
                      {Math.round(c.similarity * 100)}% match
                    </span>
                    <span className="text-haze">
                      {money(c.monthly)}/mo{" "}
                      <span className={delta < 0 ? "text-low" : "text-high"}>
                        {delta < 0 ? "▼" : "▲"}
                        {Math.abs(delta).toFixed(1)}
                      </span>
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
