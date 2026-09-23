"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { Tunnel } from "@/gl/Tunnel";
import { CitySearch } from "@/components/CitySearch";
import { IndexRing } from "@/components/IndexRing";
import { Panel, Skeleton } from "@/components/Panel";
import { SalaryBridge } from "@/components/compare/SalaryBridge";
import { data } from "@/lib/data";
import { CATEGORY_LABEL, TIER, sentimentTone } from "@/lib/format";
import { useAsync, useCities, useMoney } from "@/lib/hooks";
import { usePrefs } from "@/lib/prefs";
import { CATEGORIES, type CitySnapshot, type Household, type HouseholdInputs } from "@/lib/types";

const PRESETS: { label: string; inputs: HouseholdInputs }[] = [
  { label: "Solo", inputs: { adults: 1, kids: 0, cars: 0, housing: "rent", area: "centre" } },
  { label: "Couple", inputs: { adults: 2, kids: 0, cars: 0, housing: "rent", area: "centre" } },
  { label: "Family of 4", inputs: { adults: 2, kids: 2, cars: 1, housing: "rent", area: "outside" } },
  { label: "Buying", inputs: { adults: 2, kids: 1, cars: 1, housing: "buy", area: "outside" } },
];

function useSide({ slug, onPick, label }: { slug: string | null; onPick: (s: string) => void; label: string }) {
  const { currency } = usePrefs();
  const { data: city, loading } = useAsync(() => (slug ? data.city(slug, currency) : Promise.resolve(null)), [slug, currency]);
  return { city, loading, picker: <CitySearch placeholder={label} onSelect={(c) => onPick(c.slug)} /> };
}

function Mirror({ label, a, b, format, lowerIsBetter = true }: { label: string; a: number; b: number; format?: (n: number) => string; lowerIsBetter?: boolean }) {
  const money = useMoney();
  const fmt = format ?? money;
  const max = Math.max(a, b, 1);
  const better = a === b ? null : (a < b) === lowerIsBetter ? "a" : "b";
  return (
    <div className="grid grid-cols-[1fr_7rem_1fr] items-center gap-3 sm:grid-cols-[1fr_9rem_1fr]">
      <div className="flex items-center justify-end gap-3">
        <span className={clsx("font-mono text-sm tabular-nums", better === "a" ? "text-low" : "text-haze")}>{fmt(a)}</span>
        <div className="flex h-px w-full max-w-60 justify-end bg-edge">
          <div className="h-[3px] -translate-y-px bg-glow transition-all duration-700" style={{ width: `${(a / max) * 100}%` }} />
        </div>
      </div>
      <span className="hud text-center">{label}</span>
      <div className="flex items-center gap-3">
        <div className="h-px w-full max-w-60 bg-edge">
          <div className="h-[3px] -translate-y-px bg-glow transition-all duration-700" style={{ width: `${(b / max) * 100}%` }} />
        </div>
        <span className={clsx("font-mono text-sm tabular-nums", better === "b" ? "text-low" : "text-haze")}>{fmt(b)}</span>
      </div>
    </div>
  );
}

function Head({ city }: { city: CitySnapshot }) {
  return (
    <div className="flex flex-col items-center text-center">
      <IndexRing score={city.index.score} tier={city.index.tier} size={200} />
      <Link href={`/city/${city.slug}`} className="mt-4 text-3xl font-medium tracking-tight transition hover:text-glow">
        {city.city}
      </Link>
      <p className="hud">{city.country}</p>
    </div>
  );
}

