import Link from "next/link";
import { CitySummary, tierColor, usd } from "@/lib/api";

export function CityCard({ city }: { city: CitySummary }) {
  return (
    <Link
      href={`/city/${city.slug}`}
      className="group card flex flex-col gap-4 transition hover:-translate-y-0.5 hover:border-avo-200 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium group-hover:text-avo-600">{city.city}</p>
          <p className="truncate text-sm text-muted">{city.country}</p>
        </div>
        <span className="font-display text-2xl font-semibold tabular-nums" style={{ color: tierColor[city.tier] }}>
          {city.score.toFixed(1)}
        </span>
      </div>
      <div>
        <div className="h-1.5 overflow-hidden rounded-full bg-line/70">
          <div className="h-full rounded-full" style={{ width: `${city.score * 10}%`, background: tierColor[city.tier] }} />
        </div>
        <p className="mt-2 text-sm text-muted">
          <span className="font-medium text-ink">{usd(city.monthly)}</span> / month, single adult
        </p>
      </div>
    </Link>
  );
}
