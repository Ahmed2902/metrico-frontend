"use client";

import { useEffect, useMemo, useState } from "react";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useSession } from "@/modules/session/SessionProvider";
import {
  getShopifyOrderBackfill,
  getShopifySync,
  startShopifyOrderBackfill,
  syncShopifyStore,
  type ShopifySyncStatusResult,
} from "@/modules/shopify/shopify.api";
import type {
  ShopifyBackfillStart,
  ShopifyBackfillStatus,
  ShopifyStatus,
} from "@/modules/shopify/shopify.types";
import { formatNumber, relativeTime } from "@/shared/lib/format";

const CATALOG_SYNC_POLL_MS = 1200;
const CATALOG_SYNC_TIMEOUT_MS = 120_000;
const CATALOG_TERMINAL_STATUSES = new Set(["SUCCEEDED", "FAILED", "PARTIAL"]);

function terminal(status: string) {
  return !["RUNNING", "PENDING"].includes(status.toUpperCase());
}

function requestMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function waitForCatalogSync(storeId: string, accepted: ShopifySyncStatusResult) {
  const startedAt = Date.now();
  let result = accepted;
  while (!CATALOG_TERMINAL_STATUSES.has(result.status.toUpperCase())) {
    if (Date.now() - startedAt >= CATALOG_SYNC_TIMEOUT_MS) {
      throw new Error("Catalog sync is still running. Its final status will remain visible on this page.");
    }
    await wait(CATALOG_SYNC_POLL_MS);
    result = await getShopifySync(storeId, accepted.syncRunId);
  }
  if (result.status.toUpperCase() === "FAILED") {
    throw new Error(result.lastError || "Catalog + inventory sync failed");
  }
  return result;
}

