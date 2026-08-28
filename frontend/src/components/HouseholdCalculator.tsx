"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import clsx from "clsx";
import { api, Household, HouseholdInputs, usd } from "@/lib/api";
import { CostBreakdown } from "./CostBreakdown";

const DEFAULTS: HouseholdInputs = { adults: 1, kids: 0, cars: 0, housing: "rent", area: "centre" };

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-line px-3 py-2">
      <span className="text-sm">{label}</span>
      <div className="flex items-center gap-2">
        <button
          aria-label={`Fewer ${label}`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
          className="flex size-7 items-center justify-center rounded-full border border-line disabled:opacity-30"
        >
          <Minus className="size-3.5" />
        </button>
        <span className="w-4 text-center font-medium tabular-nums">{value}</span>
        <button
          aria-label={`More ${label}`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
          className="flex size-7 items-center justify-center rounded-full border border-line disabled:opacity-30"
        >
          <Plus className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

function Toggle<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-xl border border-line p-1 text-sm">
      {options.map(([v, label]) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={clsx("flex-1 rounded-lg py-1.5 transition", value === v ? "bg-avo-800 text-avo-50" : "text-muted hover:text-ink")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function HouseholdCalculator({ slug, override }: { slug: string; override?: HouseholdInputs | null }) {
  const [inputs, setInputs] = useState<HouseholdInputs>(DEFAULTS);
  const [result, setResult] = useState<Household | null>(null);

  useEffect(() => {
    if (override) setInputs(override);
  }, [override]);

  useEffect(() => {
    let live = true;
    api.household(slug, inputs).then((r) => live && setResult(r)).catch(() => {});
    return () => {
      live = false;
    };
  }, [slug, inputs]);

  const set = <K extends keyof HouseholdInputs>(k: K, v: HouseholdInputs[K]) => setInputs((s) => ({ ...s, [k]: v }));
  const share = result?.income_share;

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,15rem)_1fr]">
      <div className="space-y-2.5">
        <Stepper label="Adults" value={inputs.adults} min={1} max={4} onChange={(v) => set("adults", v)} />
        <Stepper label="Kids" value={inputs.kids} min={0} max={6} onChange={(v) => set("kids", v)} />
        <Stepper label="Cars" value={inputs.cars} min={0} max={3} onChange={(v) => set("cars", v)} />
        <Toggle value={inputs.housing} options={[["rent", "Rent"], ["buy", "Buy"]]} onChange={(v) => set("housing", v)} />
        <Toggle value={inputs.area} options={[["centre", "Downtown"], ["outside", "Suburbs"]]} onChange={(v) => set("area", v)} />
      </div>

      <div className={clsx("transition-opacity", !result && "opacity-40")}>
        {result && (
          <>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="label">Estimated monthly budget</p>
                <p className="font-display text-4xl font-semibold tabular-nums">{usd(result.total)}</p>
                <p className="text-sm text-muted">
                  Likely range {usd(result.range[0])} – {usd(result.range[1])}
                </p>
              </div>
              {share !== null && share !== undefined && (
                <div className="text-right">
                  <p className="label">vs. local take-home pay</p>
                  <p
                    className="font-display text-2xl font-semibold tabular-nums"
                    style={{ color: share > 1 ? "var(--color-high)" : share > 0.7 ? "var(--color-mid)" : "var(--color-low)" }}
                  >
                    {Math.round(share * 100)}%
                  </p>
                  <p className="text-xs text-muted">of {usd(result.local_income)} / month</p>
                </div>
              )}
            </div>
            <CostBreakdown lines={result.lines} />
          </>
        )}
      </div>
    </div>
  );
}
