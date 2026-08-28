import { Droplets, Wind, Leaf } from "lucide-react";
import { Weather } from "@/lib/api";

const day = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" });

function aqiLabel(aqi: number) {
  if (aqi <= 50) return ["Good", "var(--color-low)"];
  if (aqi <= 100) return ["Moderate", "var(--color-mid)"];
  return ["Unhealthy", "var(--color-high)"];
}

export function WeatherCard({ weather }: { weather: Weather | null }) {
  if (!weather) {
    return <p className="text-sm text-muted">Live weather is unavailable right now.</p>;
  }
  const [aqiText, aqiColor] = weather.aqi !== null ? aqiLabel(weather.aqi) : [null, null];

  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <p className="font-display text-5xl font-semibold tabular-nums">{Math.round(weather.temp_c)}°</p>
          <p className="text-sm text-muted">
            {weather.condition} · feels {Math.round(weather.feels_like_c)}°
          </p>
        </div>
        <div className="text-right">
          <p className="label">Comfort</p>
          <p className="font-display text-2xl font-semibold tabular-nums">{Math.round(weather.comfort * 100)}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <span className="flex items-center gap-1.5">
          <Droplets className="size-4" /> {weather.humidity}%
        </span>
        <span className="flex items-center gap-1.5">
          <Wind className="size-4" /> {Math.round(weather.wind_kph)} km/h
        </span>
        {weather.aqi !== null && (
          <span className="flex items-center gap-1.5">
            <Leaf className="size-4" /> AQI {weather.aqi} <span style={{ color: aqiColor! }}>{aqiText}</span>
          </span>
        )}
      </div>
      {weather.forecast.length > 0 && (
        <div className="mt-5 grid grid-cols-5 gap-1 border-t border-line pt-4 text-center text-sm">
          {weather.forecast.slice(0, 5).map((f) => (
            <div key={f.date}>
              <p className="text-xs text-muted">{day(f.date)}</p>
              <p className="mt-1 font-medium tabular-nums">{Math.round(f.max_c)}°</p>
              <p className="text-xs text-muted tabular-nums">{Math.round(f.min_c)}°</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
