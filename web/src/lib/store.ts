"use client";

import { useSyncExternalStore } from "react";
import type { Household } from "./types";

/** Shared app context: which city is on screen and the latest household the guide inferred. */
interface State {
  city: { name: string; slug: string } | null;
  household: Household | null;
}

let state: State = { city: null, household: null };
const listeners = new Set<() => void>();

export function setContext(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useAppContext() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}
