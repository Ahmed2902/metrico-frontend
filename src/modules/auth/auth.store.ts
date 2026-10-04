export type CachedAuthUser = {
  id: string;
  email: string;
  name?: string | null;
};

export type CachedAuthSession = {
  user: CachedAuthUser;
  accessToken: string;
};

const SESSION_STORAGE_KEY = "stride-auth-session-v1";
const AUTH_CHANNEL_NAME = "stride-auth-v1";
const PEER_SESSION_MIN_VALIDITY_MS = 30_000;
const PEER_SESSION_HANDOFF_TIMEOUT_MS = 300;

let authSession: CachedAuthSession | null = null;
let hydrated = false;
let channel: BroadcastChannel | null = null;
const invalidationListeners = new Set<() => void>();
const peerSessionRequests = new Map<string, (session: CachedAuthSession) => void>();

type AuthChannelMessage =
  | { type: "session"; session: CachedAuthSession }
  | { type: "invalidate" }
  | { type: "session-request"; requestId: string }
  | { type: "session-response"; requestId: string; session: CachedAuthSession };

function tokenExpiryMs(token: string): number | null {
  try {
    const segment = token.split(".")[1];
    if (!segment) return null;
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === "number" && Number.isFinite(payload.exp)
      ? payload.exp * 1000
      : null;
  } catch {
    return null;
  }
}

export function isAccessTokenFresh(token: string, minimumValidityMs = 0) {
  const expiresAt = tokenExpiryMs(token);
  return expiresAt !== null && expiresAt > Date.now() + minimumValidityMs;
}

export function getAccessTokenExpiresAt(token = getAccessToken()) {
  return token ? tokenExpiryMs(token) : null;
}

function writeSessionStorage(session: CachedAuthSession | null) {
  if (typeof window === "undefined") return;
  try {
    if (session) window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    else window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // sessionStorage is a performance optimization. Authentication still works
    // with the in-memory token when browser storage is unavailable.
  }
}

function readSessionStorage(): CachedAuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<CachedAuthSession>;
    if (
      !value.user ||
      typeof value.user.id !== "string" ||
      typeof value.user.email !== "string" ||
      typeof value.accessToken !== "string" ||
      !tokenExpiryMs(value.accessToken)
    ) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return value as CachedAuthSession;
  } catch {
    return null;
  }
}

function applySession(session: CachedAuthSession | null) {
  authSession = session;
  hydrated = true;
  writeSessionStorage(session);
}

function notifyInvalidated() {
  invalidationListeners.forEach((listener) => listener());
}

function requestId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getChannel() {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  if (channel) return channel;

  channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
  channel.addEventListener("message", (event: MessageEvent<AuthChannelMessage>) => {
    const message = event.data;
    if (!message || typeof message !== "object") return;

    if (message.type === "session") {
      applySession(message.session);
      return;
    }

    if (message.type === "invalidate") {
      applySession(null);
      notifyInvalidated();
      return;
    }

    if (message.type === "session-request") {
      if (authSession && isAccessTokenFresh(authSession.accessToken, PEER_SESSION_MIN_VALIDITY_MS)) {
        channel?.postMessage({
          type: "session-response",
          requestId: message.requestId,
          session: authSession,
        } satisfies AuthChannelMessage);
      }
      return;
    }

    if (message.type === "session-response") {
      const resolve = peerSessionRequests.get(message.requestId);
      if (resolve) resolve(message.session);
    }
  });
  return channel;
}

function hydrate() {
  if (hydrated) return;
  applySession(readSessionStorage());
  getChannel();
}

export function getCachedAuthSession() {
  hydrate();
  return authSession;
}

export function getAccessToken() {
  return getCachedAuthSession()?.accessToken ?? null;
}

export function setAuthSession(session: CachedAuthSession, broadcast = true) {
  applySession(session);
  if (broadcast) getChannel()?.postMessage({ type: "session", session } satisfies AuthChannelMessage);
}

/**
 * Ask already-open Metrico tabs for their current short-lived access session.
 * This avoids rotating the shared HttpOnly refresh cookie just because a new
 * tab was opened. The token is never persisted to localStorage.
 *
 * The bounded handoff window intentionally favors refresh-session correctness
 * over a second cookie rotation. It is paid only when a real refresh is needed,
 * never on ordinary buttons, navigation, or F5 with a fresh tab session.
 */
export async function requestPeerAuthSession(
  timeoutMs = PEER_SESSION_HANDOFF_TIMEOUT_MS,
): Promise<CachedAuthSession | null> {
  hydrate();
  const authChannel = getChannel();
  if (!authChannel || typeof window === "undefined") return null;

  const id = requestId();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (session: CachedAuthSession | null) => {
      if (settled) return;
      settled = true;
      peerSessionRequests.delete(id);
      window.clearTimeout(timer);
      if (session) applySession(session);
      resolve(session);
    };

    const timer = window.setTimeout(() => finish(null), timeoutMs);
    peerSessionRequests.set(id, (session) => finish(session));
    authChannel.postMessage({ type: "session-request", requestId: id } satisfies AuthChannelMessage);
  });
}

/**
 * Compatibility helper for local clearing. New successful login/refresh flows
 * should use setAuthSession so the user snapshot and access token stay together.
 */
export function setAccessToken(token: string | null) {
  hydrate();
  if (token === null) {
    applySession(null);
    return;
  }
  if (authSession) applySession({ ...authSession, accessToken: token });
}

/**
 * Marks the authenticated browser session unusable after refresh itself proves
 * the refresh session is invalid. This broadcasts logout to sibling tabs.
 * Network/5xx refresh failures must not call this.
 */
export function invalidateAccessToken() {
  applySession(null);
  getChannel()?.postMessage({ type: "invalidate" } satisfies AuthChannelMessage);
  notifyInvalidated();
}

export function onAccessTokenInvalidated(listener: () => void) {
  invalidationListeners.add(listener);
  return () => {
    invalidationListeners.delete(listener);
  };
}
