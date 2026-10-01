"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { AuthUser, RegisterInput, RegisterResult } from '@/modules/auth/auth.api';
import { api, clearApiClientReadState } from '@/shared/lib/api';
import { setShopifySessionKey } from '@/modules/shopify/shopify-app';
import type { SessionPixelInstallation, SessionStore } from './session.types';
type SessionContextValue = {
  ready: boolean; user: AuthUser | null; stores: SessionStore[]; store: SessionStore | null; error: string | null;
  login(email: string, password: string): Promise<void>; signup(input: RegisterInput): Promise<RegisterResult>;
  logout(): Promise<void>; selectStore(id: string): void; reloadStores(preferredStoreId?: string): Promise<SessionStore[]>;
  markShopifySynced(storeId: string, syncedAt?: string): void;
  updatePixelInstallation(storeId: string, installation: SessionPixelInstallation | null): void; clearError(): void;
};
const SessionContext = createContext<SessionContextValue | null>(null);
type Bootstrap = { store: { id: string; shop: string }; user: { id: string; shopifyUserId: string; role: string } };
let bootstrap: Promise<Bootstrap> | null = null;
function bootstrapShopify() {
  if (!bootstrap) bootstrap = api<Bootstrap>('/v1/integrations/shopify/session/bootstrap', { method: 'POST' }, { invalidateResourceCache: false })
    .catch(error => { bootstrap = null; throw error; });
  return bootstrap;
}
async function shopifyOnly(): Promise<never> { throw new Error('Open Stride from Shopify Admin to sign in.'); }
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const protectedRoute = pathname.startsWith('/app') || pathname.startsWith('/mcp/authorize');
  const [ready, setReady] = useState(!protectedRoute);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stores, setStores] = useState<SessionStore[]>([]);
  const [error, setError] = useState<string | null>(null);
  const reloadStores = useCallback(async () => {
    const context = await bootstrapShopify();
    const response = await api<{ stores: SessionStore[] }>('/v1/stores');
    const items = response.stores.filter(item => item.id === context.store.id);
    if (!items.length) throw new Error('Shopify authenticated your session, but your store could not be loaded. Please retry.');
    setStores(items); setError(null); return items;
  }, []);
  useEffect(() => {
    if (!protectedRoute) { setReady(true); return; }
    let active = true;
    setReady(false);
    void (async () => {
      try {
        const context = await bootstrapShopify();
        setShopifySessionKey(context.store.shop, context.user.shopifyUserId);
        clearApiClientReadState();
        if (!active) return;
        setUser({ id: context.user.id, email: '', name: context.user.role === 'OWNER' ? 'Shopify owner' : 'Shopify team member' });
        await reloadStores();
      } catch (err) { if (active) setError(err instanceof Error ? err.message : 'Shopify session could not be loaded.'); }
      finally { if (active) setReady(true); }
    })();
    return () => { active = false; };
  }, [protectedRoute, reloadStores]);
  const markShopifySynced = useCallback((id: string, syncedAt = new Date().toISOString()) => {
    setStores(items => items.map(item => item.id === id && item.shopifyConnection ? { ...item, shopifyConnection: { ...item.shopifyConnection, status: 'ACTIVE', lastSyncedAt: syncedAt } } : item));
  }, []);
  const updatePixelInstallation = useCallback((id: string, installation: SessionPixelInstallation | null) => {
    setStores(items => items.map(item => item.id === id ? { ...item, pixelInstallation: installation } : item));
  }, []);
  const logout = useCallback(async () => { window.open('https://admin.shopify.com', '_top'); }, []);
  const clearError = useCallback(() => setError(null), []);
  const selectStore = useCallback(() => { /* Shopify selects the shop, not a browser preference. */ }, []);
  const value = useMemo<SessionContextValue>(() => ({ ready, user, stores, store: stores[0] ?? null, error,
    login: shopifyOnly, signup: shopifyOnly, logout, selectStore, reloadStores, markShopifySynced, updatePixelInstallation, clearError }),
    [ready, user, stores, error, logout, selectStore, reloadStores, markShopifySynced, updatePixelInstallation, clearError]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
export function useSession() { const value = useContext(SessionContext); if (!value) throw new Error('useSession must be used inside SessionProvider'); return value; }
