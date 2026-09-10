"use client";

import { useEffect, useState } from "react";
import { data } from "./data";
import { money } from "./format";
import { usePrefs } from "./prefs";
import type { CitySummary } from "./types";

/** All city summaries, in the viewer's currency (refetches when it changes). */
export function useCities() {
  const { currency } = usePrefs();
  const [cities, setCities] = useState<CitySummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    data
      .cities(currency)
      .then((c) => live && (setCities(c), setError(null)))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [currency]);
  return { cities, error };
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ data: T | null; error: string | null; errorCode: string | null; loading: boolean }>({
    data: null,
    error: null,
    errorCode: null,
    loading: true,
  });
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null, errorCode: null }));
    fn()
      .then((d) => live && setState({ data: d, error: null, errorCode: null, loading: false }))
      .catch(
        (e: Error & { code?: string }) =>
          live && setState({ data: null, error: e.message, errorCode: e.code ?? "error", loading: false }),
      );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);
  return { ...state, reload: () => setAttempt((n) => n + 1) };
}

/** Counts up to a number for instrument-style readouts. */
export function useCountUp(target: number, duration = 1200) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      setValue(target * (1 - Math.pow(1 - t, 4)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

/** Formatter bound to the viewer's currency. */
export function useMoney() {
  const { currency } = usePrefs();
  return (n: number) => money(n, currency);
}
