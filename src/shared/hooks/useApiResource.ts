"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/shared/lib/error-message";

type ResourceState<T> = {
  key: string | null;
  data: T | null;
  loading: boolean;
  error: string | null;
};

type CompletedResource<T> = {
  data: T;
  updatedAt: number;
};

type CompletedResourceSnapshot<T> = {
  data: T;
  stale: boolean;
};

export type ResourceLoadOptions = {
  /** Explicit user refresh/retry. Analytical APIs may use this to bypass a short read cache. */
  fresh: boolean;
};

const MAX_SHARED_IN_FLIGHT = 200;
const MAX_COMPLETED_RESOURCES = 250;
const RESOURCE_STALE_TIME_MS = 30_000;
const RESOURCE_CACHE_TIME_MS = 5 * 60_000;
const sharedInFlight = new Map<string, Promise<unknown>>();
const completedResources = new Map<string, CompletedResource<unknown>>();
let cacheEpoch = 0;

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

function snapshotCompletedResource<T>(key: string): CompletedResourceSnapshot<T> | null {
  const entry = completedResources.get(key) as CompletedResource<T> | undefined;
  if (!entry) return null;

  const ageMs = Date.now() - entry.updatedAt;
  if (ageMs > RESOURCE_CACHE_TIME_MS) return null;
  return {
    data: entry.data,
    stale: ageMs > RESOURCE_STALE_TIME_MS,
  };
}

function readCompletedResource<T>(key: string): CompletedResourceSnapshot<T> | null {
  const snapshot = snapshotCompletedResource<T>(key);
  const entry = completedResources.get(key);
  if (!snapshot) {
    if (entry && Date.now() - entry.updatedAt > RESOURCE_CACHE_TIME_MS) {
      completedResources.delete(key);
    }
    return null;
  }

  // Refresh insertion order so the bounded cache behaves as a simple LRU.
  if (entry) {
    completedResources.delete(key);
    completedResources.set(key, entry);
  }
  return snapshot;
}

function writeCompletedResource<T>(key: string, data: T) {
  completedResources.delete(key);
  completedResources.set(key, { data, updatedAt: Date.now() });

  while (completedResources.size > MAX_COMPLETED_RESOURCES) {
    const oldestKey = completedResources.keys().next().value as string | undefined;
    if (!oldestKey) break;
    completedResources.delete(oldestKey);
  }
}

/**
 * Drop all completed and in-flight read state at an authentication boundary.
 * The epoch prevents a request started by the previous session from repopulating
 * the completed-response cache after logout.
 */
export function clearApiResourceCache() {
  cacheEpoch += 1;
  completedResources.clear();
  sharedInFlight.clear();
}

/**
 * Generic async read hook for domain API functions.
 *
 * `key` defines request identity. The latest loader is kept in a ref so callers
 * can pass small inline/domain callbacks without accidentally refetching on
 * every render. Set key to null to disable the request.
 *
 * Completed reads are retained briefly in a bounded in-memory stale-while-
 * revalidate cache. Returning to a recently visited screen can therefore render
 * immediately instead of showing a fresh skeleton and repeating the same API
 * request. Fresh entries are reused for 30 seconds; entries remain available for
 * five minutes so stale data can paint immediately while a background refresh
 * runs. Explicit `reload()` calls always bypass the completed-response cache.
 *
 * Concurrent consumers with the same key and load mode still share one network
 * request. Resource state is tagged with the key that produced it so data from a
 * previous Store is never rendered for a newly selected Store.
 */
export function useApiResource<T>(
  key: string | null,
  loader: (options: ResourceLoadOptions) => Promise<T>,
  refreshKey = 0,
) {
  const loaderRef = useRef(loader);
  const requestVersion = useRef(0);
  const previousRefreshKey = useRef(refreshKey);
  const [state, setState] = useState<ResourceState<T>>(() => {
    const cached = key ? snapshotCompletedResource<T>(key) : null;
    return {
      key,
      data: cached?.data ?? null,
      loading: Boolean(key && (!cached || cached.stale)),
      error: null,
    };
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

    if (!fresh) {
      const cached = readCompletedResource<T>(key);
      if (cached) {
        setState({ key, data: cached.data, loading: cached.stale, error: null });
        if (!cached.stale) return;
      } else {
        setState((current) =>
          current.key === key
            ? { ...current, loading: true, error: null }
            : { key, data: null, loading: true, error: null },
        );
      }
    } else {
      setState((current) =>
        current.key === key
          ? { ...current, loading: true, error: null }
          : { key, data: null, loading: true, error: null },
      );
    }

    const requestEpoch = cacheEpoch;
    try {
      const requestKey = `${key}:${fresh ? "fresh" : "normal"}`;
      const data = await loadShared(requestKey, () => loaderRef.current({ fresh }));
      if (requestEpoch === cacheEpoch && version === requestVersion.current) {
        writeCompletedResource(key, data);
      }
      if (version === requestVersion.current) {
        setState({ key, data, loading: false, error: null });
      }
    } catch (error) {
      if (version === requestVersion.current) {
        const message = errorMessage(error);
        setState((current) =>
          current.key === key && current.data !== null
            ? { ...current, loading: false, error: message }
            : { key, data: null, loading: false, error: message },
        );
      }
    }
  }, [key]);

  const reload = useCallback(() => load(true), [load]);

  useEffect(() => {
    const refreshRequested = previousRefreshKey.current !== refreshKey;
    previousRefreshKey.current = refreshKey;
    requestVersion.current += 1;
    void load(refreshRequested);
    return () => {
      requestVersion.current += 1;
    };
  }, [key, refreshKey, load]);

  const visibleCached = state.key === key || !key ? null : snapshotCompletedResource<T>(key);
  const visibleState = state.key === key
    ? state
    : visibleCached
      ? { key, data: visibleCached.data, loading: visibleCached.stale, error: null }
      : { key, data: null, loading: Boolean(key), error: null };

  return {
    data: visibleState.data,
    loading: visibleState.loading,
    error: visibleState.error,
    reload,
  };
}
