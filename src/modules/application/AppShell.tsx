"use client";

import Link from "next/link";
import { useState } from "react";
import { relativeTime, type ShopifyStatus } from "./shopify-api";
import { DEV_AUTH_BYPASS, useShopifySession } from "./ShopifySession";
import { shopifyApi } from "./shopify-client";
import { useShopifyResource } from "./useShopifyResource";

const sections = [
  { label: "Overview", href: "/app/overview" },
  { label: "Recommendations", href: "/app/recommendations" },
  { label: "Inventory", href: "/app/inventory" },
  { label: "Products", href: "/app/products" },
  { label: "Ads", href: "/app/ads" },
  { label: "Activity", href: "/app/activity" },
];

function LoginGate() {
  const { login, error } = useShopifySession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  return (
    <main className="auth-gate">
      <div className="auth-card">
        <Link className="control-brand" href="/">
          <span className="brand-bars" aria-hidden="true"><i /><i /><i /></span>
          <span>Northstar</span>
        </Link>
        <span className="page-eyebrow">MERCHANT ACCESS</span>
        <h1>Sign in to your commerce intelligence workspace.</h1>
        <p>Your session is backed by the API refresh cookie. Access tokens stay in memory.</p>
        <form onSubmit={async (event) => {
          event.preventDefault();
          setSubmitting(true);
          try { await login(email, password); } finally { setSubmitting(false); }
        }}>
          <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          {error ? <div className="inline-error">{error}</div> : null}
          <button className="primary" type="submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button>
        </form>
        <p className="auth-switch">No account yet? <Link href="/signup">Create one</Link></p>
      </div>
    </main>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, user, stores, store, selectStore, logout } = useShopifySession();
  const status = useShopifyResource<ShopifyStatus>(store ? "/status" : null);
  const [syncing, setSyncing] = useState(false);

  // DEV TESTING: auth gating is bypassed in development unless
  // NEXT_PUBLIC_REQUIRE_AUTH=true. Production still requires authentication.
  if (!ready && !DEV_AUTH_BYPASS) {
    return <main className="auth-gate"><div className="auth-card"><span className="page-eyebrow">INITIALIZING</span><h1>Loading workspace…</h1></div></main>;
  }
  if (!user && !DEV_AUTH_BYPASS) return <LoginGate />;

  const shopifyActive = store?.shopifyConnection?.status === "ACTIVE";
  const metaActive = store?.metaConnection?.status === "ACTIVE";
  const latestSync = status.data?.connection?.lastSyncedAt ?? null;
  const initials = user?.name?.slice(0, 2).toUpperCase() ?? user?.email.slice(0, 2).toUpperCase() ?? "DV";

  return (
    <div className="control-shell">
      <aside className="control-sidebar">
        <Link className="control-brand" href="/">
          <span className="brand-bars" aria-hidden="true"><i /><i /><i /></span>
          <span>Northstar</span>
        </Link>

        <div className="store-switcher">
          <span>STORE</span>
          {store ? <>
            <select value={store.id} onChange={(event) => selectStore(event.target.value)}>
              {stores.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <small>{store.myshopifyDomain}</small>
          </> : <small>{DEV_AUTH_BYPASS ? "Dev preview · no authenticated store" : "No store connected"}</small>}
        </div>

        <span className="control-nav-label">INTELLIGENCE</span>
        <nav className="control-nav" aria-label="Application navigation">
          {sections.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}
        </nav>

        <span className="control-nav-label control-nav-label-bottom">SYSTEM</span>
        <nav className="control-nav">
          <Link href="/app/integrations">Integrations</Link>
          <Link href="/app/settings">Settings</Link>
        </nav>

        <div className="control-sidebar-status">
          <span><i className={`dot ${shopifyActive ? "dot-ok" : ""}`} /> Shopify {shopifyActive ? "connected" : "not connected"}</span>
          <span><i className={`dot ${metaActive ? "dot-ok" : ""}`} /> Meta {metaActive ? "connected" : "not connected"}</span>
          <small>Last Shopify sync · {relativeTime(latestSync)}</small>
        </div>
      </aside>

      <div className="control-workspace">
        <header className="control-topbar">
          <div>
            <span className="control-kicker">COMMERCE INTELLIGENCE</span>
            <strong>{store?.name ?? "Local UI preview"}</strong>
          </div>
          <div className="control-topbar-actions">
            <span className="data-freshness"><i className={`dot ${shopifyActive ? "dot-ok" : ""}`} /> {shopifyActive ? `Shopify · ${relativeTime(latestSync)}` : DEV_AUTH_BYPASS && !user ? "Auth bypass · development" : "Shopify disconnected"}</span>
            <button type="button" disabled={!store || !shopifyActive || syncing} onClick={async () => {
              if (!store) return;
              setSyncing(true);
              try {
                await shopifyApi(store.id, "/sync", { method: "POST" });
                await status.reload();
              } finally {
                setSyncing(false);
              }
            }}>{syncing ? "Syncing…" : "Sync data"}</button>
            {user ? <button className="avatar" type="button" title="Sign out" onClick={() => void logout()}>{initials}</button> : <Link className="avatar" title="Create account" href="/signup">{initials}</Link>}
          </div>
        </header>
        <main className="control-content">
          {DEV_AUTH_BYPASS && !user ? <div className="connection-banner"><strong>Development auth bypass is active.</strong><span>Pages are accessible without a session for UI testing. Live Shopify API calls still require a real login/store.</span></div> : null}
          {user && !shopifyActive ? <div className="connection-banner"><strong>Shopify data is not active.</strong><span>Use Integrations to connect Shopify before relying on inventory or commerce metrics.</span></div> : null}
          {children}
        </main>
      </div>
    </div>
  );
}
