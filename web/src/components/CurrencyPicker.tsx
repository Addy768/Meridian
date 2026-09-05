"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { data } from "@/lib/data";
import { setPrefs, usePrefs } from "@/lib/prefs";

const FEATURED = ["USD", "CAD", "EUR", "GBP", "INR", "AUD", "JPY"];

export function CurrencyPicker() {
  const { currency } = usePrefs();
  const [open, setOpen] = useState(false);
  const [codes, setCodes] = useState<string[]>(FEATURED);
  const [filter, setFilter] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    data.currencies().then(setCodes).catch(() => {});
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const ordered = [...FEATURED.filter((c) => codes.includes(c)), ...codes.filter((c) => !FEATURED.includes(c))].filter((c) =>
    c.toLowerCase().includes(filter.toLowerCase()),
  );

  const pick = (code: string) => {
    setPrefs({ currency: code });
    setOpen(false);
    setFilter("");
  };

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Currency: ${currency}`}
        className="hud rounded-sm border border-edge px-2 py-1 transition hover:!text-ice"
      >
        {currency} ▾
      </button>
      {open && (
        <div className="glass absolute top-full right-0 z-50 mt-2 w-40 rounded-sm p-1.5">
          <input
            autoFocus
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ordered[0] && pick(ordered[0])}
            placeholder="Filter"
            aria-label="Filter currencies"
            className="mb-1 w-full rounded-sm bg-void/60 px-2 py-1.5 font-mono text-xs uppercase outline-none placeholder:text-dim"
          />
          <ul role="listbox" className="max-h-64 overflow-y-auto">
            {ordered.map((code) => (
              <li key={code}>
                <button
                  role="option"
                  aria-selected={code === currency}
                  onClick={() => pick(code)}
                  className={clsx(
                    "w-full rounded-sm px-2 py-1.5 text-left font-mono text-xs tracking-wider transition hover:bg-pulse/15",
                    code === currency ? "text-glow" : "text-haze",
                  )}
                >
                  {code}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
