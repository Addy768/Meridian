"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_50%,#0c1640_0%,#050507_60%)] px-5 text-center">
      <p className="hud !text-high">Instrument fault</p>
      <h1 className="glow-text mt-4 text-4xl font-medium tracking-tight sm:text-6xl">Something broke mid-flight</h1>
      <p className="mt-4 max-w-md text-haze">The page hit an unexpected error. Trying again usually clears it.</p>
      <div className="mt-10 flex gap-6">
        <button onClick={reset} className="hud !text-glow hover:!text-ice">
          ↻ Try again
        </button>
        <Link href="/" className="hud hover:!text-ice">
          ← Home
        </Link>
      </div>
    </main>
  );
}
