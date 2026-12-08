"use client";

import Link from "next/link";
import { dataMode, subscribeDataMode } from "@/modules/demo/demo-mode";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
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
}: {
  navigationOpen?: boolean;
  onOpenNavigation?: () => void;
}) {
  const { user, store, logout, markShopifySynced } = useSession();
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
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const active = store?.shopifyConnection?.status === "ACTIVE";
  const initials =
    user?.name?.trim().slice(0, 2).toUpperCase() ??
    user?.email.slice(0, 2).toUpperCase() ??
    "ST";

  useEffect(() => {
    if (!profileOpen) return;

    const closeAndRestoreFocus = () => {
      setProfileOpen(false);
      requestAnimationFrame(() => profileTriggerRef.current?.focus());
    };
    const onPointerDown = (event: PointerEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      )
        setProfileOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeAndRestoreFocus();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [profileOpen]);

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

  const closeProfile = () => setProfileOpen(false);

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
        <div className="profile-menu stride-v2-profile-menu" ref={profileRef}>
          <button
            ref={profileTriggerRef}
            className="profile-avatar stride-v2-profile-avatar"
            type="button"
            title={user?.name || "Shopify account"}
            aria-label="Open account menu"
            aria-haspopup="menu"
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen((current) => !current)}
          >
            {initials}
          </button>
          <div
            className={`profile-popover stride-v2-profile-popover${profileOpen ? " open" : ""}`}
            role="menu"
            hidden={!profileOpen}
          >
            <strong>{user?.name || "Merchant account"}</strong>
            <span>Shopify Admin session</span>
            <Link
              href="/app/integrations"
              role="menuitem"
              onClick={closeProfile}
            >
              Connections
            </Link>
            <Link href="/app/settings" role="menuitem" onClick={closeProfile}>
              Settings
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                closeProfile();
                void logout();
              }}
            >
              Return to Shopify
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
