"use client";

import Link from "next/link";
import { useState } from "react";
import { relativeTime, type ShopifyStatus } from "./shopify-api";
import { useShopifyResource, useShopifySession } from "./ShopifySession";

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
        <p>The app uses your existing backend session and only shows live Shopify data after a store is selected.</p>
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
      </div>
    </main>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, user, stores, store, selectStore, logout, shopify } = useShopifySession();
  const status = useShopifyResource<ShopifyStatus>(store ? "/status" : null);
  const [syncing, setSyncing] = useState(false);

  if (!ready) return <main className="auth-gate"><div className="auth-card"><span className="page-eyebrow">INITIALIZING</span><h1>Loading workspace…</h1></div></main>;
  if (!user) return <LoginGate />;
  if (!store) return <main className="auth-gate"><div className="auth-card"><span className="page-eyebrow">NO STORE</span><h1>No Shopify store is assigned to this account.</h1><p>Install/connect Shopify from the integration flow, then return here.</p></div></main>;

  const shopifyActive = store.shopifyConnection?.status === "ACTIVE";
  const metaActive = store.metaConnection?.status === "ACTIVE";
  const latestSync = status.data?.connection?.lastSyncedAt ?? null;

  return (
    <div className="control-shell">
      <aside className="control-sidebar">
        <Link className="control-brand" href="/">
          <span className="brand-bars" aria-hidden="true"><i /><i /><i /></span>
          <span>Northstar</span>
        </Link>

        <label className="store-switcher">
          <span>STORE</span>
          <select value={store.id} onChange={(event) => selectStore(event.target.value)}>
            {stores.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <small>{store.myshopifyDomain}</small>
        </label>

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
          <span><i className={`dot ${shopifyActive ? "dot-ok" : ""}`} /> Shopify {shopifyActive ? "connected" : store.shopifyConnection?.status?.toLowerCase() ?? "not connected"}</span>
          <span><i className={`dot ${metaActive ? "dot-ok" : ""}`} /> Meta {metaActive ? "connected" : "not connected"}</span>
          <small>Last Shopify sync · {relativeTime(latestSync)}</small>
        </div>
      </aside>

      <div className="control-workspace">
        <header className="control-topbar">
          <div>
            <span className="control-kicker">COMMERCE INTELLIGENCE</span>
            <strong>{store.name}</strong>
          </div>
          <div className="control-topbar-actions">
            <span className="data-freshness"><i className={`dot ${shopifyActive ? "dot-ok" : ""}`} /> {shopifyActive ? `Shopify · ${relativeTime(latestSync)}` : "Shopify disconnected"}</span>
            <button type="button" disabled={!shopifyActive || syncing} onClick={async () => {
              setSyncing(true);
              try { await shopify("/sync", { method: "POST" }); await status.reload(); }
              finally { setSyncing(false); }
            }}>{syncing ? "Syncing…" : "Sync data"}</button>
            <button className="avatar" type="button" title="Sign out" onClick={() => void logout()}>{user.name?.slice(0, 2).toUpperCase() ?? user.email.slice(0, 2).toUpperCase()}</button>
          </div>
        </header>
        <main className="control-content">
          {!shopifyActive ? <div className="connection-banner"><strong>Shopify data is not active.</strong><span>Use Integrations to reconnect before relying on inventory or commerce metrics.</span></div> : null}
          {children}
        </main>
      </div>
    </div>
  );
}
