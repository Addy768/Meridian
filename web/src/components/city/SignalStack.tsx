import type { CitySnapshot, SignalKey } from "@/lib/types";

const LABEL: Record<SignalKey, string> = {
  model: "Cost model",
  sentiment: "News mood",
  weather: "Weather comfort",
  purchasing_power: "Purchasing power",
};

/** How the four weighted signals combine into the index. */
export function SignalStack({ city }: { city: CitySnapshot }) {
  const { components, score } = city.index;
  return (
    <div>
      <div className="flex h-2 gap-0.5 overflow-hidden">
        {(Object.keys(LABEL) as SignalKey[]).map((k, i) => (
          <div
            key={k}
            style={{ flex: components[k].weight, opacity: components[k].value === null ? 0.15 : 1 - i * 0.18 }}
            className="bg-glow"
          />
        ))}
      </div>
      <ul className="mt-5 divide-y divide-edge">
        {(Object.keys(LABEL) as SignalKey[]).map((k) => (
          <li key={k} className="flex items-baseline justify-between py-2.5">
            <span className="text-sm">
              {LABEL[k]} <span className="font-mono text-xs text-dim">×{components[k].weight.toFixed(2)}</span>
            </span>
            <span className="font-mono text-sm tabular-nums">
              {components[k].value === null ? <span className="text-dim">offline</span> : components[k].value!.toFixed(2)}
            </span>
          </li>
        ))}
        <li className="flex items-baseline justify-between pt-3">
          <span className="hud !text-ice">Meridian Index</span>
          <span className="glow-text text-2xl font-medium tabular-nums">{score.toFixed(1)}</span>
        </li>
      </ul>
    </div>
  );
}