function CompareView() {
  const money = useMoney();
  const params = useSearchParams();
  const router = useRouter();
  const a = params.get("a");
  const b = params.get("b");
  const [preset, setPreset] = useState(0);
  const [households, setHouseholds] = useState<[Household, Household] | null>(null);

  const set = (key: "a" | "b", slug: string) => {
    const next = new URLSearchParams(params.toString());
    next.set(key, slug);
    router.replace(`/compare?${next}`);
  };

  const swap = () => {
    if (a && b) router.replace(`/compare?a=${b}&b=${a}`);
  };

  const left = useSide({ slug: a, onPick: (s) => set("a", s), label: "First city" });
  const right = useSide({ slug: b, onPick: (s) => set("b", s), label: "Second city" });
  const A = left.city;
  const B = right.city;

  useEffect(() => {
    if (!A || !B) return;
    const inputs = PRESETS[preset].inputs;
    Promise.all([data.household(A.slug, inputs), data.household(B.slug, inputs)]).then(setHouseholds);
  }, [A, B, preset]);

  const diff = A && B ? B.monthly - A.monthly : 0;

  return (
    <main className="mx-auto max-w-6xl px-5 pt-28 pb-40 sm:px-8">
      <p className="hud rise">Compare</p>
      <h1 className="rise glow-text mt-4 text-5xl font-medium tracking-tight sm:text-7xl" style={{ animationDelay: "80ms" }}>
        Two cities, one line
      </h1>

      <div className="rise mt-10 grid gap-3 md:grid-cols-2" style={{ animationDelay: "160ms" }}>
        {left.picker}
        {right.picker}
      </div>
      <SavedPicks onPick={(slug) => set(a ? "b" : "a", slug)} exclude={[a, b]} />

      <section className="mt-14 grid items-center gap-10 md:grid-cols-[1fr_auto_1fr]">
        {A ? <Head city={A} /> : left.loading && a ? <Skeleton className="mx-auto size-52 rounded-full" /> : <Empty />}
        <div className="flex flex-col items-center gap-2">
          <span className="hidden h-px w-24 bg-gradient-to-r from-transparent via-glow to-transparent md:block" />
          {A && B ? (
            <>
              <span className="hud">Δ index</span>
              <span className="text-3xl font-medium tabular-nums">{Math.abs(A.index.score - B.index.score).toFixed(1)}</span>
              <button onClick={swap} className="hud mt-2 hover:!text-ice" aria-label="Swap the two cities">
                ⇄ Swap
              </button>
            </>
          ) : (
            <span className="hud">vs</span>
          )}
        </div>
        {B ? <Head city={B} /> : right.loading && b ? <Skeleton className="mx-auto size-52 rounded-full" /> : <Empty />}
      </section>

      {A && B && (
        <>
          <p className="mx-auto mt-14 max-w-2xl text-center text-2xl leading-snug font-medium tracking-tight sm:text-3xl">
            Life in {B.city} runs{" "}
            <span style={{ color: diff > 0 ? "var(--color-high)" : "var(--color-low)" }}>
              {money(Math.abs(diff))} {diff > 0 ? "more" : "less"}
            </span>{" "}
            a month than {A.city} for one adult.
          </p>

          <div className="mt-12 space-y-5">
            <Panel label="Monthly spend · single adult">
              <div className="space-y-4">
                {CATEGORIES.map((k) => (
                  <Mirror key={k} label={CATEGORY_LABEL[k]} a={A.breakdown[k]} b={B.breakdown[k]} />
                ))}
                <div className="hairline" />
                <Mirror label="Total" a={A.monthly} b={B.monthly} />
              </div>
            </Panel>

            <Panel
              label="Your household, both cities"
              aside={
                <div className="flex flex-wrap gap-1">
                  {PRESETS.map((p, i) => (
                    <button
                      key={p.label}
                      onClick={() => setPreset(i)}
                      className={clsx("rounded-sm px-2 py-1 transition", i === preset ? "bg-pulse/25 !text-ice" : "hover:!text-ice")}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              }
            >
              {households ? (
                <div className="space-y-4">
                  <Mirror label="Budget" a={households[0].total} b={households[1].total} />
                  <Mirror
                    label="Share of pay"
                    a={(households[0].income_share ?? 0) * 100}
                    b={(households[1].income_share ?? 0) * 100}
                    format={(n) => `${Math.round(n)}%`}
                  />
                </div>
              ) : (
                <Skeleton className="h-16" />
              )}
            </Panel>

            <Panel label="What would I need to earn?" aside={`${A.city} → ${B.city}`}>
              <SalaryBridge a={A} b={B} />
            </Panel>

            <Panel label="Pay & conditions">
              <div className="space-y-4">
                <Mirror label="Take-home" a={A.salary} b={B.salary} lowerIsBetter={false} />
                <Mirror label="Power" a={A.salary / A.monthly} b={B.salary / B.monthly} format={(n) => `${n.toFixed(2)}×`} lowerIsBetter={false} />
                <Mirror
                  label="Comfort"
                  a={(A.weather?.comfort ?? 0) * 100}
                  b={(B.weather?.comfort ?? 0) * 100}
                  format={(n) => String(Math.round(n))}
                  lowerIsBetter={false}
                />
                <div className="grid grid-cols-[1fr_7rem_1fr] items-center gap-3 sm:grid-cols-[1fr_9rem_1fr]">
                  {[A, B].map((c, i) => {
                    const tone = sentimentTone(c.news?.sentiment ?? null);
                    return (
                      <span key={c.slug} className={clsx("font-mono text-sm", i === 0 ? "order-1 text-right" : "order-3")} style={{ color: tone.color }}>
                        {tone.label}
                      </span>
                    );
                  })}
                  <span className="hud order-2 text-center">News mood</span>
                </div>
                <div className="grid grid-cols-[1fr_7rem_1fr] items-center gap-3 sm:grid-cols-[1fr_9rem_1fr]">
                  <span className="text-right font-mono text-sm" style={{ color: TIER[A.index.tier].color }}>
                    {TIER[A.index.tier].name}
                  </span>
                  <span className="hud text-center">Tier</span>
                  <span className="font-mono text-sm" style={{ color: TIER[B.index.tier].color }}>
                    {TIER[B.index.tier].name}
                  </span>
                </div>
              </div>
            </Panel>
          </div>
        </>
      )}
    </main>
  );
}

function SavedPicks({ onPick, exclude }: { onPick: (slug: string) => void; exclude: (string | null)[] }) {
  const { shortlist } = usePrefs();
  const { cities } = useCities();
  const saved = (cities ?? []).filter((c) => shortlist.includes(c.slug) && !exclude.includes(c.slug));
  if (!saved.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="hud !text-mid">★ Saved</span>
      {saved.map((c) => (
        <button key={c.slug} onClick={() => onPick(c.slug)} className="hud rounded-sm border border-edge px-2.5 py-1 transition hover:!text-ice">
          {c.city}
        </button>
      ))}
    </div>
  );
}

function Empty() {
  return (
    <div className="mx-auto flex size-52 items-center justify-center rounded-full border border-dashed border-edge">
      <span className="hud">Pick a city</span>
    </div>
  );
}

export default function ComparePage() {
  return (
    <>
      <Tunnel mode="drift" intensity={0.35} />
      <Suspense>
        <CompareView />
      </Suspense>
    </>
  );
}
