import { Home, ShoppingBasket, UtensilsCrossed, TramFront, Plug, Dumbbell, Baby, LucideIcon } from "lucide-react";
import { usd } from "@/lib/api";

const META: Record<string, { label: string; icon: LucideIcon }> = {
  housing: { label: "Housing", icon: Home },
  groceries: { label: "Groceries", icon: ShoppingBasket },
  dining: { label: "Dining out", icon: UtensilsCrossed },
  transport: { label: "Transport", icon: TramFront },
  utilities: { label: "Utilities & internet", icon: Plug },
  lifestyle: { label: "Lifestyle", icon: Dumbbell },
  childcare: { label: "Childcare", icon: Baby },
};

export function CostBreakdown({ lines }: { lines: Record<string, number> }) {
  const entries = Object.entries(lines).filter(([, v]) => v > 0);
  const max = Math.max(...entries.map(([, v]) => v));
  const total = entries.reduce((s, [, v]) => s + v, 0);

  return (
    <ul className="space-y-3.5">
      {entries.map(([key, value]) => {
        const { label, icon: Icon } = META[key] ?? { label: key, icon: Home };
        return (
          <li key={key} className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-x-3 gap-y-1.5">
            <span className="row-span-2 flex size-7 items-center justify-center rounded-lg bg-avo-50 text-avo-600">
              <Icon className="size-4" />
            </span>
            <span className="text-sm">{label}</span>
            <span className="text-sm font-medium tabular-nums">
              {usd(value)} <span className="font-normal text-muted">· {Math.round((value / total) * 100)}%</span>
            </span>
            <div className="col-span-2 h-2 overflow-hidden rounded-full bg-line/60">
              <div
                className="h-full rounded-full bg-avo-600 transition-[width] duration-500"
                style={{ width: `${(value / max) * 100}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
