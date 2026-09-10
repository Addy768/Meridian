"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { DATA_SOURCE } from "@/lib/data";
import { CurrencyPicker } from "./CurrencyPicker";
import { Mark } from "./Mark";

const NAV = [
  { href: "/atlas", label: "Atlas" },
  { href: "/discover", label: "Discover" },
  { href: "/compare", label: "Compare", desktop: true },
  { href: "/method", label: "Method", desktop: true },
];

export function Hud() {
  const path = usePathname();
  return (
    <header className="fixed inset-x-0 top-0 z-40 bg-gradient-to-b from-void via-void/85 to-transparent">
      <div className="flex h-16 items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="Meridian home">
          <Mark />
          <span className="hud !text-ice transition group-hover:!text-glow">Meridian</span>
        </Link>
        <nav className="flex items-center gap-4 sm:gap-6">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={clsx("hud transition hover:!text-ice", path.startsWith(n.href) && "!text-ice", n.desktop && "hidden sm:inline")}
            >
              {path.startsWith(n.href) && <span className="mr-1.5 text-pulse">●</span>}
              {n.label}
            </Link>
          ))}
          <CurrencyPicker />
          <span
            className="hud hidden items-center gap-1.5 border-l border-edge pl-5 md:flex"
            title={DATA_SOURCE === "mock" ? "Prices are real; weather, news and chat are simulated" : "Connected to the live API"}
          >
            <span className={clsx("size-1.5 rounded-full", DATA_SOURCE === "mock" ? "bg-mid" : "bg-low")} />
            {DATA_SOURCE === "mock" ? "Sim feed" : "Live"}
          </span>
        </nav>
      </div>
    </header>
  );
}
