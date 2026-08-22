"use client";

import { useCallback, useEffect, useState } from "react";
import { useShopifySession } from "./ShopifySession";
import { shopifyApi } from "./shopify-client";

export function useShopifyResource<T>(path: string | null, refreshKey = 0) {
  const { store } = useShopifySession();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(path && store));
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!path || !store) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      setData(await shopifyApi<T>(store.id, path));
    } catch (resourceError) {
      setError(resourceError instanceof Error ? resourceError.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }, [path, store]);

  useEffect(() => {
    void reload();
  }, [reload, refreshKey]);

  return { data, loading, error, reload };
}
