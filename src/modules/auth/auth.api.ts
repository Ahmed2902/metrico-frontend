import { sendRequest } from "@/shared/lib/api-core";
import {
  getAccessToken,
  getCachedAuthSession,
  invalidateAccessToken,
  isAccessTokenFresh,
  requestPeerAuthSession,
  setAuthSession,
  type CachedAuthUser,
} from "./auth.store";

export type AuthUser = CachedAuthUser;

export type AuthSession = {
  user: AuthUser;
  accessToken: string;
};

export type RegisterInput = {
  email: string;
  password: string;
  name?: string;
};

export type RegisterResult = {
  user: AuthUser;
  emailVerificationRequired: true;
  verificationEmailSent: boolean;
};

const REFRESH_LOCK_NAME = "stride-auth-refresh-v1";
const REFRESH_REUSE_MIN_VALIDITY_MS = 30_000;

let csrfToken: string | null = null;
let csrfExpiresAt = 0;
let csrfPromise: Promise<string> | null = null;

type BrowserLockManager = {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
};

function browserLocks(): BrowserLockManager | null {
  if (typeof navigator === "undefined") return null;
  return (navigator as Navigator & { locks?: BrowserLockManager }).locks ?? null;
}

async function getCsrfToken(force = false) {
  if (!force && csrfToken && csrfExpiresAt > Date.now()) return csrfToken;
  if (!csrfPromise) {
    csrfPromise = sendRequest<{ csrfToken: string }>("/v1/auth/csrf")
      .then((result) => {
        csrfToken = result.csrfToken;
        csrfExpiresAt = Date.now() + 90 * 60 * 1000;
        return result.csrfToken;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

async function csrfPost<T>(path: string) {
  const request = async (force = false) => {
    const token = await getCsrfToken(force);
    return sendRequest<T>(path, {
      method: "POST",
      headers: { "x-csrf-token": token },
    });
  };

  try {
    return await request();
  } catch (error) {
    const status = typeof error === "object" && error !== null && "status" in error ? Number((error as { status?: unknown }).status) : 0;
    const code = typeof error === "object" && error !== null && "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
    if (status === 403 && code === "CSRF_INVALID") {
      csrfToken = null;
      csrfExpiresAt = 0;
      return request(true);
    }
    throw error;
  }
}

export function register(input: RegisterInput) {
  return sendRequest<RegisterResult>("/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function login(email: string, password: string) {
  const result = await sendRequest<AuthSession>("/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setAuthSession(result);
  return result;
}

export function verifyEmail(token: string) {
  return sendRequest<{ verified: true; user: AuthUser }>("/v1/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export function resendVerification(email: string) {
  return sendRequest<{ accepted: true }>("/v1/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function requestPasswordReset(email: string) {
  return sendRequest<{ accepted: true }>("/v1/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(token: string, password: string) {
  return sendRequest<{ reset: true }>("/v1/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

let refreshPromise: Promise<AuthSession> | null = null;

async function rotateRefreshSession(): Promise<AuthSession> {
  const tokenBeforeLock = getAccessToken();
  const rotate = async () => {
    // Another tab may have refreshed while this tab was waiting on the browser
    // lock. BroadcastChannel updates auth.store with that new access session;
    // in that case, reuse it instead of rotating the shared HttpOnly cookie again.
    const current = getCachedAuthSession();
    if (
      current &&
      current.accessToken !== tokenBeforeLock &&
      isAccessTokenFresh(current.accessToken, REFRESH_REUSE_MIN_VALIDITY_MS)
    ) {
      return current;
    }

    // A newly opened tab can miss the one-time refresh broadcast. Ask any live
    // peer for its current short-lived access session before touching the DB.
    const peer = await requestPeerAuthSession();
    if (peer && isAccessTokenFresh(peer.accessToken, REFRESH_REUSE_MIN_VALIDITY_MS)) {
      return peer;
    }

    const result = await csrfPost<AuthSession>("/v1/auth/refresh");
    setAuthSession(result);
    return result;
  };

  const locks = browserLocks();
  return locks ? locks.request(REFRESH_LOCK_NAME, rotate) : rotate();
}

export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = rotateRefreshSession().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function logout() {
  try {
    await csrfPost<void>("/v1/auth/logout");
  } finally {
    invalidateAccessToken();
    csrfToken = null;
    csrfExpiresAt = 0;
  }
}
