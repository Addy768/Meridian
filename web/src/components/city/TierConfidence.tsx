import { TIER } from "@/lib/format";
import type { Tier } from "@/lib/types";

export function TierConfidence({ probabilities }: { probabilities: Record<Tier, number> }) {
  return (
    <div className="space-y-3">
      {(["High", "Medium", "Low"] as Tier[]).map((t) => {
        const p = probabilities[t] ?? 0;
        return (
          <div key={t} className="grid grid-cols-[6rem_1fr_3rem] items-center gap-3">
            <span className="hud" style={{ color: TIER[t].color }}>
              {TIER[t].name}
            </span>
            <div className="h-px bg-edge">
              <div className="h-[3px] -translate-y-px transition-all duration-700" style={{ width: `${p * 100}%`, background: TIER[t].color }} />
            </div>
            <span className="text-right font-mono text-sm tabular-nums text-haze">{Math.round(p * 100)}%</span>
          </div>
        );
      })}
      <p className="pt-1 text-sm text-haze">Independent classifier — a second opinion on the tier.</p>
    </div>
  );
}
