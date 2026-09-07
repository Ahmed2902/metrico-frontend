"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/shared/lib/error-message";

type ResourceState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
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
 * Concurrent consumers with the same key share one network request. This keeps
 * route transitions / duplicated surface mounts from multiplying identical API
 * reads while preserving explicit Reload semantics after the request settles.
 */
export function useApiResource<T>(
  key: string | null,
  loader: () => Promise<T>,
  refreshKey = 0,
) {
  const loaderRef = useRef(loader);
  const requestVersion = useRef(0);
  const [state, setState] = useState<ResourceState<T>>({
    data: null,
    loading: Boolean(key),
    error: null,
  });

  useEffect(() => {
    loaderRef.current = loader;
  }, [loader]);

  const reload = useCallback(async () => {
    const version = ++requestVersion.current;
    if (!key) {
      setState({ data: null, loading: false, error: null });
      return;
    }

    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const data = await loadShared(key, () => loaderRef.current());
      if (version === requestVersion.current) {
        setState({ data, loading: false, error: null });
      }
    } catch (error) {
      if (version === requestVersion.current) {
        setState({ data: null, loading: false, error: errorMessage(error) });
      }
    }
  }, [key]);

  useEffect(() => {
    requestVersion.current += 1;
    setState({ data: null, loading: Boolean(key), error: null });
    void reload();
    return () => {
      requestVersion.current += 1;
    };
  }, [key, refreshKey, reload]);

  return { ...state, reload };
}
