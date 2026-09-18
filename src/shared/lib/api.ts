import { refreshAccessToken } from "@/modules/auth/auth.api";
import {
  getAccessToken,
  invalidateAccessToken,
  isAccessTokenFresh,
} from "@/modules/auth/auth.store";
import { clearApiResourceCache } from "./api-resource-cache";
import { ApiRequestError, sendRequest } from "./api-core";

const inFlightGets = new Map<string, Promise<unknown>>();
const PROACTIVE_REFRESH_WINDOW_MS = 15_000;

export type ApiOptions = {
  retryOnUnauthorized?: boolean;
  /**
   * Successful non-GET requests clear completed analytical reads by default.
   * Set this to false only for endpoints that are semantically read-only even
   * when their transport method is POST (for example provider dry-run previews).
   */
  invalidateResourceCache?: boolean;
};

/**
 * Clear every client-side read/coalescing layer at one correctness boundary.
 *
 * `useApiResource` has its own completed/shared-in-flight cache, while this
 * transport layer coalesces identical GETs by access-token + path. Both must be
 * invalidated together after a committed mutation or auth-session change. If
 * only the resource layer is cleared, a newly mounted screen can adopt an old
 * pre-mutation transport promise and incorrectly cache its stale response as
 * fresh in the new resource-cache epoch.
 */
export function clearApiClientReadState() {
  inFlightGets.clear();
  clearApiResourceCache();
}

async function refreshForRequest() {
  try {
    return await refreshAccessToken();
  } catch (refreshError) {
    // Only the refresh endpoint returning 401 proves the browser refresh
    // session is no longer valid. Network/5xx failures remain retryable.
    if (refreshError instanceof ApiRequestError && refreshError.status === 401) {
      clearApiClientReadState();
      invalidateAccessToken();
    }
    throw refreshError;
  }
}

async function execute<T>(path: string, init: RequestInit, retryOnUnauthorized: boolean) {
  let token = getAccessToken();

  // Avoid paying for an expected 401 + retry when the signed access token is
  // already expired or within a few seconds of expiry. This is a local JWT-exp
  // check only; it does not call auth middleware or PostgreSQL. Concurrent
  // requests coalesce in refreshAccessToken().
  if (token && retryOnUnauthorized && !isAccessTokenFresh(token, PROACTIVE_REFRESH_WINDOW_MS)) {
    try {
      token = (await refreshForRequest()).accessToken;
    } catch (refreshError) {
      // If refresh is temporarily unavailable but the old access token still
      // has usable lifetime, let the business request proceed instead of
      // converting an auth-service outage into an immediate workspace outage.
      if (!isAccessTokenFresh(token, 0)) throw refreshError;
    }
  }

  try {
    return await sendRequest<T>(path, init, token);
  } catch (error) {
    if (!(error instanceof ApiRequestError) || error.status !== 401 || !retryOnUnauthorized) {
      throw error;
    }

    // Another concurrent protected request may already have proved the refresh
    // session invalid and cleared the access token. Do not rotate the same dead
    // refresh cookie again. Conversely, if another request successfully rotated
    // the session while this request was in flight, reuse that newer access token
    // instead of performing another refresh.
    const currentToken = getAccessToken();
    if (!currentToken) throw error;
    if (currentToken !== token && isAccessTokenFresh(currentToken, 0)) {
      return sendRequest<T>(path, init, currentToken);
    }

    const refreshed = await refreshForRequest();
    return sendRequest<T>(path, init, refreshed.accessToken);
  }
}

export function api<T>(
  path: string,
  init: RequestInit = {},
  options: ApiOptions = {},
): Promise<T> {
  const retryOnUnauthorized = options.retryOnUnauthorized !== false;
  const invalidateResourceCache = options.invalidateResourceCache !== false;
  const method = (init.method ?? "GET").toUpperCase();
  const canCoalesce = method === "GET" && init.body === undefined && init.signal === undefined;

  if (!canCoalesce) {
    return execute<T>(path, init, retryOnUnauthorized).then((result) => {
      // A successful business mutation may change any analytical/read-model
      // surface. Invalidate both completed resources and pending GET coalescing
      // at the commit boundary, so no post-mutation caller can adopt a promise
      // that started before the mutation. Semantically read-only POST endpoints
      // may explicitly opt out so previews do not destroy navigation warmth.
      if (
        invalidateResourceCache &&
        method !== "GET" &&
        method !== "HEAD" &&
        method !== "OPTIONS"
      ) {
        clearApiClientReadState();
      }
      return result;
    });
  }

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
