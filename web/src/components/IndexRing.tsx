"use client";

import { TIER } from "@/lib/format";
import { useCountUp } from "@/lib/hooks";
import type { Tier } from "@/lib/types";

/** The Meridian Index as an instrument dial: tick ring, glowing arc and counting readout. */
export function IndexRing({ score, tier, size = 260, label = "Meridian Index" }: { score: number; tier: Tier; size?: number; label?: string }) {
  const shown = useCountUp(score);
  const c = size / 2;
  const r = size * 0.38;
  const circ = 2 * Math.PI * r;
  const color = TIER[tier].color;
  const ticks = Array.from({ length: 60 }, (_, i) => i);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        <defs>
          <filter id="ring-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={size * 0.02} result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id="ring-core">
            <stop offset="0%" stopColor="#020205" />
            <stop offset="70%" stopColor="#020205" />
            <stop offset="100%" stopColor={color} stopOpacity="0.15" />
          </radialGradient>
        </defs>

        {ticks.map((i) => {
          const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
          const lit = i / 60 <= shown / 10;
          const long = i % 6 === 0;
          const r1 = size * 0.455;
          const r2 = r1 - (long ? size * 0.035 : size * 0.018);
          return (
            <line
              key={i}
              x1={c + Math.cos(a) * r1}
              y1={c + Math.sin(a) * r1}
              x2={c + Math.cos(a) * r2}
              y2={c + Math.sin(a) * r2}
              stroke={lit ? color : "var(--color-edge)"}
              strokeOpacity={lit ? 0.9 : 1}
              strokeWidth={long ? 1.5 : 1}
            />
          );
        })}

        <circle cx={c} cy={c} r={r * 0.92} fill="url(#ring-core)" />
        <circle cx={c} cy={c} r={r} fill="none" stroke="var(--color-edge)" strokeWidth={1} />
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={size * 0.012}
          strokeLinecap="round"
          strokeDasharray={`${(circ * shown) / 10} ${circ}`}
          transform={`rotate(-90 ${c} ${c})`}
          filter="url(#ring-glow)"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {size >= 170 && <span className="hud !text-[10px]">{label}</span>}
        <span className="glow-text font-medium tracking-tight tabular-nums" style={{ fontSize: size * 0.24, lineHeight: 1.05 }}>
          {shown.toFixed(1)}
        </span>
        <span className="hud !tracking-[0.2em]" style={{ color }}>
          {TIER[tier].name}
        </span>
      </div>
    </div>
  );
}
