"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import {
  login as legacyLogin,
  logout as legacyLogout,
  register as legacyRegister,
  type AuthUser,
  type RegisterInput,
  type RegisterResult,
} from "@/modules/auth/auth.api";
import {
  getCachedAuthSession,
  invalidateAccessToken,
  isAccessTokenFresh,
} from "@/modules/auth/auth.store";
import { setShopifySessionKey } from "@/modules/shopify/shopify-app";
import { api, clearApiClientReadState } from "@/shared/lib/api";
import { devStandaloneAuthEnabled } from "./dev-session";
import type { SessionPixelInstallation, SessionStore } from "./session.types";

type SessionContextValue = {
  ready: boolean;
  user: AuthUser | null;
  stores: SessionStore[];
  store: SessionStore | null;
  error: string | null;
  login(email: string, password: string): Promise<void>;
  signup(input: RegisterInput): Promise<RegisterResult>;
  logout(): Promise<void>;
  selectStore(id: string): void;
  reloadStores(preferredStoreId?: string): Promise<SessionStore[]>;
  markShopifySynced(storeId: string, syncedAt?: string): void;
  updatePixelInstallation(storeId: string, installation: SessionPixelInstallation | null): void;
  clearError(): void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

type Bootstrap = {
  store: { id: string; shop: string };
  user: { id: string; shopifyUserId: string; role: string };
};

let bootstrap: Promise<Bootstrap> | null = null;

function bootstrapShopify() {
  if (!bootstrap) {
    bootstrap = api<Bootstrap>(
      "/v1/integrations/shopify/session/bootstrap",
      { method: "POST" },
      { invalidateResourceCache: false },
    ).catch((error) => {
      bootstrap = null;
      throw error;
    });
  }
  return bootstrap;
}

async function shopifyOnly(): Promise<never> {
  throw new Error("Open Stride from Shopify Admin to sign in.");
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const protectedRoute = pathname.startsWith("/app") || pathname.startsWith("/mcp/authorize");
  const developmentAuth = devStandaloneAuthEnabled();
  const [ready, setReady] = useState(!protectedRoute);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stores, setStores] = useState<SessionStore[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reloadStores = useCallback(async (preferredStoreId?: string) => {
    let items: SessionStore[];

    if (developmentAuth) {
      const response = await api<{ stores: SessionStore[] }>("/v1/stores");
      items = response.stores;
      if (!items.length) {
        throw new Error("Your local account does not have a store yet. Seed or connect a development store before opening the workspace.");
      }
    } else {
      const context = await bootstrapShopify();
      const response = await api<{ stores: SessionStore[] }>("/v1/stores");
      items = response.stores.filter((item) => item.id === context.store.id);
      if (!items.length) {
        throw new Error("Shopify authenticated your session, but your store could not be loaded. Please retry.");
      }
    }

    setStores(items);
    setSelectedStoreId((current) => {
      const requested = preferredStoreId ?? current;
      if (requested && items.some((item) => item.id === requested)) return requested;
      return items[0]?.id ?? null;
    });
    setError(null);
    return items;
  }, [developmentAuth]);

  useEffect(() => {
    if (!protectedRoute) {
      setReady(true);
      return;
    }

    let active = true;
    setReady(false);

    void (async () => {
      try {
        if (developmentAuth) {
          const cached = getCachedAuthSession();
          if (!cached || !isAccessTokenFresh(cached.accessToken)) {
            if (cached) invalidateAccessToken();
            if (!active) return;
            setUser(null);
            setStores([]);
            setSelectedStoreId(null);
            setError(null);
            return;
          }

          setUser(cached.user);
          clearApiClientReadState();
          await reloadStores();
          return;
        }

        const context = await bootstrapShopify();
        setShopifySessionKey(context.store.shop, context.user.shopifyUserId);
        clearApiClientReadState();
        if (!active) return;
        setUser({
          id: context.user.id,
          email: "",
          name: context.user.role === "OWNER" ? "Shopify owner" : "Shopify team member",
        });
        await reloadStores(context.store.id);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Shopify session could not be loaded.");
        }
      } finally {
        if (active) setReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [developmentAuth, protectedRoute, reloadStores]);

  const login = useCallback(async (email: string, password: string) => {
    if (!developmentAuth) return shopifyOnly();
    const session = await legacyLogin(email, password);
    clearApiClientReadState();
    setUser(session.user);
    setError(null);
    await reloadStores();
  }, [developmentAuth, reloadStores]);

  const signup = useCallback(async (input: RegisterInput) => {
    if (!developmentAuth) return shopifyOnly();
    return legacyRegister(input);
  }, [developmentAuth]);

  const markShopifySynced = useCallback((id: string, syncedAt = new Date().toISOString()) => {
    setStores((items) => items.map((item) => item.id === id && item.shopifyConnection
      ? {
          ...item,
          shopifyConnection: {
            ...item.shopifyConnection,
            status: "ACTIVE",
            lastSyncedAt: syncedAt,
          },
        }
      : item));
  }, []);

  const updatePixelInstallation = useCallback((id: string, installation: SessionPixelInstallation | null) => {
    setStores((items) => items.map((item) => item.id === id ? { ...item, pixelInstallation: installation } : item));
  }, []);

  const logout = useCallback(async () => {
    if (developmentAuth) {
      try {
        await legacyLogout();
      } finally {
        clearApiClientReadState();
        setUser(null);
        setStores([]);
        setSelectedStoreId(null);
        setError(null);
      }
      return;
    }
    window.open("https://admin.shopify.com", "_top");
  }, [developmentAuth]);

  const clearError = useCallback(() => setError(null), []);

  const selectStore = useCallback((id: string) => {
    if (!developmentAuth) return;
    setSelectedStoreId((current) => stores.some((item) => item.id === id) ? id : current);
    clearApiClientReadState();
  }, [developmentAuth, stores]);

  const store = stores.find((item) => item.id === selectedStoreId) ?? stores[0] ?? null;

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
    markShopifySynced,
    updatePixelInstallation,
    clearError,
  }), [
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
  ]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
