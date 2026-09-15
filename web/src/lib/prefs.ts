"use client";

import { useSyncExternalStore } from "react";
import type { HouseholdInputs } from "./types";

/** Viewer preferences that follow them across pages and visits. */
export interface Prefs {
  currency: string;
  household: HouseholdInputs;
  /** Saved city slugs, most recent first. */
  shortlist: string[];
}

export const DEFAULT_HOUSEHOLD: HouseholdInputs = { adults: 1, kids: 0, cars: 0, housing: "rent", area: "centre" };
const DEFAULTS: Prefs = { currency: "USD", household: DEFAULT_HOUSEHOLD, shortlist: [] };
const KEY = "meridian-prefs";

let prefs: Prefs = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved) prefs = { ...DEFAULTS, ...saved, household: { ...DEFAULT_HOUSEHOLD, ...saved.household } };
  } catch {
    /* storage unavailable: keep defaults */
  }
}

export function getPrefs(): Prefs {
  load();
  return prefs;
}

export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...getPrefs(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getPrefs,
    () => DEFAULTS,
  );
}

export const MAX_SHORTLIST = 12;

export function toggleShortlist(slug: string) {
  const list = getPrefs().shortlist;
  setPrefs({ shortlist: list.includes(slug) ? list.filter((s) => s !== slug) : [slug, ...list].slice(0, MAX_SHORTLIST) });
}
