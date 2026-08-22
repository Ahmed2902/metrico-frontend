"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { API_BASE_URL, type StoreSummary } from "./shopify-api";

type User = { id: string; email: string; name?: string | null };

type SessionContextValue = {
  ready: boolean;
  user: User | null;
  stores: StoreSummary[];
  store: StoreSummary | null;
  accessToken: string | null;
  error: string | null;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  selectStore(storeId: string): void;
  api<T>(path: string, init?: RequestInit): Promise<T>;
  shopify<T>(path: string, init?: RequestInit): Promise<T>;
  reloadStores(): Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null) as { message?: string } | null;
  if (!response.ok) throw new Error(body?.message ?? `Request failed (${response.status})`);
  return body as T;
}

export function ShopifySessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rawApi = useCallback(async <T,>(path: string, init: RequestInit = {}, token?: string | null) => {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, credentials: "include" });
    return parseResponse<T>(response);
  }, []);

  const refresh = useCallback(async () => {
    const result = await rawApi<{ user: User; accessToken: string }>("/v1/auth/refresh", { method: "POST" });
    setUser(result.user);
    setAccessToken(result.accessToken);
    return result.accessToken;
  }, [rawApi]);

  const api = useCallback(async <T,>(path: string, init: RequestInit = {}) => {
    let token = accessToken;
    if (!token) token = await refresh();
    try {
      return await rawApi<T>(path, init, token);
    } catch (requestError) {
      if (!(requestError instanceof Error) || !/401|session|token|auth/i.test(requestError.message)) throw requestError;
      const nextToken = await refresh();
      return rawApi<T>(path, init, nextToken);
    }
  }, [accessToken, rawApi, refresh]);

  const loadStoresWithToken = useCallback(async (token: string) => {
    const result = await rawApi<{ stores: StoreSummary[] }>("/v1/stores", {}, token);
    setStores(result.stores);
    const remembered = typeof window !== "undefined" ? window.localStorage.getItem("northstar-store-id") : null;
    const next = result.stores.find((item) => item.id === remembered)?.id ?? result.stores[0]?.id ?? null;
    setSelectedStoreId(next);
  }, [rawApi]);

  const reloadStores = useCallback(async () => {
    let token = accessToken;
    if (!token) token = await refresh();
    await loadStoresWithToken(token);
  }, [accessToken, loadStoresWithToken, refresh]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await refresh();
        if (!active) return;
        await loadStoresWithToken(token);
      } catch {
        if (active) {
          setUser(null);
          setAccessToken(null);
          setStores([]);
        }
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => { active = false; };
  }, [loadStoresWithToken, refresh]);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    try {
      const result = await rawApi<{ user: User; accessToken: string }>("/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setUser(result.user);
      setAccessToken(result.accessToken);
      await loadStoresWithToken(result.accessToken);
    } catch (loginError) {
      const message = loginError instanceof Error ? loginError.message : "Login failed";
      setError(message);
      throw loginError;
    }
  }, [loadStoresWithToken, rawApi]);

  const logout = useCallback(async () => {
    try { await rawApi<void>("/v1/auth/logout", { method: "POST" }, accessToken); } catch { /* clear locally regardless */ }
    setUser(null);
    setAccessToken(null);
    setStores([]);
    setSelectedStoreId(null);
  }, [accessToken, rawApi]);

  const selectStore = useCallback((storeId: string) => {
    setSelectedStoreId(storeId);
    if (typeof window !== "undefined") window.localStorage.setItem("northstar-store-id", storeId);
  }, []);

  const store = stores.find((item) => item.id === selectedStoreId) ?? null;
  const shopify = useCallback(async <T,>(path: string, init: RequestInit = {}) => {
    if (!store) throw new Error("Select a store first");
    return api<T>(`/v1/stores/${store.id}/integrations/shopify${path}`, init);
  }, [api, store]);

  const value = useMemo<SessionContextValue>(() => ({
    ready, user, stores, store, accessToken, error, login, logout, selectStore, api, shopify, reloadStores,
  }), [ready, user, stores, store, accessToken, error, login, logout, selectStore, api, shopify, reloadStores]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useShopifySession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useShopifySession must be used inside ShopifySessionProvider");
  return value;
}

export function useShopifyResource<T>(path: string | null, refreshKey = 0) {
  const { shopify, store } = useShopifySession();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(path && store));
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!path || !store) { setData(null); setLoading(false); return; }
    setLoading(true);
    setError(null);
    try { setData(await shopify<T>(path)); }
    catch (resourceError) { setError(resourceError instanceof Error ? resourceError.message : "Request failed"); }
    finally { setLoading(false); }
  }, [path, shopify, store]);

  useEffect(() => { void reload(); }, [reload, refreshKey]);
  return { data, loading, error, reload };
}
