"use client";

import Link from "next/link";
import { dataMode, subscribeDataMode } from "@/modules/demo/demo-mode";
import { useState, useSyncExternalStore } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { syncAllShopifyData } from "@/modules/shopify/shopify.api";
import { relativeTime } from "@/shared/lib/format";
import { useWorkspaceTheme } from "../workspace-theme";
import { ShellIcon } from "./ShellIcon";
import { SearchButton } from "./SearchButton";
import { useCompactShell } from "./useCompactShell";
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
  const compact = useCompactShell();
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
        {/* The sidebar says which store this is and when it last synced; here only what is happening now. */}
        <small aria-live="polite">{syncStage || syncError || !active ? syncContext : ""}</small>
      </div>

      <div className="stride-v2-topbar-actions">
        {compact && onOpenSearch ? <SearchButton onOpen={onOpenSearch} /> : null}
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
