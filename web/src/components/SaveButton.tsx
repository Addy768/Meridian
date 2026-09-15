"use client";

import clsx from "clsx";
import { toggleShortlist, usePrefs } from "@/lib/prefs";
import { notify } from "@/lib/toast";

export function SaveButton({ slug, city, compact }: { slug: string; city: string; compact?: boolean }) {
  const { shortlist } = usePrefs();
  const saved = shortlist.includes(slug);
  return (
    <button
      onClick={(e) => {
        e.preventDefault();
        toggleShortlist(slug);
        notify(saved ? `${city} removed from your shortlist` : `${city} saved to your shortlist`);
      }}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${city} from shortlist` : `Save ${city} to shortlist`}
      className={clsx(
        "hud transition",
        compact ? "px-1" : "rounded-sm px-4 py-2.5",
        saved ? "!text-mid" : "hover:!text-ice",
      )}
    >
      {saved ? "★" : "☆"}
      {!compact && (saved ? " Saved" : " Save")}
    </button>
  );
}
