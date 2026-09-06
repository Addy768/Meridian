"use client";

import { useState } from "react";
import clsx from "clsx";
import type { HouseholdInputs } from "@/lib/types";

function Counter({ label, value, min, max, onChange, hint }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; hint?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-edge py-3">
      <span className="hud" title={hint}>
        {label}
      </span>
      <div className="flex items-center gap-1 font-mono">
        <button
          onClick={() => onChange(value - 1)}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          className="size-7 text-haze transition hover:text-ice disabled:opacity-20"
        >
          −
        </button>
        <span className="w-6 text-center text-lg text-ice tabular-nums" aria-live="polite">
          {value}
        </span>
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
            className={clsx("hud rounded-sm px-2.5 py-1 transition", value === v ? "bg-pulse/25 !text-ice ring-1 ring-pulse/60" : "hover:!text-ice")}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, step, format, onChange }: { label: string; value: number; min: number; max: number; step: number; format: (n: number) => string; onChange: (n: number) => void }) {
  return (
    <label className="block border-b border-edge py-3">
      <span className="flex items-baseline justify-between">
        <span className="hud">{label}</span>
        <span className="font-mono text-sm text-ice tabular-nums">{format(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-[var(--color-pulse)]"
      />
    </label>
  );
}

/** Inputs shared by the city budget console and the Discover page. */
export function HouseholdControls({ value, onChange, onReset }: { value: HouseholdInputs; onChange: (h: HouseholdInputs) => void; onReset?: () => void }) {
  const [advanced, setAdvanced] = useState(false);
  const set = <K extends keyof HouseholdInputs>(k: K, v: HouseholdInputs[K]) => {
    const next = { ...value, [k]: v };
    // keep dependent fields valid
    if (next.young_kids != null) next.young_kids = Math.min(next.young_kids, next.kids);
    if (next.earners != null) next.earners = Math.min(next.earners, next.adults);
    onChange(next);
  };

  const youngKids = value.young_kids ?? Math.ceil(value.kids / 2);
  const earners = value.earners ?? Math.min(value.adults, 2);

  return (
    <div>
      <Counter label="Adults" value={value.adults} min={1} max={4} onChange={(n) => set("adults", n)} />
      <Counter label="Kids" value={value.kids} min={0} max={6} onChange={(n) => set("kids", n)} />
      <Counter label="Cars" value={value.cars} min={0} max={3} onChange={(n) => set("cars", n)} />
      <Switch label="Home" value={value.housing} options={[["rent", "Rent"], ["buy", "Buy"]]} onChange={(v) => set("housing", v)} />
      <Switch label="Area" value={value.area} options={[["centre", "Centre"], ["outside", "Suburbs"]]} onChange={(v) => set("area", v)} />

      <button onClick={() => setAdvanced((a) => !a)} aria-expanded={advanced} className="hud mt-4 hover:!text-ice">
        {advanced ? "▾" : "▸"} Fine-tune
      </button>
      {advanced && (
        <div className="mt-1">
          {value.kids > 0 && (
            <Counter label="Under 6" hint="Children in paid daycare" value={youngKids} min={0} max={value.kids} onChange={(n) => set("young_kids", n)} />
          )}
          <Counter label="Earners" hint="Adults earning the local average" value={earners} min={0} max={value.adults} onChange={(n) => set("earners", n)} />
          {value.housing === "buy" && (
            <>
              <Slider
                label="Deposit"
                value={value.down_payment ?? 0.2}
                min={0.05}
                max={0.5}
                step={0.05}
                format={(n) => `${Math.round(n * 100)}%`}
                onChange={(n) => set("down_payment", n)}
              />
              <Slider
                label="Mortgage"
                value={value.mortgage_years ?? 25}
                min={10}
                max={35}
                step={5}
                format={(n) => `${n} yrs`}
                onChange={(n) => set("mortgage_years", n)}
              />
            </>
          )}
        </div>
      )}
      {onReset && (
        <button onClick={onReset} className="hud mt-4 ml-4 hover:!text-ice">
          ↺ Reset
        </button>
      )}
    </div>
  );
}
