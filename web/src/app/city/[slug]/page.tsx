"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Tunnel } from "@/gl/Tunnel";
import { Panel, Skeleton } from "@/components/Panel";
import { Reveal } from "@/components/Reveal";
import { Orbit } from "@/components/city/Orbit";
import { HouseholdConsole } from "@/components/city/HouseholdConsole";
import { Drivers } from "@/components/city/Drivers";
import { SignalStack } from "@/components/city/SignalStack";
import { TierConfidence } from "@/components/city/TierConfidence";
import { WeatherReadout } from "@/components/city/WeatherReadout";
import { NewsChannels } from "@/components/city/NewsChannels";
import { LookAlikes } from "@/components/city/LookAlikes";
import { SaveButton } from "@/components/SaveButton";
import { ShareButton } from "@/components/ShareButton";
import { data } from "@/lib/data";
import { TIER, pad, sentimentTone } from "@/lib/format";
import { useAsync, useMoney } from "@/lib/hooks";
import { usePrefs } from "@/lib/prefs";
import { setContext } from "@/lib/store";

const TINT = { Low: "#1fa6b8", Medium: "#6b4fe0", High: "#d1406a" } as const;

function Readout({ label, value, sub, color }: { label: string; value: React.ReactNode; sub: string; color?: string }) {
  return (
    <div className="border-l border-edge pl-4">
      <p className="hud">{label}</p>
      <p className="mt-1 text-2xl font-medium tabular-nums sm:text-3xl" style={{ color }}>
        {value}
      </p>
      <p className="font-mono text-xs text-dim">{sub}</p>
    </div>
  );
}

function Loading() {
  return (
    <div className="mx-auto grid min-h-screen max-w-7xl items-center gap-10 px-5 pt-24 sm:px-8 lg:grid-cols-2">
      <div className="space-y-4">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-20 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
      <div className="flex flex-col items-center gap-6">
        <div className="size-64 animate-[spin-slow_6s_linear_infinite] rounded-full border border-dashed border-pulse/40" />
        <p className="hud caret">Acquiring signals</p>
      </div>
    </div>
  );
}

