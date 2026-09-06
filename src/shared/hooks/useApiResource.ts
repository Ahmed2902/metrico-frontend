"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/shared/lib/error-message";

type ResourceState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

/**
 * Generic async read hook for domain API functions.
 *
 * `key` defines request identity. The latest loader is kept in a ref so callers
 * can pass small inline/domain callbacks without accidentally refetching on
 * every render. Set key to null to disable the request.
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
      const data = await loaderRef.current();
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
