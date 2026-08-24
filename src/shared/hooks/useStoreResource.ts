"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { api } from "@/shared/lib/api";

type ResourceState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

export function useStoreResource<T>(path: string | null, refreshKey = 0) {
  const { store } = useSession();
  const [state, setState] = useState<ResourceState<T>>({
    data: null,
    loading: Boolean(path && store),
    error: null,
  });

  const reload = useCallback(async () => {
    if (!path || !store) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const data = await api<T>(`/v1/stores/${store.id}${path}`);
      setState({ data, loading: false, error: null });
    } catch (error) {
      setState({
        data: null,
        loading: false,
        error: error instanceof Error ? error.message : "Request failed",
      });
    }
  }, [path, store]);

  useEffect(() => {
    void reload();
  }, [reload, refreshKey]);

  return { ...state, reload };
}
