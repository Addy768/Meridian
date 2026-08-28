import { Tier, tierColor, tierLabel } from "@/lib/api";

export function AvoScoreRing({ score, tier, size = 168 }: { score: number; tier: Tier; size?: number }) {
  const stroke = size * 0.085;
  const r = (size - stroke) / 2;
  const arc = 0.75; // 270° gauge
  const circ = 2 * Math.PI * r;
  const filled = circ * arc * Math.min(score / 10, 1);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="rotate-[135deg]">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth={stroke}
          strokeDasharray={`${circ * arc} ${circ}`}
          strokeLinecap="round"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tierColor[tier]}
          strokeWidth={stroke}
          strokeDasharray={`${filled} ${circ}`}
          strokeLinecap="round"
          className="transition-[stroke-dasharray] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display font-semibold leading-none" style={{ fontSize: size * 0.3 }}>
          {score.toFixed(1)}
        </span>
        <span className="mt-1 text-xs font-medium" style={{ color: tierColor[tier] }}>
          {tierLabel[tier]}
        </span>
      </div>
    </div>
  );
}

export function TierBadge({ tier, score }: { tier: Tier; score?: number }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ color: tierColor[tier], background: `color-mix(in srgb, ${tierColor[tier]} 12%, transparent)` }}
    >
      {score !== undefined && <span className="tabular-nums">{score.toFixed(1)}</span>}
      {tierLabel[tier]}
    </span>
  );
}
