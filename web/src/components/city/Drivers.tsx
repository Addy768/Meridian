import type { Contribution } from "@/lib/types";

/** SHAP-style contributions: how each factor pushes this city away from the average. */
export function Drivers({ items, baseline }: { items: Contribution[]; baseline: number }) {
  const max = Math.max(...items.map((d) => Math.abs(d.value)), 0.5);
  return (
    <div>
      <ul className="space-y-3">
        {items.map((d) => {
          const w = (Math.abs(d.value) / max) * 50;
          const up = d.value >= 0;
          const color = up ? "var(--color-high)" : "var(--color-low)";
          return (
            <li key={d.feature} className="grid grid-cols-[8.5rem_1fr_3.5rem] items-center gap-3">
              <span className="truncate text-sm text-ice/90">{d.label}</span>
              <div className="relative h-3">
                <div className="absolute inset-y-0 left-1/2 w-px bg-edge" />
                <div
                  className="absolute top-1/2 h-[3px] -translate-y-1/2 transition-all duration-700"
                  style={{ left: up ? "50%" : `${50 - w}%`, width: `${w}%`, background: color, boxShadow: `0 0 10px ${color}` }}
                />
              </div>
              <span className="text-right font-mono text-sm tabular-nums" style={{ color }}>
                {up ? "+" : "−"}
                {Math.abs(d.value).toFixed(2)}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 text-sm text-haze">
        From the average city ({baseline.toFixed(1)}), each factor pushes the index <span className="text-high">up</span> or{" "}
        <span className="text-low">down</span>.
      </p>
    </div>
  );
}
