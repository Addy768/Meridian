"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Logo } from "./Logo";

const links = [
  { href: "/", label: "Explore" },
  { href: "/compare", label: "Compare" },
  { href: "/method", label: "How it works" },
];

export function Navbar() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-cream/85 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <Logo />
          <span className="hidden font-display text-xl font-semibold tracking-tight min-[400px]:inline">Avocado</span>
        </Link>
        <div className="flex gap-0.5 text-sm sm:gap-1">
          {links.map((l) => {
            const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={clsx(
                  "whitespace-nowrap rounded-full px-2.5 py-1.5 transition-colors sm:px-3",
                  active ? "bg-avo-800 text-avo-50" : "text-muted hover:bg-avo-50 hover:text-ink",
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
