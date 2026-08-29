"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { TIER } from "@/lib/format";
import { useCities } from "@/lib/hooks";
import type { CitySummary } from "@/lib/types";
import { Corners } from "./Panel";

interface Props {
  onSelect?: (c: CitySummary) => void;
  placeholder?: string;
  size?: "lg" | "md";
  autoFocus?: boolean;
}

export function CitySearch({ onSelect, placeholder = "Search 160 cities", size = "md", autoFocus }: Props) {
  const router = useRouter();
  const { cities } = useCities();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const results = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!cities || !n) return [];
    return cities
      .filter((c) => c.name.toLowerCase().includes(n))
      .sort((a, b) => Number(!a.city.toLowerCase().startsWith(n)) - Number(!b.city.toLowerCase().startsWith(n)))
      .slice(0, 6);
  }, [cities, q]);

  const go = (c?: CitySummary) => {
    setOpen(false);
    if (c) {
      setQ(onSelect ? c.city : "");
      if (onSelect) onSelect(c);
      else router.push(`/city/${c.slug}`);
    } else if (q.trim() && !onSelect) {
      router.push(`/city/${encodeURIComponent(q.trim())}`);
    }
  };

  return (
    <div className="relative">
      <label
        className={clsx(
          "glass relative flex items-center gap-3 rounded-sm px-4 transition focus-within:shadow-[0_0_50px_-10px_rgba(61,107,255,0.7)]",
          size === "lg" ? "h-14" : "h-11",
        )}
      >
        <Corners />
        <span className="hud !text-pulse">Find</span>
        <input
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 140)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            }
            if (e.key === "Enter") go(results[active]);
          }}
          placeholder={placeholder}
          aria-label="Search cities"
          role="combobox"
          aria-expanded={open && results.length > 0}
          className={clsx("h-full flex-1 bg-transparent text-ice outline-none placeholder:text-dim", size === "lg" && "text-lg")}
        />
        <span className="hud hidden !text-dim sm:block">↵</span>
      </label>

      {open && results.length > 0 && (
        <ul role="listbox" className="glass absolute z-30 mt-1.5 w-full rounded-sm py-1.5">
          {results.map((c, i) => (
            <li key={c.slug} role="option" aria-selected={i === active}>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(c)}
                className={clsx(
                  "flex w-full items-center justify-between gap-3 px-4 py-2 text-left transition",
                  i === active && "bg-pulse/15",
                )}
              >
                <span className="truncate">
                  {c.city}
                  <span className="text-dim"> · {c.country}</span>
                </span>
                <span className="flex items-center gap-2 font-mono text-sm tabular-nums" style={{ color: TIER[c.tier].color }}>
                  {c.score.toFixed(1)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
