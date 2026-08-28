"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowLeftRight, Sparkles } from "lucide-react";
import { api, CitySnapshot, HouseholdInputs, Tier, tierColor, tierLabel, usd } from "@/lib/api";
import { AvoScoreRing } from "@/components/AvoScoreRing";
import { HouseholdCalculator } from "@/components/HouseholdCalculator";
import { ScoreDrivers } from "@/components/ScoreDrivers";
import { ScoreFormula } from "@/components/ScoreFormula";
import { WeatherCard } from "@/components/WeatherCard";
import { NewsFeed, sentimentTone } from "@/components/NewsFeed";
import { ChatPanel } from "@/components/ChatPanel";

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="card py-4">
      <p className="label">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

function Section({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      <h2 className="mb-4 font-display text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function CityPage() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<CitySnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [override, setOverride] = useState<HouseholdInputs | null>(null);

  useEffect(() => {
    setData(null);
    setError(null);
    api.city(decodeURIComponent(slug)).then(setData).catch((e: Error) => setError(e.message));
  }, [slug]);

  if (error) {
    return (
      <div className="mx-auto max-w-lg py-24 text-center">
        <p className="font-display text-2xl font-semibold">We couldn&apos;t size up that city</p>
        <p className="mt-2 text-muted">{error}</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-avo-800 px-5 py-2 text-sm text-avo-50">
          Back to explore
        </Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center py-32 text-muted">
        <div className="size-10 animate-spin rounded-full border-4 border-avo-100 border-t-avo-600" />
        <p className="mt-4 text-sm">Gathering prices, weather and headlines…</p>
      </div>
    );
  }

  const tone = sentimentTone(data.news?.sentiment ?? null);
  const probs = (["High", "Medium", "Low"] as Tier[]).map((t) => [t, data.model.tier_probabilities[t] ?? 0] as const);

  return (
    <>
      <div className="pt-8">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> All cities
        </Link>
      </div>

      <header className="mt-4 flex flex-col-reverse items-start justify-between gap-6 sm:flex-row sm:items-center">
        <div>
          <p className="label">{data.country}</p>
          <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">{data.city}</h1>
          <p className="mt-2 text-muted">
            #{data.rank} most expensive of {data.of} cities ·{" "}
            <span style={{ color: tierColor[data.avoscore.tier] }}>{tierLabel[data.avoscore.tier]}</span>
          </p>
          {data.source === "estimated" && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-avo-50 px-3 py-1 text-xs text-avo-800">
              <Sparkles className="size-3.5" /> Not in our dataset — prices estimated by Gemini
            </p>
          )}
          <div className="mt-5">
            <Link
              href={`/compare?a=${data.slug}`}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-4 py-2 text-sm hover:border-avo-200"
            >
              <ArrowLeftRight className="size-4" /> Compare with another city
            </Link>
          </div>
        </div>
        <AvoScoreRing score={data.avoscore.score} tier={data.avoscore.tier} />
      </header>

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Single adult" value={usd(data.monthly)} hint="per month, centre & suburbs blend" />
        <Stat label="Avg. take-home" value={usd(data.salary)} hint="per month, net" />
        <Stat
          label="Purchasing power"
          value={`${(data.salary / data.monthly).toFixed(1)}×`}
          hint="salary ÷ single-adult costs"
        />
        <Stat
          label="News mood"
          value={<span style={{ color: tone.color }}>{tone.label}</span>}
          hint={data.news?.article_count ? `${data.news.article_count} headlines, last 14 days` : "no recent headlines"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Section title="Your monthly budget">
            <HouseholdCalculator slug={data.slug} override={override} />
          </Section>
          <Section title="Why this score">
            <ScoreDrivers items={data.model.contributions} baseline={data.model.baseline} />
          </Section>
        </div>
        <div className="space-y-6">
          <Section title="Right now">
            <WeatherCard weather={data.weather} />
          </Section>
          <Section title="How the AvoScore adds up">
            <ScoreFormula snapshot={data} />
          </Section>
          <Section title="Tier confidence">
            <div className="space-y-2">
              {probs.map(([tier, p]) => (
                <div key={tier} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-2 text-sm">
                  <span>{tierLabel[tier]}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-line/60">
                    <div className="h-full rounded-full" style={{ width: `${p * 100}%`, background: tierColor[tier] }} />
                  </div>
                  <span className="text-right tabular-nums text-muted">{Math.round(p * 100)}%</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">Logistic-regression classifier, independent of the score above.</p>
          </Section>
        </div>
      </div>

      <Section title="What's happening locally" className="mt-6">
        <NewsFeed news={data.news} />
      </Section>

      <ChatPanel
        city={data.name}
        onResponse={(r) => {
          if (r.household && r.slug === data.slug) setOverride(r.household.inputs);
        }}
      />
    </>
  );
}
