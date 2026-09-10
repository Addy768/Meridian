"use client";

import clsx from "clsx";
import { dismiss, useToasts } from "@/lib/toast";
import { Corners } from "./Panel";

export function Toaster() {
  const toasts = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed top-20 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="glass rise pointer-events-auto relative flex items-start gap-3 rounded-sm px-4 py-3 text-sm">
          <Corners color={t.tone === "warn" ? "var(--color-mid)" : undefined} />
          <span className={clsx("mt-1.5 size-1.5 shrink-0 rounded-full", t.tone === "warn" ? "bg-mid" : "bg-glow")} />
          <p className="flex-1 text-ice/90">{t.message}</p>
          <button onClick={() => dismiss(t.id)} className="hud hover:!text-ice" aria-label="Dismiss">
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
