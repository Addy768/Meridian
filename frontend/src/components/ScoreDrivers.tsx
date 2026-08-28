import { Contribution } from "@/lib/api";

/** Per-feature contributions (XGBoost SHAP values) pushing the score up or down from the average city. */
export function ScoreDrivers({ items, baseline }: { items: Contribution[]; baseline: number }) {
  const max = Math.max(...items.map((d) => Math.abs(d.value)), 0.5);
  return (
    <div>
      <ul className="space-y-2.5">
        {items.map((d) => {
          const pct = (Math.abs(d.value) / max) * 50;
          const up = d.value >= 0;
          return (
            <li key={d.feature} className="grid grid-cols-[8.5rem_1fr_3rem] items-center gap-3 text-sm">
              <span className="truncate">{d.label}</span>
              <div className="relative h-5">
                <div className="absolute inset-y-0 left-1/2 w-px bg-line" />
                <div
                  className="absolute inset-y-1 rounded-sm transition-all duration-500"
                  style={{
                    left: up ? "50%" : `${50 - pct}%`,
                    width: `${pct}%`,
                    background: up ? "var(--color-high)" : "var(--color-low)",
                    opacity: 0.85,
                  }}
                />
              </div>
              <span className="text-right tabular-nums" style={{ color: up ? "var(--color-high)" : "var(--color-low)" }}>
                {up ? "+" : "−"}
                {Math.abs(d.value).toFixed(2)}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-muted">
        Starting from the average city ({baseline.toFixed(1)}), each factor pushes the score{" "}
        <span className="text-high">up (pricier)</span> or <span className="text-low">down (cheaper)</span>.
      </p>
    </div>
  );
}
