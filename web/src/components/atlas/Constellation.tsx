"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TIER } from "@/lib/format";
import { useMoney } from "@/lib/hooks";
import type { CitySummary } from "@/lib/types";

/** "Nice" round values (1, 2, 3, 5 × 10ⁿ) inside a range, for a log axis in any currency. */
function logTicks(lo: number, hi: number) {
  const ticks: number[] = [];
  for (let p = 10 ** Math.floor(Math.log10(lo)); p <= hi; p *= 10) {
    for (const m of [1, 2, 3, 5]) if (m * p >= lo && m * p <= hi) ticks.push(m * p);
  }
  return ticks.length > 6 ? ticks.filter((_, i) => i % 2 === 0) : ticks;
}

const W = 1000;
const H = 600;
const PAD = { l: 56, r: 24, t: 24, b: 48 };

/**
 * Every city as a star: x = monthly cost (log), y = purchasing power (pay ÷ cost).
 * Upper-left is the sweet spot — cheap to live in, well paid relative to prices.
 */
export function Constellation({ cities, highlight }: { cities: CitySummary[]; highlight?: Set<string> }) {
  const money = useMoney();
  const router = useRouter();
  const [hover, setHover] = useState<CitySummary | null>(null);

  const { points, xTicks, yTicks, x, y } = useMemo(() => {
    const costs = cities.map((c) => Math.log(c.monthly));
    const power = cities.map((c) => c.salary / c.monthly);
    const [cx0, cx1] = [Math.min(...costs), Math.max(...costs)];
    const py1 = Math.max(...power) * 1.05;
    const x = (m: number) => PAD.l + ((Math.log(m) - cx0) / (cx1 - cx0)) * (W - PAD.l - PAD.r);
    const y = (p: number) => H - PAD.b - (p / py1) * (H - PAD.t - PAD.b);
    return {
      x,
      y,
      points: cities.map((c) => ({ c, px: x(c.monthly), py: y(c.salary / c.monthly) })),
      xTicks: logTicks(Math.exp(cx0), Math.exp(cx1)),
      yTicks: [0.5, 1, 1.5, 2, 2.5].filter((v) => v < py1),
    };
  }, [cities]);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Cities plotted by monthly cost and purchasing power">
        <defs>
          <radialGradient id="star-glow">
            <stop offset="0%" stopColor="white" stopOpacity="0.9" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
        </defs>

        {xTicks.map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-edge)" strokeDasharray="2 6" />
            <text x={x(v)} y={H - PAD.b + 22} textAnchor="middle" fill="var(--color-dim)" fontFamily="var(--font-mono)" fontSize={11}>
              {money(v)}
            </text>
          </g>
        ))}
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--color-edge)" strokeDasharray="2 6" />
            <text x={PAD.l - 10} y={y(v) + 4} textAnchor="end" fill="var(--color-dim)" fontFamily="var(--font-mono)" fontSize={11}>
              {v.toFixed(1)}×
            </text>
          </g>
        ))}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(1)} y2={y(1)} stroke="var(--color-pulse)" strokeOpacity={0.5} />
        <text x={W - PAD.r} y={y(1) - 8} textAnchor="end" fill="var(--color-glow)" fontFamily="var(--font-mono)" fontSize={10} letterSpacing="0.14em">
          PAY = COST
        </text>
        <text x={PAD.l + 8} y={PAD.t + 14} fill="var(--color-low)" fontFamily="var(--font-mono)" fontSize={10} letterSpacing="0.14em" opacity={0.7}>
          ↖ SWEET SPOT
        </text>
        <text x={W - PAD.r} y={H - PAD.b - 10} textAnchor="end" fill="var(--color-high)" fontFamily="var(--font-mono)" fontSize={10} letterSpacing="0.14em" opacity={0.7}>
          SQUEEZED ↘
        </text>

        {points.map(({ c, px, py }) => {
          const dim = highlight && !highlight.has(c.slug);
          const active = hover?.slug === c.slug;
          return (
            <g
              key={c.slug}
              transform={`translate(${px} ${py})`}
              opacity={dim ? 0.12 : 1}
              className="cursor-pointer"
              onMouseEnter={() => setHover(c)}
              onMouseLeave={() => setHover(null)}
              onClick={() => router.push(`/city/${c.slug}`)}
            >
              <circle r={active ? 16 : 9} fill={TIER[c.tier].color} opacity={active ? 0.3 : 0.14} className="transition-all" />
              <circle r={active ? 4.5 : 3} fill={TIER[c.tier].color} />
              <circle r={1.2} fill="white" />
              <circle r={14} fill="transparent" />
            </g>
          );
        })}

        <text x={(W + PAD.l) / 2} y={H - 6} textAnchor="middle" fill="var(--color-haze)" fontFamily="var(--font-mono)" fontSize={10} letterSpacing="0.14em">
          MONTHLY COST, SINGLE ADULT →
        </text>
        <text x={14} y={(H - PAD.b) / 2} fill="var(--color-haze)" fontFamily="var(--font-mono)" fontSize={10} letterSpacing="0.14em" transform={`rotate(-90 14 ${(H - PAD.b) / 2})`} textAnchor="middle">
          PURCHASING POWER →
        </text>
      </svg>

      {hover && (
        <div
          className="glass pointer-events-none absolute z-10 w-56 -translate-x-1/2 -translate-y-[calc(100%+18px)] rounded-sm px-4 py-3"
          style={{ left: `${(x(hover.monthly) / W) * 100}%`, top: `${(y(hover.salary / hover.monthly) / H) * 100}%` }}
        >
          <p className="font-medium">{hover.city}</p>
          <p className="hud !text-[10px]">{hover.country}</p>
          <div className="mt-2 flex items-end justify-between">
            <span className="text-2xl font-medium tabular-nums" style={{ color: TIER[hover.tier].color }}>
              {hover.score.toFixed(1)}
            </span>
            <span className="text-right font-mono text-xs text-haze">
              {money(hover.monthly)} / mo
              <br />
              {(hover.salary / hover.monthly).toFixed(2)}× power
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
