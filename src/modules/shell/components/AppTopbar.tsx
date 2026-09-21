"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { getShopifySync, syncShopifyStore } from "@/modules/shopify/shopify.api";
import { relativeTime } from "@/shared/lib/format";
import { useWorkspaceTheme } from "../workspace-theme";
import { ShellIcon } from "./ShellIcon";

const SYNC_POLL_INTERVAL_MS = 1000;
const SYNC_POLL_TIMEOUT_MS = 120_000;
const TERMINAL_SYNC_STATUSES = new Set(["SUCCEEDED", "FAILED", "PARTIAL"]);

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function AppTopbar() {
  const { user, store, logout, markShopifySynced } = useSession();
  const { theme, toggleTheme } = useWorkspaceTheme();
  const [syncing, setSyncing] = useState(false);
  const [syncStage, setSyncStage] = useState<"queued" | "running" | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const active = store?.shopifyConnection?.status === "ACTIVE";
  const initials =
    user?.name?.trim().slice(0, 2).toUpperCase() ??
    user?.email.slice(0, 2).toUpperCase() ??
    "ST";

  async function sync() {
    if (!store || !active || syncing) return;
    setSyncing(true);
    setSyncStage("queued");
    setSyncError(null);
    try {
      const accepted = await syncShopifyStore(store.id);
      const startedAt = Date.now();
      let result = accepted;

      while (!TERMINAL_SYNC_STATUSES.has(result.status.toUpperCase())) {
        if (Date.now() - startedAt >= SYNC_POLL_TIMEOUT_MS) {
          throw new Error("Shopify sync is still running. Check Integrations for its final status.");
        }
        setSyncStage("running");
        await wait(SYNC_POLL_INTERVAL_MS);
        result = await getShopifySync(store.id, accepted.syncRunId);
      }

      const terminalStatus = result.status.toUpperCase();
      if (terminalStatus === "FAILED") {
        throw new Error(result.lastError || "Shopify sync failed. Open Integrations to review the sync error.");
      }

      markShopifySynced(store.id, result.finishedAt ?? undefined);
      if (terminalStatus === "PARTIAL") {
        setSyncError(result.lastError || "Shopify sync completed with warnings. Open Integrations to review what needs attention.");
      }
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : "Sync failed");
    } finally {
      setSyncing(false);
      setSyncStage(null);
    }
  }

  const syncLabel = syncStage === "queued" ? "Queued…" : syncStage === "running" ? "Syncing…" : "Sync";

  return (
    <header className="app-topbar stride-v2-topbar">
      <div className="stride-v2-topbar-context">
        <span>{store?.name ?? "Stride workspace"}</span>
        <small>
          {syncStage === "queued"
            ? "Shopify sync queued"
            : syncStage === "running"
              ? "Shopify sync in progress"
              : active
                ? `Shopify synced ${relativeTime(store?.shopifyConnection?.lastSyncedAt)}`
                : "Connect Shopify to establish business truth"}
        </small>
      </div>

      <div className="stride-v2-topbar-actions">
        {syncError ? (
          <Link className="stride-v2-sync-error" href="/app/integrations" title={syncError}>
            Sync needs attention
          </Link>
        ) : null}
        <button
          className="secondary-button stride-v2-sync-button"
          type="button"
          disabled={!active || syncing}
          onClick={() => void sync()}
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
        <div className="profile-menu stride-v2-profile-menu">
          <button className="profile-avatar stride-v2-profile-avatar" type="button" title={user?.email ?? "Account"}>{initials}</button>
          <div className="profile-popover stride-v2-profile-popover">
            <strong>{user?.name || "Merchant account"}</strong>
            <span>{user?.email}</span>
            <Link href="/app/integrations">Integrations</Link>
            <Link href="/app/settings">Settings</Link>
            <button type="button" onClick={() => void logout()}>Sign out</button>
          </div>
        </div>
      </div>
    </header>
  );
}
