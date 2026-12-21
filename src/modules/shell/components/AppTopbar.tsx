"use client";

import Link from "next/link";
import { dataMode, subscribeDataMode } from "@/modules/demo/demo-mode";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { syncAllShopifyData } from "@/modules/shopify/shopify.api";
import { relativeTime } from "@/shared/lib/format";
import { useWorkspaceTheme } from "../workspace-theme";
import { ShellIcon } from "./ShellIcon";
import { StoreSwitcher } from "./StoreSwitcher";
import { DataSourceMenu } from "@/modules/demo-data/DataSourceMenu";
import { useDataSource } from "@/modules/demo-data/scenario";

export function AppTopbar({
  navigationOpen = false,
  onOpenNavigation,
  onOpenSearch,
}: {
  navigationOpen?: boolean;
  onOpenNavigation?: () => void;
  onOpenSearch?: () => void;
}) {
  const { store, markShopifySynced } = useSession();
  const mode = useSyncExternalStore(
    subscribeDataMode,
    () => dataMode(store?.id),
    () => "live" as const,
  );
  const [dataSource] = useDataSource(store?.id);
  const demoData = dataSource === "demo";
  const { theme, toggleTheme } = useWorkspaceTheme();
  const [syncing, setSyncing] = useState(false);
  const [syncStage, setSyncStage] = useState<"queued" | "running" | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const active = store?.shopifyConnection?.status === "ACTIVE";
  async function sync() {
    if (!store || !canManage || !active || syncing || mode === "demo" || demoData) return;
    setSyncing(true);
    setSyncStage("queued");
    setSyncError(null);
    try {
      await syncAllShopifyData(store.id, (status) => {
        if (status.status.toUpperCase() !== "PENDING") setSyncStage("running");
      });
      markShopifySynced(store.id);
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : "Sync failed");
    } finally {
      setSyncing(false);
      setSyncStage(null);
    }
  }

  const syncLabel =
    syncStage === "queued"
      ? "Queued…"
      : syncStage === "running"
        ? "Syncing…"
        : "Sync";
  const syncContext =
    syncStage === "queued"
      ? "Shopify sync queued"
      : syncStage === "running"
        ? "Syncing Shopify products, inventory, orders and refunds"
        : syncError
          ? "Shopify sync needs attention"
          : active
            ? `Shopify synced ${relativeTime(store?.shopifyConnection?.lastSyncedAt)}`
            : "Connect Shopify to establish business truth";

  return (
    <header className="app-topbar stride-v2-topbar">
      <button
        className="stride-v2-mobile-menu"
        type="button"
        onClick={onOpenNavigation}
        aria-label="Open navigation"
        aria-controls="stride-primary-navigation"
        aria-expanded={navigationOpen}
      >
        <ShellIcon name="menu" size={19} />
      </button>

      <div className="stride-v2-topbar-context">
        <StoreSwitcher active={active} />
        <small aria-live="polite">{syncContext}</small>
      </div>

      <div className="stride-v2-topbar-actions">
        {onOpenSearch ? <SearchButton onOpen={onOpenSearch} /> : null}
        <DataSourceMenu />
        {syncError ? (
          <Link
            className="stride-v2-sync-error"
            href="/app/integrations"
            title={syncError}
          >
            Sync needs attention
          </Link>
        ) : null}
        <button
          className="secondary-button stride-v2-sync-button"
          type="button"
          disabled={!canManage || !active || syncing || mode === "demo" || demoData}
          title={
            mode === "demo" || demoData
              ? "Switch to Real data to synchronize Shopify."
              : "Sync Shopify products, inventory, orders and refunds"
          }
          onClick={() => void sync()}
          aria-busy={syncing}
        >
          <ShellIcon name="refresh" size={16} />
          <span>{syncLabel}</span>
        </button>
        <button
          className="theme-toggle stride-v2-icon-button"
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          <ShellIcon name={theme === "dark" ? "moon" : "sun"} size={18} />
        </button>
      </div>
    </header>
  );
}

/** Opens the search-and-jump palette. The shortcut shown is the one for this computer. */
function SearchButton({ onOpen }: { onOpen: () => void }) {
  const [mac, setMac] = useState(false);
  useEffect(() => { setMac(/mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent)); }, []);
  return (
    <button type="button" className="secondary-button mx-search-button" onClick={onOpen} aria-label="Search pages, actions and products" aria-keyshortcuts="Control+K Meta+K">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg><span className="mx-search-label">Search</span><kbd>{mac ? "⌘K" : "Ctrl K"}</kbd>
    </button>
  );
}