export function ShopifyDataPipeline({
  status,
  reloadStatus,
}: {
  status: ShopifyStatus;
  reloadStatus: () => Promise<void>;
}) {
  const { store, markShopifySynced } = useSession();
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<ShopifySyncStatusResult | null>(null);
  const [backfill, setBackfill] = useState<ShopifyBackfillStatus | null>(null);
  const [backfillId, setBackfillId] = useState<string | null>(
    status.orderHistory?.status === "RUNNING" ? status.orderHistory.id ?? null : null,
  );
  const [error, setError] = useState<string | null>(null);

  const role = store?.role;
  const canManage = role === "OWNER" || role === "ADMIN";
  const hasInitialSync = Boolean(status.connection?.lastSyncedAt);
  const historySucceeded = status.orderHistory?.status === "SUCCEEDED" || backfill?.status === "SUCCEEDED";
  const ready = hasInitialSync && historySucceeded;

  useEffect(() => {
    if (!store || !backfillId) return;
    let cancelled = false;
    let timer: number | undefined;

    const inspect = async () => {
      try {
        const result = await getShopifyOrderBackfill(store.id, backfillId);
        if (cancelled) return;
        setBackfill(result);
        if (terminal(result.status)) {
          setBackfillId(null);
          await reloadStatus();
          return;
        }
        timer = window.setTimeout(() => void inspect(), 2200);
      } catch (requestError) {
        if (!cancelled) {
          setError(requestMessage(requestError, "Unable to inspect Shopify history import"));
          timer = window.setTimeout(() => void inspect(), 5000);
        }
      }
    };

    void inspect();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [backfillId, reloadStatus, store]);

  function applyBackfillStart(result: ShopifyBackfillStart) {
    setBackfill(result);
    setBackfillId(result.syncRunId);
  }

  function applyCatalogResult(result: ShopifySyncStatusResult) {
    setSyncResult(result);
    if (store && ["SUCCEEDED", "PARTIAL"].includes(result.status.toUpperCase())) {
      markShopifySynced(store.id, result.finishedAt ?? undefined);
    }
    if (result.status.toUpperCase() === "PARTIAL") {
      setError(result.lastError || "Catalog + inventory sync completed with warnings.");
    }
  }

  async function runCatalogSync() {
    if (!store || syncing) return;
    setSyncing(true);
    setError(null);
    try {
      const accepted = await syncShopifyStore(store.id);
      setSyncResult(accepted);
      const result = await waitForCatalogSync(store.id, accepted);
      applyCatalogResult(result);
      await reloadStatus();
    } catch (requestError) {
      setError(`Catalog + inventory: ${requestMessage(requestError, "Shopify sync failed")}`);
      await reloadStatus().catch(() => undefined);
    } finally {
      setSyncing(false);
    }
  }

  async function startHistory() {
    if (!store || backfillId) return;
    setError(null);
    try {
      const result = await startShopifyOrderBackfill(store.id);
      applyBackfillStart(result);
      await reloadStatus();
    } catch (requestError) {
      setError(`Orders + refunds: ${requestMessage(requestError, "Order history import failed to start")}`);
    }
  }

  async function syncData() {
    if (!store || syncing) return;
    setSyncing(true);
    setError(null);

    // Catalog/inventory and Shopify Bulk Operations are independent provider jobs. Start both
    // during first setup, then wait for the catalog job's actual terminal state instead of
    // treating the HTTP 202 queue acknowledgement as a completed sync.
    const importHistory = !historySucceeded && !backfillId;
    const catalogPromise = syncShopifyStore(store.id).then(async (accepted) => {
      setSyncResult(accepted);
      return waitForCatalogSync(store.id, accepted);
    });
    const historyPromise = importHistory ? startShopifyOrderBackfill(store.id) : null;

    try {
      const [catalogOutcome, historyOutcome] = await Promise.all([
        catalogPromise.then(
          (value) => ({ status: "fulfilled" as const, value }),
          (reason: unknown) => ({ status: "rejected" as const, reason }),
        ),
        historyPromise
          ? historyPromise.then(
              (value) => ({ status: "fulfilled" as const, value }),
              (reason: unknown) => ({ status: "rejected" as const, reason }),
            )
          : Promise.resolve(null),
      ]);

      const failures: string[] = [];
      if (catalogOutcome.status === "fulfilled") {
        applyCatalogResult(catalogOutcome.value);
      } else {
        failures.push(`Catalog + inventory: ${requestMessage(catalogOutcome.reason, "Shopify sync failed")}`);
      }

      if (historyOutcome?.status === "fulfilled") {
        applyBackfillStart(historyOutcome.value);
      } else if (historyOutcome?.status === "rejected") {
        failures.push(`Orders + refunds: ${requestMessage(historyOutcome.reason, "History import failed to start")}`);
      }

      await reloadStatus();
      if (failures.length) setError(failures.join(" · "));
    } finally {
      setSyncing(false);
    }
  }

  const steps = useMemo(
    () => [
      {
        label: "Connection",
        state: status.connection?.status === "ACTIVE" ? "SUCCEEDED" : status.connection?.status ?? "PENDING",
        detail: status.connection ? `Installed ${relativeTime(status.connection.installedAt)}` : "Authorize Shopify",
      },
      {
        label: "Catalog + inventory",
        state: syncing && syncResult ? syncResult.status : hasInitialSync ? "SUCCEEDED" : "PENDING",
        detail: syncResult && CATALOG_TERMINAL_STATUSES.has(syncResult.status.toUpperCase())
          ? `${formatNumber(syncResult.recordsWritten)} records written`
          : syncing
            ? syncResult?.status.toUpperCase() === "PENDING" ? "Queued for sync" : "Sync in progress"
            : hasInitialSync
              ? `Synced ${relativeTime(status.connection?.lastSyncedAt)}`
              : "Products, variants, locations, inventory",
      },
      {
        label: "Orders + refunds",
        state: backfill?.status ?? status.orderHistory?.status ?? "PENDING",
        detail: backfill?.status === "RUNNING"
          ? `${backfill.objectCount ?? "…"} provider objects scanned`
          : status.orderHistory?.status === "SUCCEEDED"
            ? `${formatNumber(status.orderHistory.recordsWritten)} records imported`
            : "Historical commerce import",
      },
      {
        label: "Workspace ready",
        state: ready ? "SUCCEEDED" : "PENDING",
        detail: ready ? "Shopify operating data is available" : "Complete the data pipeline",
      },
    ],
    [backfill, hasInitialSync, ready, status, syncResult, syncing],
  );

  return (
    <section className="pipeline-card">
      <div className="pipeline-card-head">
        <div>
          <span>Shopify data</span>
          <h3>{ready ? "Your Shopify data is ready." : "Sync the data Stride needs to analyze your store."}</h3>
          <p>
            Sync data refreshes catalog and inventory. During first setup it also starts the independent order/refund
            history import, so neither provider job blocks the other.
          </p>
        </div>
        <StatusBadge status={ready ? "READY" : backfillId || syncing ? "IMPORTING" : "SETUP"} tone={ready ? "good" : backfillId || syncing ? "info" : "warn"} />
      </div>

      <div className="pipeline-steps">
        {steps.map((step, index) => (
          <div className="pipeline-step" key={step.label}>
            <div className="pipeline-step-index">0{index + 1}</div>
            <div>
              <span>{step.label}</span>
              <strong>{step.detail}</strong>
            </div>
            <StatusBadge status={step.state} />
          </div>
        ))}
      </div>

      {error ? (
        <div className="pipeline-error" role="alert">
          <strong>Some Shopify data needs attention.</strong>
          <span>{error}</span>
        </div>
      ) : null}

      <div className="pipeline-actions pipeline-actions-primary">
        {!canManage ? <span>Only store Owners/Admins can run imports.</span> : null}
        <button className="primary-button" type="button" disabled={!canManage || syncing} onClick={() => void syncData()}>
          {syncing ? syncResult?.status.toUpperCase() === "PENDING" ? "Sync queued…" : "Syncing data…" : "Sync data"}
        </button>
        {backfillId ? <span className="pipeline-action-note">Historical orders are still importing in the background.</span> : null}
      </div>

      {canManage ? (
        <details className="pipeline-advanced-actions">
          <summary>Advanced sync actions</summary>
          <div>
            <button className="secondary-button" type="button" disabled={syncing} onClick={() => void runCatalogSync()}>
              Catalog + inventory only
            </button>
            <button className="secondary-button" type="button" disabled={Boolean(backfillId)} onClick={() => void startHistory()}>
              Re-import full order history
            </button>
          </div>
          <p>Full order history is intentionally not restarted by routine syncs after the first successful import.</p>
        </details>
      ) : null}
    </section>
  );
}
