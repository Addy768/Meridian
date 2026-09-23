"use client";

import { notify } from "@/lib/toast";

/** Native share sheet where available (phones), otherwise copies the link. */
export function ShareButton({ title, text }: { title: string; text: string }) {
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (e) {
        if ((e as DOMException).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      notify("Link copied to clipboard");
    } catch {
      notify("Couldn't copy the link. Copy it from the address bar.", "warn");
    }
  };

  return (
    <button onClick={share} className="hud rounded-sm px-4 py-2.5 transition hover:!text-ice" aria-label={`Share ${title}`}>
      ↗ Share
    </button>
  );
}
