"use client";

import { useEffect, useState } from "react";
import { api, CitySummary } from "./api";

let cache: CitySummary[] | null = null;

export function useCities() {
  const [cities, setCities] = useState<CitySummary[] | null>(cache);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cache) return;
    api
      .cities()
      .then((c) => {
        cache = c;
        setCities(c);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  return { cities, error };
}
