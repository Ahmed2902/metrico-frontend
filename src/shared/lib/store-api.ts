import { api } from "./api";

export type ApiOptions = {
  retryOnUnauthorized?: boolean;
  /** Answered by the server's demo data while the store is on the demo data source. */
  serverDemo?: boolean;
};

function normalizedStorePath(path: string) {
  if (!path) return "";
  return path.startsWith("/") ? path : `/${path}`;
}

/**
 * Shared authenticated store-scoped transport.
 *
 * Domain modules own endpoint names and response types; components should not
 * concatenate `/v1/stores/:storeId` paths themselves.
 */
export function storeApi<T>(
  storeId: string,
  path: string,
  init: RequestInit = {},
  options: ApiOptions = {},
) {
  return api<T>(
    `/v1/stores/${encodeURIComponent(storeId)}${normalizedStorePath(path)}`,
    init,
    options,
  );
}
