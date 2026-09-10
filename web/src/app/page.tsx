"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Tunnel } from "@/gl/Tunnel";
import { Reveal } from "@/components/Reveal";
import { CitySearch } from "@/components/CitySearch";
import { Corners } from "@/components/Panel";
import { useCities, useMoney } from "@/lib/hooks";
import { TIER, pad } from "@/lib/format";

const CHAPTERS = [
  { id: "enter", label: "Enter" },
  { id: "cost", label: "Cost" },
  { id: "index", label: "Index" },
  { id: "signals", label: "Signals" },
  { id: "household", label: "Household" },
  { id: "atlas", label: "Atlas" },
  { id: "arrive", label: "Arrive" },
];

function useScrollState() {
  const [state, setState] = useState({ progress: 0, chapter: 0 });
  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? window.scrollY / max : 0;
      let chapter = 0;
      CHAPTERS.forEach((c, i) => {
        const el = document.getElementById(c.id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.5) chapter = i;
      });
      setState({ progress, chapter });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return state;
}

function Chapter({
  id,
  index,
  kicker,
  title,
  figure,
  children,
  note,
  align = "left",
}: {
  id: string;
  index: number;
  kicker: string;
  title: React.ReactNode;
  figure?: React.ReactNode;
  children: React.ReactNode;
  note?: string;
  align?: "left" | "right";
}) {
  return (
    <section id={id} className="flex min-h-[115vh] items-center px-5 py-32 sm:px-12 lg:px-20">
      <div className={clsx("w-full max-w-xl", align === "right" && "ml-auto")}>
        <Reveal>
          <p className="hud mb-5">
            {pad(index)} · {kicker}
          </p>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="text-4xl leading-[1.02] font-medium tracking-tight sm:text-6xl">{title}</h2>
        </Reveal>
        {figure && (
          <Reveal delay={160}>
            <div className="glow-text mt-6 font-medium tracking-tight tabular-nums text-ice text-6xl sm:text-8xl">{figure}</div>
          </Reveal>
        )}
        <Reveal delay={240}>
          <div className="mt-7 text-lg leading-relaxed text-ice/85">{children}</div>
        </Reveal>
        {note && (
          <Reveal delay={320}>
            <p className="hud mt-8 !text-dim">{note}</p>
          </Reveal>
        )}
      </div>
    </section>
  );
}

