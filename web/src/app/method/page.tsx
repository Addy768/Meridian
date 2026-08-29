"use client";

import { Tunnel } from "@/gl/Tunnel";
import { Panel, Skeleton } from "@/components/Panel";
import { Reveal } from "@/components/Reveal";
import { data } from "@/lib/data";
import { TIER } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import type { Tier } from "@/lib/types";

const FEATURE: Record<string, string> = {
  rent_index: "Rent",
  price_to_income: "Price-to-income",
  grocery_index: "Groceries",
  restaurant_index: "Dining",
  transport_index: "Transit",
  utilities_index: "Utilities",
  lifestyle_index: "Lifestyle",
  purchasing_power: "Purchasing power",
};

const PIPELINE = [
  ["Collect", "55 prices per city — rent, groceries, transit, leisure — plus average net pay."],
  ["Compose", "Roll prices into a single-adult monthly basket across six categories."],
  ["Engineer", "Eight log-scaled indices: rent, price-to-income, groceries, dining, transit, utilities, lifestyle, purchasing power."],
  ["Model", "XGBoost learns a 0–10 cost score; a logistic classifier independently assigns the tier."],
  ["Sense", "Live weather comfort and 14 days of headline sentiment are fetched per city."],
  ["Blend", "Signals nudge the model score into the Meridian Index; missing signals drop out cleanly."],
];

export default function MethodPage() {
  const { data: info } = useAsync(() => data.model(), []);
  const importance = info ? Object.entries(info.feature_importance) : [];
  const top = Math.max(...importance.map(([, v]) => v), 0.01);

  return (
    <>
      <Tunnel mode="drift" intensity={0.3} />
      <main className="mx-auto max-w-5xl px-5 pt-28 pb-40 sm:px-8">
        <p className="hud rise">Method</p>
        <h1 className="rise glow-text mt-4 text-5xl font-medium tracking-tight sm:text-7xl" style={{ animationDelay: "80ms" }}>
          How the index is made
        </h1>
        <p className="rise mt-5 max-w-2xl text-lg text-ice/80" style={{ animationDelay: "160ms" }}>
          A 0–10 measure of how much pressure a city puts on your wallet — what life costs, read alongside how livable it
          feels right now.
        </p>

        <div className="mt-10 flex flex-wrap gap-8">
          {(Object.keys(TIER) as Tier[]).map((t) => (
            <div key={t} className="border-l-2 pl-4" style={{ borderColor: TIER[t].color }}>
              <p className="hud" style={{ color: TIER[t].color }}>
                {TIER[t].name}
              </p>
              <p className="font-mono text-sm text-haze">{TIER[t].range}</p>
            </div>
          ))}
        </div>

        <ol className="mt-16 grid gap-px bg-edge sm:grid-cols-2 lg:grid-cols-3">
          {PIPELINE.map(([title, body], i) => (
            <Reveal as="li" key={title} delay={i * 60} className="bg-void p-6">
              <p className="hud">0{i + 1}</p>
              <p className="mt-3 text-xl font-medium">{title}</p>
              <p className="mt-2 text-haze">{body}</p>
            </Reveal>
          ))}
        </ol>

        <Reveal className="mt-16">
          <Panel label="The blend">
            <p className="font-mono text-sm leading-loose text-glow sm:text-base">
              index = 0.70·cost_model + 0.15·news_mood + 0.10·weather_comfort + 0.05·purchasing_power
            </p>
            <p className="mt-4 text-haze">
              Each live signal is expressed on the cost model&apos;s scale — the model score nudged by that signal — so
              neutral conditions leave the score unchanged.
            </p>
          </Panel>
        </Reveal>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Reveal>
            <Panel label="What drives cost" aside="gain share">
              {!info ? (
                <Skeleton className="h-60" />
              ) : (
                <ul className="space-y-3">
                  {importance.map(([k, v]) => (
                    <li key={k} className="grid grid-cols-[8.5rem_1fr_3rem] items-center gap-3">
                      <span className="text-sm">{FEATURE[k] ?? k}</span>
                      <div className="h-px bg-edge">
                        <div className="h-[3px] -translate-y-px bg-glow shadow-[0_0_8px_var(--color-pulse)]" style={{ width: `${(v / top) * 100}%` }} />
                      </div>
                      <span className="text-right font-mono text-sm text-haze tabular-nums">{Math.round(v * 100)}%</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </Reveal>
          <Reveal delay={100}>
            <Panel label="Held-out performance" aside={info ? `${info.rows} cities · 25% test` : ""}>
              {!info ? (
                <Skeleton className="h-60" />
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-px bg-edge">
                    {[
                      ["R²", info.regressor.r2.toFixed(2)],
                      ["MAE", info.regressor.mae.toFixed(2)],
                      ["Tier acc.", `${Math.round(info.classifier.accuracy * 100)}%`],
                    ].map(([k, v]) => (
                      <div key={k} className="bg-void/80 px-4 py-4">
                        <p className="hud !text-[10px]">{k}</p>
                        <p className="glow-text mt-1 text-3xl font-medium tabular-nums">{v}</p>
                      </div>
                    ))}
                  </div>
                  <table className="mt-6 w-full font-mono text-sm">
                    <thead>
                      <tr className="hud !text-[10px]">
                        <th className="pb-2 text-left font-normal">Tier</th>
                        <th className="pb-2 text-right font-normal">Prec.</th>
                        <th className="pb-2 text-right font-normal">Recall</th>
                        <th className="pb-2 text-right font-normal">F1</th>
                        <th className="pb-2 text-right font-normal">n</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {(Object.keys(TIER) as Tier[]).map((t) => {
                        const m = info.classifier.per_class[t];
                        return (
                          <tr key={t} className="border-t border-edge">
                            <td className="py-2" style={{ color: TIER[t].color }}>
                              {TIER[t].name}
                            </td>
                            <td className="py-2 text-right">{m.precision.toFixed(2)}</td>
                            <td className="py-2 text-right">{m.recall.toFixed(2)}</td>
                            <td className="py-2 text-right">{m["f1-score"].toFixed(2)}</td>
                            <td className="py-2 text-right text-haze">{m.support}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </>
              )}
            </Panel>
          </Reveal>
        </div>

        <Reveal className="mt-5">
          <Panel label="Sources & limits">
            <div className="grid gap-6 text-haze sm:grid-cols-3">
              <p>
                <span className="hud mb-2 block !text-ice">Prices</span>
                Crowd-sourced cost-of-living data for 160 cities, in USD.
              </p>
              <p>
                <span className="hud mb-2 block !text-ice">Signals</span>
                Weather from WeatherAPI or Open-Meteo; headlines from NewsData or Google News, scored with VADER.
              </p>
              <p>
                <span className="hud mb-2 block !text-ice">Limits</span>
                Planning estimates, not quotes. Off-atlas cities are AI-estimated and labelled as such.
              </p>
            </div>
          </Panel>
        </Reveal>
      </main>
    </>
  );
}
