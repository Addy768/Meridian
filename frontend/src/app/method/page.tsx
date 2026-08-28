"use client";

import { useEffect, useState } from "react";
import { api, ModelInfo, Tier, tierLabel } from "@/lib/api";

const FEATURE_LABEL: Record<string, string> = {
  rent_index: "Rent",
  price_to_income: "Price-to-income",
  grocery_index: "Groceries",
  restaurant_index: "Dining out",
  transport_index: "Transit",
  utilities_index: "Utilities & internet",
  lifestyle_index: "Lifestyle",
  purchasing_power: "Purchasing power",
};

const FORMULA = [
  ["0.70", "XGBoost cost score", "Trained on 8 engineered indices from 55 prices across 160 cities"],
  ["0.15", "News sentiment", "VADER compound score over the last 14 days of local headlines"],
  ["0.10", "Weather comfort", "Feels-like temperature, humidity, wind, rain and air quality"],
  ["0.05", "Purchasing power", "Average take-home pay relative to a single adult's costs"],
];

export default function MethodPage() {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  useEffect(() => {
    api.model().then(setInfo).catch(() => {});
  }, []);

  const importance = info ? Object.entries(info.feature_importance) : [];
  const maxImp = Math.max(...importance.map(([, v]) => v), 0.01);

  return (
    <div className="mx-auto max-w-3xl pt-10">
      <p className="label">How it works</p>
      <h1 className="font-display text-4xl font-semibold tracking-tight">The AvoScore</h1>
      <p className="mt-3 text-lg text-muted">
        A 0–10 affordability index: <strong className="text-low">≤3 low cost</strong>,{" "}
        <strong className="text-mid">4–7 mid</strong>, <strong className="text-high">8+ expensive</strong>. It blends
        what life costs with how livable the city feels right now.
      </p>

      <section className="card mt-8">
        <h2 className="font-display text-lg font-semibold">Weighted ensemble</h2>
        <ul className="mt-4 divide-y divide-line">
          {FORMULA.map(([w, name, desc]) => (
            <li key={name} className="flex gap-4 py-3">
              <span className="w-12 shrink-0 font-display text-xl font-semibold text-avo-600 tabular-nums">{w}</span>
              <span>
                <span className="font-medium">{name}</span>
                <span className="block text-sm text-muted">{desc}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">
          Each live signal is expressed on the cost model&apos;s scale, so neutral conditions leave the score unchanged and
          missing signals are simply dropped.
        </p>
      </section>

      {info && (
        <>
          <section className="card mt-6">
            <h2 className="font-display text-lg font-semibold">What drives cost</h2>
            <p className="text-sm text-muted">XGBoost feature importance (gain share).</p>
            <ul className="mt-4 space-y-2.5">
              {importance.map(([k, v]) => (
                <li key={k} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm">
                  <span>{FEATURE_LABEL[k] ?? k}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-line/60">
                    <div className="h-full rounded-full bg-avo-600" style={{ width: `${(v / maxImp) * 100}%` }} />
                  </div>
                  <span className="text-right tabular-nums text-muted">{Math.round(v * 100)}%</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="card mt-6">
            <h2 className="font-display text-lg font-semibold">Model performance</h2>
            <p className="text-sm text-muted">Held-out 25% of {info.rows} cities.</p>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              {[
                ["Regressor R²", info.regressor.r2.toFixed(2)],
                ["Regressor MAE", info.regressor.mae.toFixed(2)],
                ["Tier accuracy", `${Math.round(info.classifier.accuracy * 100)}%`],
              ].map(([l, v]) => (
                <div key={l} className="rounded-xl bg-cream py-3">
                  <p className="font-display text-2xl font-semibold tabular-nums">{v}</p>
                  <p className="text-xs text-muted">{l}</p>
                </div>
              ))}
            </div>
            <table className="mt-5 w-full text-sm">
              <thead>
                <tr className="text-left text-muted">
                  <th className="pb-2 font-medium">Tier</th>
                  <th className="pb-2 text-right font-medium">Precision</th>
                  <th className="pb-2 text-right font-medium">Recall</th>
                  <th className="pb-2 text-right font-medium">F1</th>
                  <th className="pb-2 text-right font-medium">Support</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular-nums">
                {(Object.entries(info.classifier.per_class) as [Tier, ModelInfo["classifier"]["per_class"][Tier]][]).map(([t, m]) => (
                  <tr key={t}>
                    <td className="py-2">{tierLabel[t]}</td>
                    <td className="py-2 text-right">{m.precision.toFixed(2)}</td>
                    <td className="py-2 text-right">{m.recall.toFixed(2)}</td>
                    <td className="py-2 text-right">{m["f1-score"].toFixed(2)}</td>
                    <td className="py-2 text-right">{m.support}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      <section className="card mt-6 text-sm text-muted">
        <h2 className="mb-2 font-display text-lg font-semibold text-ink">Data sources</h2>
        <p>
          Prices: crowd-sourced cost-of-living dataset (160 cities, USD). Weather: WeatherAPI.com or Open-Meteo. News:
          NewsData.io or Google News. Cities outside the dataset are estimated with Gemini and clearly labelled. Treat
          figures as planning estimates, not quotes.
        </p>
      </section>
    </div>
  );
}
