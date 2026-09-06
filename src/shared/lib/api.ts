import { refreshAccessToken } from "@/modules/auth/auth.api";
import { getAccessToken, invalidateAccessToken } from "@/modules/auth/auth.store";
import { ApiRequestError, sendRequest } from "./api-core";

const inFlightGets = new Map<string, Promise<unknown>>();

async function execute<T>(path: string, init: RequestInit, retryOnUnauthorized: boolean) {
  const token = getAccessToken();
  try {
    return await sendRequest<T>(path, init, token);
  } catch (error) {
    if (!(error instanceof ApiRequestError) || error.status !== 401 || !retryOnUnauthorized) {
      throw error;
    }

    let refreshed;
    try {
      refreshed = await refreshAccessToken();
    } catch (refreshError) {
      // Only the refresh endpoint returning 401 proves the browser refresh
      // session is no longer valid. A network/5xx refresh failure is retryable,
      // and a protected endpoint that still returns 401 after a successful
      // refresh may be endpoint-specific rather than a global sign-out signal.
      if (refreshError instanceof ApiRequestError && refreshError.status === 401) {
        invalidateAccessToken();
      }
      throw refreshError;
    }

    return sendRequest<T>(path, init, refreshed.accessToken);
  }
}

export function api<T>(
  path: string,
  init: RequestInit = {},
  options: { retryOnUnauthorized?: boolean } = {},
): Promise<T> {
  const retryOnUnauthorized = options.retryOnUnauthorized !== false;
  const method = (init.method ?? "GET").toUpperCase();
  const canCoalesce = method === "GET" && init.body === undefined && init.signal === undefined;

  if (!canCoalesce) return execute<T>(path, init, retryOnUnauthorized);

  const key = `${getAccessToken() ?? "anon"}\n${path}`;
  const existing = inFlightGets.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const pending = execute<T>(path, init, retryOnUnauthorized).finally(() => {
    if (inFlightGets.get(key) === pending) inFlightGets.delete(key);
  });
  inFlightGets.set(key, pending);
  return pending;
}

export { ApiRequestError } from "./api-core";
