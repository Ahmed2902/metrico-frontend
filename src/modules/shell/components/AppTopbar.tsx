"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { syncShopifyStore } from "@/modules/shopify/shopify.api";
import type { ShopifyStatus } from "@/modules/shopify/shopify.types";
import { relativeTime } from "@/shared/lib/format";

type WorkspaceTheme = "dark" | "light";
const THEME_STORAGE_KEY = "stride-workspace-theme";

function resolveTheme(): WorkspaceTheme {
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function AppTopbar({
  status,
  reloadStatus,
}: {
  status: ShopifyStatus | null;
  reloadStatus: () => Promise<void>;
}) {
  const { user, store, logout } = useSession();
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [theme, setTheme] = useState<WorkspaceTheme>("dark");
  const active = store?.shopifyConnection?.status === "ACTIVE";
  const initials =
    user?.name?.trim().slice(0, 2).toUpperCase() ??
    user?.email.slice(0, 2).toUpperCase() ??
    "ST";

  useEffect(() => {
    const resolved = resolveTheme();
    setTheme(resolved);
    document.documentElement.dataset.strideTheme = resolved;
  }, []);

  function toggleTheme() {
    const next: WorkspaceTheme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    document.documentElement.dataset.strideTheme = next;
  }

  async function sync() {
    if (!store || !active || syncing) return;
    setSyncing(true);
    setSyncError(null);
    try {
      await syncShopifyStore(store.id);
      await reloadStatus();
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <header className="app-topbar">
      <div className="topbar-store-context">
        <span>Stride Intelligence</span>
        <strong>{store?.name ?? "Connect Shopify to begin"}</strong>
      </div>

      <div className="topbar-actions">
        <div className={`freshness-chip${active ? " good" : ""}`}>
          <i />
          <span>{active ? `Shopify · ${relativeTime(status?.connection?.lastSyncedAt)}` : "Shopify disconnected"}</span>
        </div>
        {syncError ? <span className="topbar-error" title={syncError}>Sync needs attention</span> : null}
        <button className="secondary-button" type="button" disabled={!active || syncing} onClick={() => void sync()}>
          {syncing ? "Syncing Shopify…" : "Sync Shopify"}
        </button>
        <button
          className="theme-toggle"
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          <span className="theme-toggle-icon" aria-hidden="true">{theme === "dark" ? "☾" : "☀"}</span>
          <span className="theme-toggle-label">{theme === "dark" ? "Dark" : "Light"}</span>
        </button>
        <Link className="icon-button" href="/app/integrations" aria-label="Integration health" title="Integration health">
          <span aria-hidden="true">↗</span>
        </Link>
        <div className="profile-menu">
          <button className="profile-avatar" type="button" title={user?.email ?? "Account"}>{initials}</button>
          <div className="profile-popover">
            <strong>{user?.name || "Merchant account"}</strong>
            <span>{user?.email}</span>
            <Link href="/">Back to Stride</Link>
            <button type="button" onClick={() => void logout()}>Sign out</button>
          </div>
        </div>
      </div>
    </header>
  );
}
