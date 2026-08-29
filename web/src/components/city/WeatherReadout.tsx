import type { Weather } from "@/lib/types";

const day = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" });

function aqiState(aqi: number) {
  if (aqi <= 50) return ["Good", "var(--color-low)"];
  if (aqi <= 100) return ["Moderate", "var(--color-mid)"];
  return ["Unhealthy", "var(--color-high)"];
}

export function WeatherReadout({ weather }: { weather: Weather | null }) {
  if (!weather) return <p className="text-haze">Weather signal offline.</p>;
  const [aqiLabel, aqiColor] = weather.aqi !== null ? aqiState(weather.aqi) : ["—", "var(--color-dim)"];

  return (
    <div>
      <div className="flex items-start justify-between">
        <div>
          <p className="glow-text text-6xl font-medium tracking-tight tabular-nums">{Math.round(weather.temp_c)}°</p>
          <p className="mt-1 text-haze">
            {weather.condition} · feels {Math.round(weather.feels_like_c)}°
          </p>
        </div>
        <div className="text-right">
          <p className="hud">Comfort</p>
          <p className="text-3xl font-medium tabular-nums">{Math.round(weather.comfort * 100)}</p>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-px bg-edge">
        {[
          ["Humidity", `${weather.humidity}%`, undefined],
          ["Wind", `${Math.round(weather.wind_kph)} km/h`, undefined],
          ["Air", weather.aqi !== null ? `${weather.aqi} ${aqiLabel}` : "—", aqiColor],
        ].map(([k, v, color]) => (
          <div key={k} className="bg-void/70 px-3 py-2.5">
            <dt className="hud !text-[10px]">{k}</dt>
            <dd className="mt-0.5 font-mono text-sm" style={{ color }}>
              {v}
            </dd>
          </div>
        ))}
      </dl>

      <ol className="mt-6 grid grid-cols-5 text-center">
        {weather.forecast.slice(0, 5).map((f, i) => (
          <li key={f.date} className="border-l border-edge first:border-l-0">
            <p className="hud !text-[10px]">{i === 0 ? "Today" : day(f.date)}</p>
            <p className="mt-2 tabular-nums">{Math.round(f.max_c)}°</p>
            <p className="font-mono text-xs text-dim tabular-nums">{Math.round(f.min_c)}°</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
