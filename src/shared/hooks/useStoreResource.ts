"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { api } from "@/shared/lib/api";

type ResourceState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

export function useStoreResource<T>(path: string | null, refreshKey = 0) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const requestVersion = useRef(0);
  const [state, setState] = useState<ResourceState<T>>({
    data: null,
    loading: Boolean(path && storeId),
    error: null,
  });

  const reload = useCallback(async () => {
    const version = ++requestVersion.current;
    if (!path || !storeId) {
      setState({ data: null, loading: false, error: null });
      return;
    }

    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const data = await api<T>(`/v1/stores/${storeId}${path}`);
      if (version === requestVersion.current) {
        setState({ data, loading: false, error: null });
      }
    } catch (error) {
      if (version === requestVersion.current) {
        setState({
          data: null,
          loading: false,
          error: error instanceof Error ? error.message : "Request failed",
        });
      }
    }
  }, [path, storeId]);

  useEffect(() => {
    requestVersion.current += 1;
    setState({ data: null, loading: Boolean(path && storeId), error: null });
    void reload();
    return () => {
      requestVersion.current += 1;
    };
  }, [path, refreshKey, reload, storeId]);

  return { ...state, reload };
}