export default function Landing() {
  const money = useMoney();
  const { cities } = useCities();
  const { progress, chapter } = useScrollState();

  const stats = useMemo(() => {
    if (!cities) return null;
    const sorted = [...cities].sort((a, b) => b.score - a.score);
    const monthly = cities.map((c) => c.monthly).sort((a, b) => a - b);
    return {
      premium: sorted.slice(0, 5),
      accessible: sorted.slice(-5).reverse(),
      spread: Math.round(monthly[monthly.length - 1] / monthly[0]),
      median: monthly[Math.floor(monthly.length / 2)],
    };
  }, [cities]);

  return (
    <>
      <Tunnel mode="scroll" />

      {/* chapter rail */}
      <nav aria-label="Chapters" className="fixed top-1/2 right-4 z-30 hidden -translate-y-1/2 flex-col gap-3 sm:flex">
        {CHAPTERS.map((c, i) => (
          <a key={c.id} href={`#${c.id}`} className="group flex items-center justify-end gap-3" aria-label={c.label}>
            <span className={clsx("hud opacity-0 transition group-hover:opacity-100", i === chapter && "!text-ice opacity-100")}>
              {c.label}
            </span>
            <span
              className={clsx(
                "h-px transition-all duration-500",
                i === chapter ? "w-8 bg-glow" : "w-4 bg-dim group-hover:w-6 group-hover:bg-haze",
              )}
            />
          </a>
        ))}
      </nav>

      <div className="hud fixed bottom-7 left-6 z-30 hidden tabular-nums lg:block">
        {pad(Math.round(progress * 100), 3)} %
        <span className="ml-3 text-dim">{chapter === 0 ? "Scroll to enter" : "Continue"}</span>
      </div>

      <main>
        {/* 00 — hero */}
        <section id="enter" className="relative flex min-h-screen flex-col items-center justify-center px-5 text-center">
          <p className="hud rise mb-6">Cost of living · 160 cities · 2026</p>
          <h1 className="rise glow-text text-[clamp(3.5rem,13vw,10rem)] leading-[0.9] font-medium tracking-[-0.04em]" style={{ animationDelay: "120ms" }}>
            Meridian
          </h1>
          <p className="rise mx-auto mt-7 max-w-xl text-lg text-ice/85 sm:text-xl" style={{ animationDelay: "240ms" }}>
            Find where life fits. The true cost of a city — rent to rainfall — charted into a single index.
          </p>
          <div className="rise mt-10 w-full max-w-md" style={{ animationDelay: "380ms" }}>
            <CitySearch size="lg" placeholder="Toronto, Lisbon, Tokyo…" />
          </div>
          <a href="#cost" className="hud absolute bottom-28 animate-pulse hover:!text-ice">
            ↓ Scroll to enter
          </a>
        </section>

        <Chapter
          id="cost"
          index={1}
          kicker="The cost"
          title={
            <>
              What a city
              <br />
              really costs
            </>
          }
          figure={stats ? `${stats.spread}×` : "—"}
          note="Measured: single-adult monthly basket, USD"
        >
          That&apos;s the gap between the cheapest and the priciest month across our atlas. Meridian prices 55 everyday
          items — a one-bedroom downtown, a litre of milk, a transit pass, a cinema ticket — and rolls them into six
          categories you can actually budget with. The median city costs {stats ? money(stats.median) : "…"} a month.
        </Chapter>

        <Chapter
          id="index"
          index={2}
          kicker="The index"
          align="right"
          title={
            <>
              One number,
              <br />
              four signals
            </>
          }
          note="Model: gradient-boosted trees · R² 0.86 on held-out cities"
        >
          <p>A cost model reads the prices; live signals tell you what the spreadsheet can&apos;t.</p>
          <ul className="mt-6 space-y-3 font-mono text-sm">
            {[
              ["0.70", "Cost model", "XGBoost over 8 engineered indices"],
              ["0.15", "News mood", "Sentiment of the last 14 days"],
              ["0.10", "Weather comfort", "Feels-like, humidity, air quality"],
              ["0.05", "Purchasing power", "Local pay against local prices"],
            ].map(([w, n, d]) => (
              <li key={n} className="grid grid-cols-[3.5rem_1fr] items-baseline gap-3 border-t border-edge pt-3">
                <span className="text-glow">{w}</span>
                <span>
                  <span className="text-ice">{n}</span>
                  <span className="block text-xs text-haze">{d}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex gap-6">
            {(["Low", "Medium", "High"] as const).map((t) => (
              <div key={t}>
                <p className="hud" style={{ color: TIER[t].color }}>
                  {TIER[t].name}
                </p>
                <p className="font-mono text-xs text-dim">{TIER[t].range}</p>
              </div>
            ))}
          </div>
        </Chapter>

        <Chapter
          id="signals"
          index={3}
          kicker="Live signals"
          title={
            <>
              Cities move.
              <br />
              So does the index.
            </>
          }
          figure="14 days"
          note="Channels: safety · housing & economy · transit · culture"
        >
          Every city view pulls the current weather, a five-day forecast and air quality, then reads two weeks of local
          headlines across four channels. Tense news or a punishing climate nudges the index up; calm and comfortable
          nudges it down.
        </Chapter>

        <Chapter
          id="household"
          index={4}
          kicker="Your move"
          align="right"
          title={
            <>
              Charted around
              <br />
              your household
            </>
          }
          figure="5 levers"
          note="Adults · kids · cars · rent or buy · downtown or suburbs"
        >
          A couple with a toddler and a car lives a different city than a student on a transit pass. Set your household
          and Meridian rebuilds the budget line by line — including mortgage maths, daycare and what share of local
          take-home pay it would swallow. Or just describe it to the guide below.
        </Chapter>

        {/* 05 — atlas preview */}
        <section id="atlas" className="flex min-h-[115vh] items-center px-5 py-32 sm:px-12 lg:px-20">
          <div className="mx-auto w-full max-w-5xl">
            <Reveal>
              <p className="hud mb-5">05 · The atlas</p>
            </Reveal>
            <Reveal delay={80}>
              <h2 className="text-4xl leading-[1.02] font-medium tracking-tight sm:text-6xl">Both ends of the meridian</h2>
            </Reveal>
            <div className="mt-12 grid gap-4 md:grid-cols-2">
              {(
                [
                  ["Premium", stats?.premium, "High"],
                  ["Accessible", stats?.accessible, "Low"],
                ] as const
              ).map(([title, list, tier], col) => (
                <Reveal key={title} delay={160 + col * 120}>
                  <div className="glass relative rounded-sm p-6">
                    <Corners />
                    <p className="hud mb-4" style={{ color: TIER[tier].color }}>
                      {title}
                    </p>
                    <ol className="space-y-1">
                      {(list ?? []).map((c, i) => (
                        <li key={c.slug}>
                          <Link
                            href={`/city/${c.slug}`}
                            className="group grid grid-cols-[2rem_1fr_auto] items-baseline gap-2 border-b border-edge/60 py-2.5 transition hover:border-pulse"
                          >
                            <span className="font-mono text-xs text-dim">{pad(i + 1)}</span>
                            <span className="truncate transition group-hover:translate-x-1 group-hover:text-glow">
                              {c.city} <span className="text-dim">· {c.country}</span>
                            </span>
                            <span className="font-mono tabular-nums" style={{ color: TIER[c.tier].color }}>
                              {c.score.toFixed(1)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal delay={400} className="mt-10 flex flex-wrap gap-3">
              <Link href="/atlas" className="hud glass relative rounded-sm px-5 py-3 !text-ice transition hover:bg-pulse/20">
                <Corners /> Open the full atlas →
              </Link>
              <Link href="/discover" className="hud rounded-sm px-5 py-3 transition hover:!text-ice">
                Where can we afford? →
              </Link>
              <Link href="/compare" className="hud rounded-sm px-5 py-3 transition hover:!text-ice">
                Compare two cities →
              </Link>
            </Reveal>
          </div>
        </section>

        {/* 06 — arrival at the core */}
        <section id="arrive" className="flex min-h-screen flex-col items-center justify-center px-5 pb-40 text-center">
          <Reveal>
            <p className="hud mb-6">06 · Arrival</p>
          </Reveal>
          <Reveal delay={100}>
            <h2 className="glow-text text-5xl font-medium tracking-tight sm:text-7xl">Where to next?</h2>
          </Reveal>
          <Reveal delay={220} className="mt-10 w-full max-w-md">
            <CitySearch size="lg" placeholder="Name a city" />
          </Reveal>
          <Reveal delay={320}>
            <p className="hud mt-16 !text-dim">
              Figures are planning estimates from crowd-sourced prices, not quotes · Meridian 2026
            </p>
          </Reveal>
        </section>
      </main>
    </>
  );
}
