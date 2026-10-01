"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { api } from "@/shared/lib/api";

type PagedResponse<T> = {
  items: T[];
  total: number;
  page?: number;
  limit?: number;
};

type PagedStoreResource<T> = {
  items: T[];
  total: number;
  complete: boolean;
};

const PAGE_SIZE = 100;

/**
 * Bounded store-scoped pagination using the same shared request/cache semantics as every other
 * read resource. Shared code must not depend on a provider module merely to describe pagination.
 */
export function useStorePagedResource<T>(path: string | null, maxPages = 25, refreshKey = 0) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const key = path && storeId ? `store-paged:${storeId}:${path}:max-${maxPages}` : null;

  return useApiResource<PagedStoreResource<T>>(
    key,
    async () => {
      if (!path || !storeId) throw new Error("Paged Store resource requested without an active Store");

      const items: T[] = [];
      let total = 0;
      const separator = path.includes("?") ? "&" : "?";

      for (let page = 1; page <= maxPages; page += 1) {
        const result = await api<PagedResponse<T>>(
          `/v1/stores/${storeId}${path}${separator}page=${page}&limit=${PAGE_SIZE}`,
        );
        total = result.total;
        items.push(...result.items);
        if (items.length >= total || result.items.length < PAGE_SIZE) break;
      }

      return { items, total, complete: items.length >= total };
    },
    refreshKey,
  );
}
