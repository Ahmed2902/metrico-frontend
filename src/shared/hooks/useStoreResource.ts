"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { api } from "@/shared/lib/api";

/**
 * Store-scoped GET resource built on the shared stale-while-revalidate cache.
 *
 * The Store id is part of the cache key so switching merchants can never paint data from the
 * previous Store. Concurrent consumers share the same in-flight request, returning to a recently
 * visited surface can reuse fresh data, and explicit reloads bypass the completed-response cache.
 */
export function useStoreResource<T>(path: string | null, refreshKey = 0) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const key = path && storeId ? `store:${storeId}:${path}` : null;

  return useApiResource<T>(
    key,
    async () => {
      if (!path || !storeId) throw new Error("Store resource requested without an active Store");
      return api<T>(`/v1/stores/${storeId}${path}`);
    },
    refreshKey,
  );
}
