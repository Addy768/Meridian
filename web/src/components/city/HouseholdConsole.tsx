"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { data } from "@/lib/data";
import { CATEGORY_LABEL } from "@/lib/format";
import { useMoney } from "@/lib/hooks";
import { DEFAULT_HOUSEHOLD, setPrefs, usePrefs } from "@/lib/prefs";
import { useAppContext } from "@/lib/store";
import type { Household, HouseholdInputs } from "@/lib/types";
import { HouseholdControls } from "../HouseholdControls";

const KEYS = ["adults", "kids", "cars", "housing", "area"] as const;
const sameHousehold = (a: HouseholdInputs, b: HouseholdInputs) => KEYS.every((k) => a[k] === b[k]);

export function HouseholdConsole({ slug }: { slug: string }) {
  const money = useMoney();
  const { currency, household: inputs } = usePrefs();
  const { household: fromGuide } = useAppContext();
  const [result, setResult] = useState<Household | null>(null);
  const [error, setError] = useState<string | null>(null);

  // The guide can set the household from a plain-English description
  useEffect(() => {
    if (fromGuide) setPrefs({ household: fromGuide.inputs });
  }, [fromGuide]);

  useEffect(() => {
    let live = true;
    data
      .household(slug, inputs, currency)
      .then((r) => live && (setResult(r), setError(null)))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [slug, inputs, currency]);

  const lines = result ? Object.entries(result.lines).filter(([, v]) => v > 0) : [];
  const max = Math.max(...lines.map(([, v]) => v), 1);
  const share = result?.income_share ?? null;
  const shareColor = share === null ? "var(--color-dim)" : share > 1 ? "var(--color-high)" : share > 0.7 ? "var(--color-mid)" : "var(--color-low)";

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,15rem)_1fr]">
      <HouseholdControls
        value={inputs}
        onChange={(household) => setPrefs({ household })}
        onReset={() => setPrefs({ household: DEFAULT_HOUSEHOLD })}
      />

      <div className={clsx("transition-opacity duration-300", !result && "opacity-30")}>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="hud">Monthly budget</p>
            <p className="glow-text mt-1 text-5xl font-medium tracking-tight tabular-nums">{result ? money(result.total) : "—"}</p>
            {result && (
              <p className="mt-1 font-mono text-xs text-haze">
                range {money(result.range[0])} – {money(result.range[1])}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="hud">Of local take-home</p>
            <p className="mt-1 text-3xl font-medium tabular-nums" style={{ color: shareColor }}>
              {share === null ? "—" : `${Math.round(share * 100)}%`}
            </p>
            {result && <p className="font-mono text-xs text-haze">{money(result.local_income)} / mo</p>}
          </div>
        </div>

        {share !== null && (
          <div className="relative mt-5 h-1 bg-edge">
            <div className="absolute inset-y-0 left-0 transition-all duration-700" style={{ width: `${Math.min(share, 1.5) / 1.5 * 100}%`, background: shareColor }} />
            <div className="absolute -top-1 h-3 w-px bg-ice" style={{ left: `${100 / 1.5}%` }} title="100% of take-home" />
          </div>
        )}

        <ul className="mt-7 space-y-3">
          {lines.map(([k, v]) => (
            <li key={k} className="grid grid-cols-[6.5rem_1fr_5.5rem] items-center gap-3">
              <span className="hud">{CATEGORY_LABEL[k]}</span>
              <div className="h-px bg-edge">
                <div className="h-px bg-glow shadow-[0_0_8px_var(--color-pulse)] transition-all duration-700 ease-out-expo" style={{ width: `${(v / max) * 100}%` }} />
              </div>
              <span className="text-right tabular-nums">{money(v)}</span>
            </li>
          ))}
        </ul>

        {result && (
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 border-t border-edge pt-4 font-mono text-xs">
            <div>
              <dt className="hud !text-[10px]">Home</dt>
              <dd className="text-ice">
                {result.bedrooms} bedroom{result.bedrooms > 1 ? "s" : ""} · {result.inputs.area === "centre" ? "centre" : "suburbs"}
              </dd>
            </div>
            {result.purchase && (
              <>
                <div>
                  <dt className="hud !text-[10px]">Purchase price</dt>
                  <dd className="text-ice">{money(result.purchase.price)}</dd>
                </div>
                <div>
                  <dt className="hud !text-[10px]">Deposit needed</dt>
                  <dd className="text-ice">{money(result.purchase.down_payment)}</dd>
                </div>
              </>
            )}
          </dl>
        )}
        {error && <p className="mt-4 text-sm text-high">{error}</p>}
        {result && (
          <button onClick={() => window.print()} className="hud no-print mt-5 hover:!text-ice">
            ⎙ Print this budget
          </button>
        )}
        {fromGuide && sameHousehold(fromGuide.inputs, inputs) && (
          <p className="hud mt-5 !text-glow">● Set by the guide from your description</p>
        )}
      </div>
    </div>
  );
}
