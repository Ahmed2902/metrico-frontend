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
  type AuthUser,
  type RegisterInput,
} from "@/modules/auth/auth.api";
import { setAccessToken } from "@/modules/auth/auth.store";
import type { StoreSummary } from "@/modules/shopify/shopify.types";
import { api } from "@/shared/lib/api";

const SELECTED_STORE_KEY = "northstar-store-id";

type SessionContextValue = {
  ready: boolean;
  user: AuthUser | null;
  stores: StoreSummary[];
  store: StoreSummary | null;
  error: string | null;
  login(email: string, password: string): Promise<void>;
  signup(input: RegisterInput): Promise<void>;
  logout(): Promise<void>;
  selectStore(storeId: string): void;
  reloadStores(preferredStoreId?: string): Promise<StoreSummary[]>;
  clearError(): void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

async function fetchStores() {
  const result = await api<{ stores: StoreSummary[] }>("/v1/stores");
  return result.stores;
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyStores = useCallback((items: StoreSummary[], preferredStoreId?: string) => {
    setStores(items);
    const remembered =
      typeof window !== "undefined" ? window.localStorage.getItem(SELECTED_STORE_KEY) : null;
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

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const session = await refreshAccessToken();
        if (!active) return;
        setUser(session.user);
        const items = await fetchStores();
        if (active) applyStores(items);
      } catch {
        setAccessToken(null);
        if (active) {
          setUser(null);
          setStores([]);
          setSelectedStoreId(null);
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
        setUser(session.user);
        applyStores(await fetchStores());
      } catch (loginError) {
        const message = loginError instanceof Error ? loginError.message : "Login failed";
        setError(message);
        throw loginError;
      }
    },
    [applyStores],
  );

  const signup = useCallback(
    async (input: RegisterInput) => {
      setError(null);
      try {
        const session = await registerRequest(input);
        setUser(session.user);
        applyStores(await fetchStores());
      } catch (signupError) {
        const message = signupError instanceof Error ? signupError.message : "Signup failed";
        setError(message);
        throw signupError;
      }
    },
    [applyStores],
  );

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      setUser(null);
      setStores([]);
      setSelectedStoreId(null);
      setError(null);
      if (typeof window !== "undefined") window.localStorage.removeItem(SELECTED_STORE_KEY);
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
