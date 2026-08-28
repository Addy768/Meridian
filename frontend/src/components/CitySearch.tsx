"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import clsx from "clsx";
import { CitySummary } from "@/lib/api";
import { useCities } from "@/lib/useCities";
import { TierBadge } from "./AvoScoreRing";

interface Props {
  onSelect?: (city: CitySummary) => void;
  placeholder?: string;
  large?: boolean;
}

export function CitySearch({ onSelect, placeholder = "Search a city — Toronto, Lisbon, Tokyo…", large }: Props) {
  const router = useRouter();
  const { cities } = useCities();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    if (!cities || !q.trim()) return [];
    const needle = q.trim().toLowerCase();
    return cities
      .filter((c) => c.name.toLowerCase().includes(needle))
      .sort((a, b) => Number(!a.city.toLowerCase().startsWith(needle)) - Number(!b.city.toLowerCase().startsWith(needle)))
      .slice(0, 7);
  }, [cities, q]);

  const choose = (city: CitySummary | null) => {
    setOpen(false);
    if (city) {
      setQ(onSelect ? city.name : "");
      onSelect ? onSelect(city) : router.push(`/city/${city.slug}`);
    } else if (q.trim()) {
      // Not in the dataset — the backend estimates it with Gemini when configured
      router.push(`/city/${encodeURIComponent(q.trim())}`);
    }
    inputRef.current?.blur();
  };

  return (
    <div className="relative w-full">
      <div
        className={clsx(
          "flex items-center gap-3 rounded-2xl border border-line bg-paper px-4 shadow-sm focus-within:border-avo-400 focus-within:ring-4 focus-within:ring-avo-100",
          large ? "h-14" : "h-11",
        )}
      >
        <Search className="size-5 shrink-0 text-muted" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, matches.length - 1));
            if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
            if (e.key === "Enter") choose(matches[active] ?? null);
            if (e.key === "Escape") setOpen(false);
          }}
          placeholder={placeholder}
          className={clsx("w-full bg-transparent outline-none placeholder:text-muted/70", large && "text-lg")}
          aria-label="Search cities"
        />
      </div>
      {open && matches.length > 0 && (
        <ul className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-line bg-paper py-1 shadow-lg">
          {matches.map((c, i) => (
            <li key={c.slug}>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(c)}
                onMouseEnter={() => setActive(i)}
                className={clsx(
                  "flex w-full items-center justify-between px-4 py-2.5 text-left",
                  i === active && "bg-avo-50",
                )}
              >
                <span>
                  <span className="font-medium">{c.city}</span>
                  <span className="text-muted">, {c.country}</span>
                </span>
                <TierBadge tier={c.tier} score={c.score} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
