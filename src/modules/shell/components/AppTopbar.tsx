"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { syncShopifyStore } from "@/modules/shopify/shopify.api";
import { relativeTime } from "@/shared/lib/format";
import { useWorkspaceTheme } from "../workspace-theme";
import { Brand } from "./Brand";
import { ShellIcon } from "./ShellIcon";

export function AppTopbar() {
  const { user, store, logout, markShopifySynced } = useSession();
  const { theme, toggleTheme } = useWorkspaceTheme();
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const active = store?.shopifyConnection?.status === "ACTIVE";
  const initials =
    user?.name?.trim().slice(0, 2).toUpperCase() ??
    user?.email.slice(0, 2).toUpperCase() ??
    "ST";

  async function sync() {
    if (!store || !active || syncing) return;
    setSyncing(true);
    setSyncError(null);
    try {
      await syncShopifyStore(store.id);
      // The compact topbar action is the routine/current-data refresh. Historical order imports
      // are managed from Integrations so a normal refresh never restarts an expensive full backfill.
      markShopifySynced(store.id);
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <header className="app-topbar">
      <div className="topbar-brand-zone">
        <Brand href="/app/overview" tone="light" />
        <span className="topbar-product-name">Intelligence</span>
      </div>

      <div className="topbar-store-context">
        <span>Workspace</span>
        <strong>{store?.name ?? "Connect Shopify to begin"}</strong>
      </div>

      <div className="topbar-actions">
        <div className={`freshness-chip${active ? " good" : ""}`}>
          <i />
          <span>{active ? `Shopify · ${relativeTime(store?.shopifyConnection?.lastSyncedAt)}` : "Shopify disconnected"}</span>
        </div>
        {syncError ? (
          <Link
            className="topbar-error"
            href="/app/integrations"
            title="Open Integrations"
            aria-label={`Shopify sync failed: ${syncError}. Open Integrations.`}
          >
            <span aria-hidden="true">Sync failed: {syncError}</span>
          </Link>
        ) : null}
        <button className="secondary-button topbar-sync" type="button" disabled={!active || syncing} onClick={() => void sync()}>
          <ShellIcon name="refresh" size={17} />
          <span>{syncing ? "Syncing…" : "Sync data"}</span>
        </button>
        <button
          className="theme-toggle"
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          <span className="theme-toggle-icon" aria-hidden="true">
            <ShellIcon name={theme === "dark" ? "moon" : "sun"} size={18} />
          </span>
          <span className="theme-toggle-label">{theme === "dark" ? "Dark" : "Light"}</span>
        </button>
        <Link className="icon-button" href="/app/integrations" aria-label="Integration health" title="Integration health">
          <ShellIcon name="activity" size={19} />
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
