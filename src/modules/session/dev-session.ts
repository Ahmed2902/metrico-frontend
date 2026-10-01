import { getCachedAuthSession, invalidateAccessToken, isAccessTokenFresh, setAuthSession } from "@/modules/auth/auth.store";
import { sendRequest } from "@/shared/lib/api-core";

export type DevelopmentAutoSession = {
  user: { id: string; email: string; name?: string | null };
  accessToken: string;
  storeId: string;
};

let bootstrapPromise: Promise<DevelopmentAutoSession> | null = null;

export function developmentAutoSessionEnabled() {
  return process.env.NODE_ENV === "development";
}

/**
 * Compatibility export for the old local sign-in component. The manual local-login flow is no
 * longer active; development uses the automatic session bootstrap instead.
 */
export function devStandaloneAuthEnabled() {
  return false;
}

export async function ensureDevelopmentAutoSession(force = false): Promise<DevelopmentAutoSession> {
  if (!developmentAutoSessionEnabled()) {
    throw new Error("Development auto session is available only in next dev.");
  }

  const cached = getCachedAuthSession();
  if (!force && cached && isAccessTokenFresh(cached.accessToken, 15_000) && typeof window !== "undefined") {
    const storeId = window.sessionStorage.getItem("stride-dev-auto-store-id");
    if (storeId) return { user: cached.user, accessToken: cached.accessToken, storeId };
  }

  if (force) {
    invalidateAccessToken();
    bootstrapPromise = null;
  }

  if (!bootstrapPromise) {
    bootstrapPromise = sendRequest<DevelopmentAutoSession>("/v1/auth/dev-session", { method: "POST" })
      .then((session) => {
        setAuthSession({ user: session.user, accessToken: session.accessToken });
        if (typeof window !== "undefined") {
          try {
            window.sessionStorage.setItem("stride-dev-auto-store-id", session.storeId);
          } catch {
            // The in-memory auth session still works when sessionStorage is unavailable.
          }
        }
        return session;
      })
      .finally(() => {
        bootstrapPromise = null;
      });
  }

  return bootstrapPromise;
}

export function clearDevelopmentAutoSession() {
  invalidateAccessToken();
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem("stride-dev-auto-store-id");
    } catch {
      // Nothing else to clear.
    }
  }
  bootstrapPromise = null;
}
