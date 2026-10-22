"use client";

import { useDemoData } from "@/modules/demo/DemoDataContext";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  apiResourceCacheEpoch,
  loadSharedApiResource,
  peekApiResource,
  readApiResource,
  writeApiResource,
} from "@/shared/lib/api-resource-cache";
import { ApiRequestError } from "@/shared/lib/api-core";
import { errorMessage } from "@/shared/lib/error-message";

type ResourceState<T> = {
  key: string | null;
  data: T | null;
  loading: boolean;
  error: string | null;
  errorCode: string | null;
};

export type ResourceLoadOptions = {
  /** Explicit user refresh/retry. Analytical APIs may use this to bypass a short read cache. */
  fresh: boolean;
};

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
  const { scope } = useDemoData();
  key = key ? `${scope}:${key}` : null;
  const loaderRef = useRef(loader);
  const requestVersion = useRef(0);
  const previousRefreshKey = useRef(refreshKey);
  const [state, setState] = useState<ResourceState<T>>(() => {
    const cached = key ? peekApiResource<T>(key) : null;
    return {
      key,
      data: cached?.data ?? null,
      // Cached content should stay visible while stale data revalidates in the
      // background. `loading` means the screen has no usable data yet or the
      // merchant explicitly requested a refresh.
      loading: Boolean(key && !cached),
      error: null, errorCode: null,
    };
  });

  useEffect(() => {
    loaderRef.current = loader;
  }, [loader]);

  const load = useCallback(async (fresh: boolean) => {
    const version = ++requestVersion.current;
    if (!key) {
      setState({ key: null, data: null, loading: false, error: null, errorCode: null });
      return;
    }

    if (!fresh) {
      const cached = readApiResource<T>(key);
      if (cached) {
        setState({ key, data: cached.data, loading: false, error: null, errorCode: null });
        if (!cached.stale) return;
      } else {
        setState((current) =>
          current.key === key
            ? { ...current, loading: true, error: null, errorCode: null }
            : { key, data: null, loading: true, error: null, errorCode: null },
        );
      }
    } else {
      setState((current) =>
        current.key === key
          ? { ...current, loading: true, error: null, errorCode: null }
          : { key, data: null, loading: true, error: null, errorCode: null },
      );
    }

    const requestEpoch = apiResourceCacheEpoch();
    const restartAfterInvalidation = () => {
      // A successful mutation/auth boundary can invalidate this request while it is in flight.
      // Existing mounted consumers must not accept that pre-boundary result *or* remain stuck on
      // it; start a new read in the current epoch only if this is still the active request/key.
      if (version === requestVersion.current) {
        void load(false);
      }
    };

    try {
      const requestKey = `${key}:${fresh ? "fresh" : "normal"}`;
      const data = await loadSharedApiResource(requestKey, () => loaderRef.current({ fresh }));

      if (requestEpoch !== apiResourceCacheEpoch()) {
        restartAfterInvalidation();
        return;
      }
      if (version !== requestVersion.current) return;

      writeApiResource(key, data);
      setState({ key, data, loading: false, error: null, errorCode: null });
    } catch (error) {
      if (requestEpoch !== apiResourceCacheEpoch()) {
        restartAfterInvalidation();
        return;
      }
      if (version !== requestVersion.current) return;

      const message = errorMessage(error);
      const errorCode = error instanceof ApiRequestError ? error.code ?? null : null;
      setState((current) =>
        current.key === key && current.data !== null
          ? { ...current, loading: false, error: message, errorCode }
          : { key, data: null, loading: false, error: message, errorCode },
      );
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

  const visibleCached = state.key === key || !key ? null : peekApiResource<T>(key);
  const visibleState = state.key === key
    ? state
    : visibleCached
      ? { key, data: visibleCached.data, loading: false, error: null, errorCode: null }
      : { key, data: null, loading: Boolean(key), error: null, errorCode: null };

  return {
    data: visibleState.data,
    loading: visibleState.loading,
    error: visibleState.error,
    errorCode: visibleState.errorCode,
    reload,
  };
}
