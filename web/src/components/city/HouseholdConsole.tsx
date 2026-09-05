"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { data } from "@/lib/data";
import { CATEGORY_LABEL } from "@/lib/format";
import { useMoney } from "@/lib/hooks";
import { usePrefs } from "@/lib/prefs";
import { useAppContext } from "@/lib/store";
import type { Household, HouseholdInputs } from "@/lib/types";

const DEFAULTS: HouseholdInputs = { adults: 1, kids: 0, cars: 0, housing: "rent", area: "centre" };

function Counter({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between border-b border-edge py-3">
      <span className="hud">{label}</span>
      <div className="flex items-center gap-1 font-mono">
        <button
          onClick={() => onChange(value - 1)}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          className="size-7 text-haze transition hover:text-ice disabled:opacity-20"
        >
          −
        </button>
        <span className="w-6 text-center text-lg text-ice tabular-nums">{value}</span>
        <button
          onClick={() => onChange(value + 1)}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
          className="size-7 text-haze transition hover:text-ice disabled:opacity-20"
        >
          +
        </button>
      </div>
    </div>
  );
}

function Switch<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex items-center justify-between border-b border-edge py-3">
      <span className="hud">{label}</span>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {options.map(([v, l]) => (
          <button
            key={v}
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={clsx(
              "hud rounded-sm px-2.5 py-1 transition",
              value === v ? "bg-pulse/25 !text-ice ring-1 ring-pulse/60" : "hover:!text-ice",
            )}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

export function HouseholdConsole({ slug }: { slug: string }) {
  const money = useMoney();
  const { currency } = usePrefs();
  const { household: fromGuide } = useAppContext();
  const [inputs, setInputs] = useState<HouseholdInputs>(DEFAULTS);
  const [result, setResult] = useState<Household | null>(null);

  useEffect(() => {
    if (fromGuide) setInputs(fromGuide.inputs);
  }, [fromGuide]);

  useEffect(() => {
    let live = true;
    data.household(slug, inputs, currency).then((r) => live && setResult(r));
    return () => {
      live = false;
    };
  }, [slug, inputs, currency]);

  const set = <K extends keyof HouseholdInputs>(k: K, v: HouseholdInputs[K]) => setInputs((s) => ({ ...s, [k]: v }));
  const lines = result ? Object.entries(result.lines).filter(([, v]) => v > 0) : [];
  const max = Math.max(...lines.map(([, v]) => v), 1);
  const share = result?.income_share ?? null;
  const shareColor = share === null ? "var(--color-dim)" : share > 1 ? "var(--color-high)" : share > 0.7 ? "var(--color-mid)" : "var(--color-low)";

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,15rem)_1fr]">
      <div>
        <Counter label="Adults" value={inputs.adults} min={1} max={4} onChange={(n) => set("adults", n)} />
        <Counter label="Kids" value={inputs.kids} min={0} max={6} onChange={(n) => set("kids", n)} />
        <Counter label="Cars" value={inputs.cars} min={0} max={3} onChange={(n) => set("cars", n)} />
        <Switch label="Home" value={inputs.housing} options={[["rent", "Rent"], ["buy", "Buy"]]} onChange={(v) => set("housing", v)} />
        <Switch label="Area" value={inputs.area} options={[["centre", "Centre"], ["outside", "Suburbs"]]} onChange={(v) => set("area", v)} />
        <button onClick={() => setInputs(DEFAULTS)} className="hud mt-4 hover:!text-ice">
          ↺ Reset
        </button>
      </div>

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
        {fromGuide && (
          <p className="hud mt-5 !text-glow">● Set by the guide from your description</p>
        )}
      </div>
    </div>
  );
}
