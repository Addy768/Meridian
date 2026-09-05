"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORY_LABEL } from "@/lib/format";
import { useMoney } from "@/lib/hooks";
import type { CitySnapshot } from "@/lib/types";
import { IndexRing } from "../IndexRing";

const VIEW = 560;

/** The index dial with the six cost categories radiating out as light spokes, length ∝ spend. */
export function Orbit({ city }: { city: CitySnapshot }) {
  const money = useMoney();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(VIEW);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const c = VIEW / 2;
  const entries = Object.entries(city.breakdown);
  const max = Math.max(...entries.map(([, v]) => v));
  const total = entries.reduce((s, [, v]) => s + v, 0);

  return (
    <div ref={box} className="relative mx-auto aspect-square w-full max-w-[560px]">
      <svg viewBox={`-80 -10 ${VIEW + 160} ${VIEW + 20}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="spoke" gradientUnits="userSpaceOnUse" x1={c} y1={c} x2={c + 200} y2={c}>
            <stop offset="0%" stopColor="var(--color-pulse)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--color-glow)" />
          </linearGradient>
        </defs>
        <circle cx={c} cy={c} r={c - 4} fill="none" stroke="var(--color-edge)" strokeDasharray="2 6" />
        {entries.map(([key, value], i) => {
          const a = (i / entries.length) * Math.PI * 2 - Math.PI / 2 + Math.PI / entries.length;
          const cos = Math.cos(a);
          const sin = Math.sin(a);
          const r0 = VIEW * 0.25;
          const r1 = r0 + 18 + Math.sqrt(value / max) * VIEW * 0.15;
          const rl = VIEW * 0.455;
          const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
          return (
            <g key={key} style={{ animation: `rise 1s var(--ease-out-expo) ${300 + i * 90}ms both` }}>
              <line x1={c + cos * r0} y1={c + sin * r0} x2={c + cos * r1} y2={c + sin * r1} stroke="var(--color-glow)" strokeOpacity={0.9} strokeWidth={2} />
              <line x1={c + cos * r1} y1={c + sin * r1} x2={c + cos * (rl - 18)} y2={c + sin * (rl - 18)} stroke="var(--color-dim)" strokeDasharray="1 5" />
              <circle cx={c + cos * r1} cy={c + sin * r1} r={10} fill="var(--color-pulse)" opacity={0.22} />
              <circle cx={c + cos * r1} cy={c + sin * r1} r={3.5} fill="var(--color-ice)" />
              <text x={c + cos * rl} y={c + sin * rl - 5} textAnchor={anchor} fill="var(--color-haze)" fontFamily="var(--font-mono)" fontSize={11} letterSpacing="0.14em">
                {CATEGORY_LABEL[key].toUpperCase()}
              </text>
              <text x={c + cos * rl} y={c + sin * rl + 15} textAnchor={anchor} fill="var(--color-ice)" fontSize={18} fontWeight={500}>
                {money(value)}
                <tspan fill="var(--color-dim)" fontFamily="var(--font-mono)" fontSize={11}>
                  {"  "}
                  {Math.round((value / total) * 100)}%
                </tspan>
              </text>
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <IndexRing score={city.index.score} tier={city.index.tier} size={Math.round(width * 0.46 * (VIEW / (VIEW + 160)))} />
      </div>
    </div>
  );
}
