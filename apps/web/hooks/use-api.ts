"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiClientError, withDemoFlags } from "@/lib/api";

export interface ApiState<T> {
  data: T | undefined;
  error: ApiClientError | null;
  loading: boolean;
  /** Fetch again (keeps showing the old data while loading). */
  reload: () => void;
  /** Update the cached data after a mutation. */
  setData: React.Dispatch<React.SetStateAction<T | undefined>>;
}

/** GET a /api route with loading + error state. Pass `null` to skip. */
export function useApi<T>(path: string | null): ApiState<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [loading, setLoading] = useState<boolean>(path !== null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (path === null) return;
    const ctrl = new AbortController();
    let active = true;
    // Async start keeps state updates out of the effect body itself.
    Promise.resolve()
      .then(() => {
        if (!active) return;
        setLoading(true);
        setError(null);
        return api<T>(withDemoFlags(path), { signal: ctrl.signal });
      })
      .then((d) => {
        if (active && d !== undefined) setData(d);
      })
      .catch((e: unknown) => {
        if (!active || (e as Error).name === "AbortError") return;
        setError(e instanceof ApiClientError ? e : new ApiClientError("Something went wrong.", 0, "unknown", ""));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      ctrl.abort();
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload, setData };
}

/** Run a mutation with pending + error state. */
export function useMutation<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      setPending(true);
      setError(null);
      try {
        return await fn(...args);
      } catch (e) {
        setError(e instanceof ApiClientError ? e : new ApiClientError((e as Error).message || "Something went wrong.", 0, "unknown", ""));
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [fn],
  );
  return { run, pending, error, clearError: () => setError(null) };
}
