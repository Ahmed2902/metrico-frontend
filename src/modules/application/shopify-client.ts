import { api } from "@/shared/lib/api";

export function shopifyApi<T>(storeId: string, path: string, init: RequestInit = {}) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return api<T>(`/v1/stores/${storeId}/integrations/shopify${normalizedPath}`, init);
}
