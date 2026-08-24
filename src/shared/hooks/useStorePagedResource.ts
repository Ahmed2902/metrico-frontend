"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import type { Paged } from "@/modules/advertising/advertising.types";
import { api } from "@/shared/lib/api";

type PagedResourceState<T> = {
  data: { items: T[]; total: number; complete: boolean } | null;
  loading: boolean;
  error: string | null;
};

const PAGE_SIZE = 100;

export function useStorePagedResource<T>(path: string | null, maxPages = 25, refreshKey = 0) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const requestVersion = useRef(0);
  const [state, setState] = useState<PagedResourceState<T>>({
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
      const items: T[] = [];
      let total = 0;
      const separator = path.includes("?") ? "&" : "?";

      for (let page = 1; page <= maxPages; page += 1) {
        const result = await api<Paged<T>>(`/v1/stores/${storeId}${path}${separator}page=${page}&limit=${PAGE_SIZE}`);
        if (version !== requestVersion.current) return;
        total = result.total;
        items.push(...result.items);
        if (items.length >= total || result.items.length < PAGE_SIZE) break;
      }

      if (version === requestVersion.current) {
        setState({ data: { items, total, complete: items.length >= total }, loading: false, error: null });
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
  }, [maxPages, path, storeId]);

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
