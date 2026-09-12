"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  login as loginRequest,
  logout as logoutRequest,
  refreshAccessToken,
  register as registerRequest,
  type AuthSession,
  type AuthUser,
  type RegisterInput,
  type RegisterResult,
} from "@/modules/auth/auth.api";
import {
  getCachedAuthSession,
  isAccessTokenFresh,
  onAccessTokenInvalidated,
  setAccessToken,
} from "@/modules/auth/auth.store";
import { clearApiResourceCache } from "@/shared/lib/api-resource-cache";
import { api } from "@/shared/lib/api";
import type { SessionPixelInstallation, SessionStore } from "./session.types";

const SELECTED_STORE_KEY = "stride-store-id";
const LEGACY_SELECTED_STORE_KEY = "northstar-store-id";
const BOOTSTRAP_REFRESH_WINDOW_MS = 30_000;

type SessionContextValue = {
  ready: boolean;
  user: AuthUser | null;
  stores: SessionStore[];
  store: SessionStore | null;
  error: string | null;
  login(email: string, password: string): Promise<void>;
  signup(input: RegisterInput): Promise<RegisterResult>;
  logout(): Promise<void>;
  selectStore(storeId: string): void;
  reloadStores(preferredStoreId?: string): Promise<SessionStore[]>;
  markShopifySynced(storeId: string, syncedAt?: string): void;
  updatePixelInstallation(storeId: string, installation: SessionPixelInstallation | null): void;
  clearError(): void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

async function fetchStores() {
  const result = await api<{ stores: SessionStore[] }>("/v1/stores");
  return result.stores;
}

async function bootstrapAuthSession(): Promise<AuthSession> {
  const cached = getCachedAuthSession();
  if (cached && isAccessTokenFresh(cached.accessToken, BOOTSTRAP_REFRESH_WINDOW_MS)) {
    return cached;
  }

  try {
    return await refreshAccessToken();
  } catch (error) {
    // A temporary refresh outage should not destroy a still-valid access token.
    // Let the workspace use the remaining signed-token lifetime and retry refresh
    // on the next protected request if needed.
    if (cached && isAccessTokenFresh(cached.accessToken, 0)) return cached;
    throw error;
  }
}

function rememberedStoreId() {
  if (typeof window === "undefined") return null;
  const current = window.localStorage.getItem(SELECTED_STORE_KEY);
  if (current) return current;
  const legacy = window.localStorage.getItem(LEGACY_SELECTED_STORE_KEY);
  if (legacy) {
    window.localStorage.setItem(SELECTED_STORE_KEY, legacy);
    window.localStorage.removeItem(LEGACY_SELECTED_STORE_KEY);
  }
  return legacy;
}

function clearRememberedStore() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SELECTED_STORE_KEY);
  window.localStorage.removeItem(LEGACY_SELECTED_STORE_KEY);
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stores, setStores] = useState<SessionStore[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyStores = useCallback((items: SessionStore[], preferredStoreId?: string) => {
    setStores(items);
    const remembered = rememberedStoreId();
    const next =
      items.find((item) => item.id === preferredStoreId)?.id ??
      items.find((item) => item.id === remembered)?.id ??
      items[0]?.id ??
      null;
    setSelectedStoreId(next);
    if (next && typeof window !== "undefined") {
      window.localStorage.setItem(SELECTED_STORE_KEY, next);
    }
  }, []);

  const reloadStores = useCallback(
    async (preferredStoreId?: string) => {
      const items = await fetchStores();
      applyStores(items, preferredStoreId);
      return items;
    },
    [applyStores],
  );

  const markShopifySynced = useCallback((storeId: string, syncedAt = new Date().toISOString()) => {
    // A successful /sync response is only returned after the backend commits
    // ShopifyConnection.lastSyncedAt. Reflect that committed fact locally rather
    // than issuing another status/read request purely to repaint the shell.
    setStores((items) =>
      items.map((item) =>
        item.id === storeId && item.shopifyConnection
          ? {
              ...item,
              shopifyConnection: {
                ...item.shopifyConnection,
                status: "ACTIVE",
                lastSyncedAt: syncedAt,
              },
            }
          : item,
      ),
    );
  }, []);

  const updatePixelInstallation = useCallback(
    (storeId: string, installation: SessionPixelInstallation | null) => {
      // Pixel install/repair already returns the committed installation state. Keep the compact
      // Store session summary synchronized from that mutation result instead of issuing a second
      // GET /pixel/status request purely to repaint read-only Pixel workspaces.
      setStores((items) =>
        items.map((item) =>
          item.id === storeId ? { ...item, pixelInstallation: installation } : item,
        ),
      );
    },
    [],
  );

  useEffect(() => onAccessTokenInvalidated(() => {
    clearApiResourceCache();
    setUser(null);
    setStores([]);
    setSelectedStoreId(null);
    setError(null);
    clearRememberedStore();
  }), []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const session = await bootstrapAuthSession();
        if (!active) return;

        // A fresh access session is restored from tab-scoped storage without
        // touching the refresh-session table. Store discovery remains secondary
        // so a temporary /stores failure cannot log the merchant out.
        setUser(session.user);
        setError(null);

        try {
          const items = await fetchStores();
          if (active) applyStores(items);
        } catch {
          if (active) {
            setStores([]);
            setSelectedStoreId(null);
            setError("Signed in, but Stride could not load your stores. Retry from Operations.");
          }
        }
      } catch {
        setAccessToken(null);
        clearApiResourceCache();
        if (active) {
          setUser(null);
          setStores([]);
          setSelectedStoreId(null);
          setError(null);
        }
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [applyStores]);

  const login = useCallback(
    async (email: string, password: string) => {
      setError(null);
      try {
        const session = await loginRequest(email, password);
        clearApiResourceCache();
        setUser(session.user);

        try {
          applyStores(await fetchStores());
        } catch {
          setStores([]);
          setSelectedStoreId(null);
          setError("Signed in, but Stride could not load your stores. Retry from Operations.");
        }
      } catch (loginError) {
        const message = loginError instanceof Error ? loginError.message : "Login failed";
        setError(message);
        throw loginError;
      }
    },
    [applyStores],
  );

  const signup = useCallback(async (input: RegisterInput) => {
    setError(null);
    try {
      return await registerRequest(input);
    } catch (signupError) {
      const message = signupError instanceof Error ? signupError.message : "Signup failed";
      setError(message);
      throw signupError;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      clearApiResourceCache();
      setUser(null);
      setStores([]);
      setSelectedStoreId(null);
      setError(null);
      clearRememberedStore();
    }
  }, []);

  const selectStore = useCallback((storeId: string) => {
    setSelectedStoreId(storeId);
    if (typeof window !== "undefined") window.localStorage.setItem(SELECTED_STORE_KEY, storeId);
  }, []);

  const clearError = useCallback(() => setError(null), []);
  const store = stores.find((item) => item.id === selectedStoreId) ?? null;

  const value = useMemo<SessionContextValue>(
    () => ({
      ready,
      user,
      stores,
      store,
      error,
      login,
      signup,
      logout,
      selectStore,
      reloadStores,
      markShopifySynced,
      updatePixelInstallation,
      clearError,
    }),
    [
      ready,
      user,
      stores,
      store,
      error,
      login,
      signup,
      logout,
      selectStore,
      reloadStores,
      markShopifySynced,
      updatePixelInstallation,
      clearError,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
