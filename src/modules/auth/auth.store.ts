let accessToken: string | null = null;
const invalidationListeners = new Set<() => void>();

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

/**
 * Marks the current authenticated browser session unusable after a protected
 * request receives 401 and refresh also proves the refresh session is invalid.
 * Network/5xx refresh failures must not call this; they are retryable outages,
 * not evidence that the merchant is signed out.
 */
export function invalidateAccessToken() {
  accessToken = null;
  invalidationListeners.forEach((listener) => listener());
}

export function onAccessTokenInvalidated(listener: () => void) {
  invalidationListeners.add(listener);
  return () => {
    invalidationListeners.delete(listener);
  };
}
