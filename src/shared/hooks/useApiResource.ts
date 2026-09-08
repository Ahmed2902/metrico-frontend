"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/shared/lib/error-message";

type ResourceState<T> = {
  key: string | null;
  data: T | null;
  loading: boolean;
  error: string | null;
};

export type ResourceLoadOptions = {
  /** Explicit user refresh/retry. Analytical APIs may use this to bypass a short read cache. */
  fresh: boolean;
};

const MAX_SHARED_IN_FLIGHT = 200;
const sharedInFlight = new Map<string, Promise<unknown>>();

function loadShared<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const existing = sharedInFlight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  // Request coalescing is an optimization only. If a pathological number of
  // distinct resource keys are already active, avoid retaining an unbounded map.
  if (sharedInFlight.size >= MAX_SHARED_IN_FLIGHT) return loader();

  const request = loader().finally(() => {
    if (sharedInFlight.get(key) === request) sharedInFlight.delete(key);
  });
  sharedInFlight.set(key, request);
  return request;
}

/**
 * Generic async read hook for domain API functions.
 *
 * `key` defines request identity. The latest loader is kept in a ref so callers
 * can pass small inline/domain callbacks without accidentally refetching on
 * every render. Set key to null to disable the request.
 *
 * Concurrent consumers with the same key and load mode share one network request.
 * Initial/automatic loads use `fresh: false`; an explicit `reload()` uses
 * `fresh: true`. APIs that support a short analytical cache can therefore make
 * the Refresh button truly fresh without sacrificing cached navigation speed.
 *
 * Resource state is tagged with the key that produced it. When the key changes
 * (for example, a merchant switches Stores), data from the previous key is hidden
 * synchronously during render instead of remaining visible until the next effect.
 */
export function useApiResource<T>(
  key: string | null,
  loader: (options: ResourceLoadOptions) => Promise<T>,
  refreshKey = 0,
) {
  const loaderRef = useRef(loader);
  const requestVersion = useRef(0);
  const [state, setState] = useState<ResourceState<T>>({
    key,
    data: null,
    loading: Boolean(key),
    error: null,
  });

  useEffect(() => {
    loaderRef.current = loader;
  }, [loader]);

  const load = useCallback(async (fresh: boolean) => {
    const version = ++requestVersion.current;
    if (!key) {
      setState({ key: null, data: null, loading: false, error: null });
      return;
    }

    setState((current) =>
      current.key === key
        ? { ...current, loading: true, error: null }
        : { key, data: null, loading: true, error: null },
    );
    try {
      const requestKey = `${key}:${fresh ? "fresh" : "normal"}`;
      const data = await loadShared(requestKey, () => loaderRef.current({ fresh }));
      if (version === requestVersion.current) {
        setState({ key, data, loading: false, error: null });
      }
    } catch (error) {
      if (version === requestVersion.current) {
        setState({ key, data: null, loading: false, error: errorMessage(error) });
      }
    }
  }, [key]);

  const reload = useCallback(() => load(true), [load]);

  useEffect(() => {
    requestVersion.current += 1;
    setState({ key, data: null, loading: Boolean(key), error: null });
    void load(false);
    return () => {
      requestVersion.current += 1;
    };
  }, [key, refreshKey, load]);

  const visibleState = state.key === key
    ? state
    : { key, data: null, loading: Boolean(key), error: null };

  return {
    data: visibleState.data,
    loading: visibleState.loading,
    error: visibleState.error,
    reload,
  };
}
