import { CitySnapshot } from "@/lib/api";

const LABELS = {
  model: "Cost model (XGBoost)",
  sentiment: "News sentiment",
  weather: "Weather comfort",
  purchasing_power: "Purchasing power",
} as const;

export function ScoreFormula({ snapshot }: { snapshot: CitySnapshot }) {
  const { components, score } = snapshot.avoscore;
  return (
    <div>
      <ul className="divide-y divide-line text-sm">
        {(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((k) => {
          const c = components[k];
          return (
            <li key={k} className="flex items-center justify-between py-2">
              <span>
                {LABELS[k]} <span className="text-muted">× {Math.round(c.weight * 100)}%</span>
              </span>
              <span className="tabular-nums">
                {c.value === null ? <span className="text-muted">unavailable</span> : c.value.toFixed(2)}
              </span>
            </li>
          );
        })}
        <li className="flex items-center justify-between pt-2 font-semibold">
          <span>AvoScore</span>
          <span className="tabular-nums">{score.toFixed(1)}</span>
        </li>
      </ul>
      <p className="mt-3 text-xs text-muted">
        Live signals nudge the model score: negative news, uncomfortable weather and weak local purchasing power raise it.
        Missing signals are dropped and weights re-normalised.
      </p>
    </div>
  );
}
