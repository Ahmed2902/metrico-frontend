"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { login as loginRequest, logout as logoutRequest, refreshAccessToken, register as registerRequest, type AuthUser, type RegisterInput } from "@/modules/auth/auth.api";
import { setAccessToken } from "@/modules/auth/auth.store";
import { api } from "@/shared/lib/api";
import type { StoreSummary } from "./shopify-api";

export const DEV_AUTH_BYPASS = process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_REQUIRE_AUTH !== "true";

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
  reloadStores(): Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

async function fetchStores() {
  const result = await api<{ stores: StoreSummary[] }>("/v1/stores");
  return result.stores;
}

export function ShopifySessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyStores = useCallback((items: StoreSummary[]) => {
    setStores(items);
    const remembered = typeof window !== "undefined" ? window.localStorage.getItem("northstar-store-id") : null;
    const next = items.find((item) => item.id === remembered)?.id ?? items[0]?.id ?? null;
    setSelectedStoreId(next);
  }, []);

  const reloadStores = useCallback(async () => {
    applyStores(await fetchStores());
  }, [applyStores]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const session = await refreshAccessToken();
        if (!active) return;
        setUser(session.user);
        applyStores(await fetchStores());
      } catch {
        setAccessToken(null);
        if (active) {
          setUser(null);
          setStores([]);
        }
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => { active = false; };
  }, [applyStores]);

  const login = useCallback(async (email: string, password: string) => {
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
  }, [applyStores]);

  const signup = useCallback(async (input: RegisterInput) => {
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
  }, [applyStores]);

  const logout = useCallback(async () => {
    await logoutRequest();
    setUser(null);
    setStores([]);
    setSelectedStoreId(null);
  }, []);

  const selectStore = useCallback((storeId: string) => {
    setSelectedStoreId(storeId);
    if (typeof window !== "undefined") window.localStorage.setItem("northstar-store-id", storeId);
  }, []);

  const store = stores.find((item) => item.id === selectedStoreId) ?? null;
  const value = useMemo<SessionContextValue>(() => ({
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
  }), [ready, user, stores, store, error, login, signup, logout, selectStore, reloadStores]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useShopifySession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useShopifySession must be used inside ShopifySessionProvider");
  return value;
}
