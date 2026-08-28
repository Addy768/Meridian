"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, CATEGORIES, CitySnapshot, tierColor, usd } from "@/lib/api";
import { CitySearch } from "@/components/CitySearch";
import { AvoScoreRing } from "@/components/AvoScoreRing";
import { sentimentTone } from "@/components/NewsFeed";

const CAT_LABEL: Record<string, string> = {
  housing: "Housing",
  groceries: "Groceries",
  dining: "Dining out",
  transport: "Transport",
  utilities: "Utilities",
  lifestyle: "Lifestyle",
};

function useSnapshot(slug: string | null) {
  const [data, setData] = useState<CitySnapshot | null>(null);
  useEffect(() => {
    setData(null);
    if (slug) api.city(slug).then(setData).catch(() => setData(null));
  }, [slug]);
  return data;
}

function Column({ city }: { city: CitySnapshot | null }) {
  if (!city) return <div className="card flex h-64 items-center justify-center text-sm text-muted">Loading…</div>;
  const tone = sentimentTone(city.news?.sentiment ?? null);
  return (
    <div className="card flex flex-col items-center text-center">
      <Link href={`/city/${city.slug}`} className="font-display text-2xl font-semibold hover:text-avo-600">
        {city.city}
      </Link>
      <p className="text-sm text-muted">{city.country}</p>
      <div className="my-4">
        <AvoScoreRing score={city.avoscore.score} tier={city.avoscore.tier} size={140} />
      </div>
      <dl className="grid w-full grid-cols-2 gap-y-2 text-sm">
        <dt className="text-left text-muted">Single adult</dt>
        <dd className="text-right font-medium tabular-nums">{usd(city.monthly)}</dd>
        <dt className="text-left text-muted">Take-home pay</dt>
        <dd className="text-right font-medium tabular-nums">{usd(city.salary)}</dd>
        <dt className="text-left text-muted">Weather now</dt>
        <dd className="text-right font-medium">{city.weather ? `${Math.round(city.weather.temp_c)}° ${city.weather.condition}` : "—"}</dd>
        <dt className="text-left text-muted">News mood</dt>
        <dd className="text-right font-medium" style={{ color: tone.color }}>
          {tone.label}
        </dd>
      </dl>
    </div>
  );
}

function CompareInner() {
  const params = useSearchParams();
  const router = useRouter();
  const a = params.get("a");
  const b = params.get("b");
  const left = useSnapshot(a);
  const right = useSnapshot(b);

  const set = (key: "a" | "b", slug: string) => {
    const next = new URLSearchParams(params.toString());
    next.set(key, slug);
    router.replace(`/compare?${next}`);
  };

  const both = left && right;
  const diff = both ? right.monthly - left.monthly : 0;

  return (
    <div className="pt-10">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Compare cities</h1>
      <p className="mt-2 text-muted">Side-by-side costs for a single adult, plus live conditions.</p>

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        <CitySearch placeholder="First city…" onSelect={(c) => set("a", c.slug)} />
        <CitySearch placeholder="Second city…" onSelect={(c) => set("b", c.slug)} />
      </div>

      {(a || b) && (
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {a ? <Column city={left} /> : <div className="card text-sm text-muted">Pick a first city</div>}
          {b ? <Column city={right} /> : <div className="card text-sm text-muted">Pick a second city</div>}
        </div>
      )}

      {both && (
        <section className="card mt-6">
          <p className="font-display text-xl font-semibold">
            Living in {right.city} costs{" "}
            <span style={{ color: diff > 0 ? "var(--color-high)" : "var(--color-low)" }}>
              {usd(Math.abs(diff))} {diff > 0 ? "more" : "less"}
            </span>{" "}
            a month than {left.city}.
          </p>
          <div className="mt-6 space-y-4">
            {CATEGORIES.map((cat) => {
              const l = left.breakdown[cat];
              const r = right.breakdown[cat];
              const max = Math.max(l, r, 1);
              return (
                <div key={cat} className="grid grid-cols-[1fr_6rem_1fr] items-center gap-3 text-sm">
                  <div className="flex items-center justify-end gap-2">
                    <span className="tabular-nums text-muted">{usd(l)}</span>
                    <div className="h-2.5 w-full max-w-56 overflow-hidden rounded-full bg-line/50" dir="rtl">
                      <div className="h-full rounded-full" style={{ width: `${(l / max) * 100}%`, background: tierColor[left.avoscore.tier] }} />
                    </div>
                  </div>
                  <span className="text-center font-medium">{CAT_LABEL[cat]}</span>
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 w-full max-w-56 overflow-hidden rounded-full bg-line/50">
                      <div className="h-full rounded-full" style={{ width: `${(r / max) * 100}%`, background: tierColor[right.avoscore.tier] }} />
                    </div>
                    <span className="tabular-nums text-muted">{usd(r)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense>
      <CompareInner />
    </Suspense>
  );
}
