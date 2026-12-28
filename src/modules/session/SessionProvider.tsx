"use client";

import { setMoneyAllowed } from "@/shared/lib/money-access";
import { can } from "@/modules/team/roles";
import { useDemoData } from "@/modules/demo/DemoDataContext";
import { adChannelsFromStore, setActiveAdChannels } from "@/shared/config/ad-channels";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import type { AuthUser, RegisterInput, RegisterResult } from "@/modules/auth/auth.api";
import { setShopifySessionKey } from "@/modules/shopify/shopify-app";
import { api, clearApiClientReadState } from "@/shared/lib/api";
import {
  clearDevelopmentAutoSession,
  developmentAutoSessionEnabled,
  ensureDevelopmentAutoSession,
} from "./dev-session";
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
  throw new Error("Open Metrico from Shopify Admin to sign in.");
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const protectedRoute = pathname.startsWith("/app") || pathname.startsWith("/mcp/authorize");
  const localDevelopment = developmentAutoSessionEnabled();
  const [ready, setReady] = useState(!protectedRoute);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stores, setStores] = useState<SessionStore[]>([]);
  const [error, setError] = useState<string | null>(null);

  const reloadStores = useCallback(async (preferredStoreId?: string) => {
    if (localDevelopment) {
      const session = await ensureDevelopmentAutoSession();
      const response = await api<{ stores: SessionStore[] }>("/v1/stores");
      const targetStoreId = preferredStoreId ?? session.storeId;
      const items = response.stores.filter((item) => item.id === targetStoreId);
      if (!items.length) {
        throw new Error("The local auto-session Store could not be loaded. Check DEV_AUTO_SESSION_STORE_ID on the backend.");
      }
      setStores(items);
      setError(null);
      return items;
    }

    const context = await bootstrapShopify();
    const response = await api<{ stores: SessionStore[] }>("/v1/stores");
    const items = response.stores.filter((item) => item.id === context.store.id);
    if (!items.length) {
      throw new Error("Shopify authenticated your session, but your store could not be loaded. Please retry.");
    }
    setStores(items);
    setError(null);
    return items;
  }, [localDevelopment]);

  useEffect(() => {
    if (!protectedRoute) {
      setReady(true);
      return;
    }

    let active = true;
    setReady(false);

    void (async () => {
      let identityEstablished = false;
      try {
        if (localDevelopment) {
          const session = await ensureDevelopmentAutoSession();
          clearApiClientReadState();
          if (!active) return;
          setUser(session.user);
          identityEstablished = true;
          await reloadStores(session.storeId);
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
        identityEstablished = true;
        await reloadStores(context.store.id);
      } catch (err) {
        if (active) {
          if (!identityEstablished) setUser(null);
          setStores([]);
          setError(err instanceof Error ? err.message : "Metrico session could not be loaded.");
        }
      } finally {
        if (active) setReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [localDevelopment, protectedRoute, reloadStores]);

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
    if (localDevelopment) {
      clearDevelopmentAutoSession();
      clearApiClientReadState();
      setUser(null);
      setStores([]);
      window.location.reload();
      return;
    }
    window.open("https://admin.shopify.com", "_top");
  }, [localDevelopment]);

  const clearError = useCallback(() => setError(null), []);
  const selectStore = useCallback(() => {
    // Production store identity comes from Shopify. Local development is intentionally pinned
    // to the one Store selected by the backend auto-session resolver.
  }, []);

  // Set before any child renders so the reporting layer reads the selected store's connected channels.
  setActiveAdChannels(adChannelsFromStore(stores[0] ?? null), stores[0]?.id ?? null);

  // Money is hidden from roles that may not see it (a Viewer). Set before the screens render so every formatter reads the right answer.
  setMoneyAllowed(can(stores[0]?.role, "viewMoney"));
  const value = useMemo<SessionContextValue>(() => ({
    ready,
    user,
    stores,
    store: stores[0] ?? null,
    error,
    login: shopifyOnly,
    signup: shopifyOnly,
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
    error,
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
  const { mode } = useDemoData();
  // The simulation's read surfaces must remain explorable without a real TikTok or Pixel
  // connection. Project availability only inside the demo view; authentication, stored session
  // state, the top bar and all operational pages retain the actual merchant connections.
  const view = useMemo(() => mode === "demo" && value?.store ? {
    ...value,
    store: {
      ...value.store,
      shopifyConnection: { status: "ACTIVE" as const, lastSyncedAt: null },
      tiktokConnection: { status: "ACTIVE" as const, lastSyncedAt: null },
      metaConnection: null,
      pixelInstallation: { status: "ACTIVE" as const, lastEventAt: null, lastError: null },
    },
  } : value, [value, mode]);
  if (!view) throw new Error("useSession must be used inside SessionProvider");
  return view;
}

