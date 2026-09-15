"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { data } from "@/lib/data";
import { CATEGORY_LABEL } from "@/lib/format";
import { useMoney } from "@/lib/hooks";
import { usePrefs } from "@/lib/prefs";
import type { CitySnapshot, SalaryEquivalent } from "@/lib/types";

/** "I earn X in A — what do I need in B?" for the viewer's saved household. */
export function SalaryBridge({ a, b }: { a: CitySnapshot; b: CitySnapshot }) {
  const money = useMoney();
  const { currency, household } = usePrefs();
  const [salary, setSalary] = useState(() => Math.round((a.salary * Math.min(household.adults, 2)) / 100) * 100 || 4000);
  const [result, setResult] = useState<SalaryEquivalent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!salary) return;
    let live = true;
    const timer = setTimeout(() => {
      data
        .equivalent(a.slug, b.slug, household, salary, currency)
        .then((r) => live && (setResult(r), setError(null)))
        .catch((e: Error) => live && setError(e.message));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [a.slug, b.slug, household, salary, currency]);

  const who = [`${household.adults} adult${household.adults > 1 ? "s" : ""}`];
  if (household.kids) who.push(`${household.kids} kid${household.kids > 1 ? "s" : ""}`);
  if (household.cars) who.push(`${household.cars} car${household.cars > 1 ? "s" : ""}`);

  const lines = result ? Object.entries(result.lines).filter(([, p]) => p.origin || p.destination) : [];
  const shift = result ? result.same_lifestyle - result.salary : 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,18rem)_1fr]">
      <div>
        <label className="block">
          <span className="hud">Household take-home in {a.city}</span>
          <div className="mt-2 flex items-center gap-2 border-b border-edge pb-2 focus-within:border-pulse">
            <span className="font-mono text-haze">{currency}</span>
            <input
              type="number"
              min={0}
              step={100}
              value={salary}
              onChange={(e) => setSalary(Math.max(0, Number(e.target.value)))}
              className="w-full bg-transparent text-3xl font-medium text-ice tabular-nums outline-none"
              aria-label={`Monthly take-home pay in ${a.city}`}
            />
          </div>
        </label>
        <p className="mt-3 text-sm text-haze">
          per month, for {who.join(", ")} · {household.housing === "buy" ? "buying" : "renting"}{" "}
          {household.area === "centre" ? "in the centre" : "in the suburbs"}. Change the household on any city page or in
          Discover.
        </p>
        {result && (
          <p className="mt-4 font-mono text-xs text-dim">
            Leaves {money(result.leftover)} a month in {a.city} after costs of {money(result.origin.household_total)}.
          </p>
        )}
      </div>

      <div className={clsx("transition-opacity", !result && "opacity-40")}>
        {error && <p className="text-sm text-high">{error}</p>}
        {result && (
          <>
            <div className="grid gap-px bg-edge sm:grid-cols-2">
              <div className="bg-void/80 p-5">
                <p className="hud">Same lifestyle</p>
                <p className="glow-text mt-1 text-4xl font-medium tabular-nums">{money(result.same_lifestyle)}</p>
                <p className="mt-1 text-sm text-haze">
                  Keeps {money(result.leftover)} spare each month.{" "}
                  <span className={shift > 0 ? "text-high" : "text-low"}>
                    {shift > 0 ? "+" : "−"}
                    {money(Math.abs(shift))}
                  </span>{" "}
                  vs now.
                </p>
              </div>
              <div className="bg-void/80 p-5">
                <p className="hud">Same savings rate</p>
                <p className="mt-1 text-4xl font-medium tabular-nums">
                  {result.same_savings_rate === null ? "—" : money(result.same_savings_rate)}
                </p>
                <p className="mt-1 text-sm text-haze">
                  {b.city} costs {result.cost_ratio === null ? "—" : `${Math.round(result.cost_ratio * 100)}%`} of {a.city} for
                  this household.
                </p>
              </div>
            </div>

            {result.vs_local_income !== null && (
              <p className="mt-4 text-sm text-haze">
                Typical take-home for this household in {b.city} is {money(result.destination_local_income)}, so you&apos;d
                need{" "}
                <span className={result.vs_local_income > 1 ? "text-high" : "text-low"}>
                  {Math.round(result.vs_local_income * 100)}%
                </span>{" "}
                of a local wage.
              </p>
            )}

            <ul className="mt-6 space-y-2.5">
              <li className="hud grid grid-cols-[6.5rem_1fr_1fr_5rem] gap-3 border-b border-edge pb-2 !text-[10px]">
                <span />
                <span className="text-right">{a.city}</span>
                <span className="text-right">{b.city}</span>
                <span className="text-right">Change</span>
              </li>
              {lines.map(([k, p]) => {
                const d = p.destination - p.origin;
                return (
                  <li key={k} className="grid grid-cols-[6.5rem_1fr_1fr_5rem] items-baseline gap-3 font-mono text-sm tabular-nums">
                    <span className="hud">{CATEGORY_LABEL[k]}</span>
                    <span className="text-right text-haze">{money(p.origin)}</span>
                    <span className="text-right text-ice">{money(p.destination)}</span>
                    <span className={clsx("text-right text-xs", d > 0 ? "text-high" : d < 0 ? "text-low" : "text-dim")}>
                      {d === 0 ? "—" : `${d > 0 ? "+" : "−"}${money(Math.abs(d))}`}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