export default function CityPage() {
  const money = useMoney();
  const { slug } = useParams<{ slug: string }>();
  const { currency } = usePrefs();
  const { data: city, error, errorCode, loading, reload } = useAsync(() => data.city(decodeURIComponent(slug), currency), [slug, currency]);

  useEffect(() => {
    if (city) setContext({ city: { name: city.name, slug: city.slug } });
    return () => setContext({ city: null });
  }, [city]);

  if (loading) {
    return (
      <>
        <Tunnel mode="drift" intensity={0.6} />
        <Loading />
      </>
    );
  }

  if (error || !city) {
    return (
      <>
        <Tunnel mode="drift" intensity={0.4} />
        <main className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
          <p className="hud mb-4 !text-high">{errorCode === "not_found" ? "Unknown coordinates" : "Signal lost"}</p>
          <h1 className="text-4xl font-medium tracking-tight sm:text-6xl">
            {errorCode === "not_found" ? "Off the map" : "Can't reach this city"}
          </h1>
          <p className="mt-4 max-w-md text-haze">{error}</p>
          <div className="mt-10 flex gap-6">
            {errorCode !== "not_found" && (
              <button onClick={reload} className="hud !text-glow hover:!text-ice">
                ↻ Try again
              </button>
            )}
            <Link href="/atlas" className="hud !text-glow hover:!text-ice">
              ← Back to the atlas
            </Link>
          </div>
        </main>
      </>
    );
  }

  const tone = sentimentTone(city.news?.sentiment ?? null);
  const tier = TIER[city.index.tier];

  return (
    <>
      <Tunnel mode="drift" intensity={0.45} tint={TINT[city.index.tier]} />

      <main className="mx-auto max-w-7xl px-5 pb-40 sm:px-8">
        {/* hero */}
        <section className="grid min-h-[92vh] items-center gap-6 pt-24 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="hud rise">
              <Link href="/atlas" className="hover:!text-ice">
                Atlas
              </Link>
              <span className="mx-2 text-dim">/</span>
              {city.country}
            </p>
            <h1
              className="rise glow-text mt-5 text-[clamp(3rem,9vw,7.5rem)] leading-[0.92] font-medium tracking-[-0.035em]"
              style={{ animationDelay: "100ms" }}
            >
              {city.city}
            </h1>
            <p className="rise mt-6 max-w-md text-lg text-ice/80" style={{ animationDelay: "200ms" }}>
              <span style={{ color: tier.color }}>{tier.name}</span> — ranked #{city.rank} of {city.of} by cost. A single
              adult spends about {money(city.monthly)} a month here.
            </p>
            {city.source === "estimated" && (
              <p className="hud rise mt-4 !text-mid">● Off-atlas city · prices estimated by AI</p>
            )}
            <div className="rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: "300ms" }}>
              <Link href={`/compare?a=${city.slug}`} className="hud glass rounded-sm px-4 py-2.5 !text-ice transition hover:bg-pulse/20">
                Compare ⇄
              </Link>
              <SaveButton slug={city.slug} city={city.city} />
              <ShareButton
                title={`${city.city} on Meridian`}
                text={`${city.city}: Meridian Index ${city.index.score.toFixed(1)}, about ${money(city.monthly)} a month for one adult.`}
              />
              <a href="#budget" className="hud rounded-sm px-4 py-2.5 transition hover:!text-ice">
                Build my budget ↓
              </a>
            </div>
          </div>
          <div className="rise" style={{ animationDelay: "150ms" }}>
            <Orbit city={city} />
          </div>
        </section>

        {/* readouts */}
        <Reveal className="grid grid-cols-2 gap-y-6 py-10 lg:grid-cols-4">
          <Readout label="Rank" value={`#${pad(city.rank, 3)}`} sub={`of ${city.of} cities`} />
          <Readout label="Take-home" value={money(city.salary)} sub="avg. net per month" />
          <Readout label="Purchasing power" value={`${(city.salary / city.monthly).toFixed(2)}×`} sub="pay ÷ single-adult cost" />
          <Readout
            label="News mood"
            value={tone.label}
            color={tone.color}
            sub={city.news?.article_count ? `${city.news.article_count} headlines · 14d` : "no recent headlines"}
          />
        </Reveal>

        <div className="mt-6 grid gap-5 lg:grid-cols-12">
          <Reveal className="lg:col-span-8">
            <div id="budget" className="scroll-mt-24">
              <Panel index="01" label="Household budget" aside="USD / month">
                <HouseholdConsole slug={city.slug} />
              </Panel>
            </div>
          </Reveal>
          <Reveal className="lg:col-span-4" delay={100}>
            <Panel index="02" label="Conditions now" aside={city.weather?.source === "simulated" ? "Simulated" : city.weather?.source}>
              <WeatherReadout weather={city.weather} />
            </Panel>
          </Reveal>

          <Reveal className="lg:col-span-7">
            <Panel index="03" label="What drives the index">
              <Drivers items={city.model.contributions} baseline={city.model.baseline} />
            </Panel>
          </Reveal>
          <Reveal className="space-y-5 lg:col-span-5" delay={100}>
            <Panel index="04" label="Signal composition">
              <SignalStack city={city} />
            </Panel>
            <Panel index="05" label="Tier confidence">
              <TierConfidence probabilities={city.model.tier_probabilities} />
            </Panel>
          </Reveal>

          <Reveal className="lg:col-span-12">
            <Panel index="06" label="Local channels" aside={`${city.news?.article_count ?? 0} headlines`}>
              <NewsChannels news={city.news} />
            </Panel>
          </Reveal>

          {city.source === "dataset" && (
            <Reveal className="lg:col-span-12">
              <Panel index="07" label="Look-alike cities" aside="by cost profile">
                <LookAlikes slug={city.slug} score={city.index.score} />
              </Panel>
            </Reveal>
          )}
        </div>
      </main>
    </>
  );
}
