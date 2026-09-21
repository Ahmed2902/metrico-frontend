"use client";

import { useEffect, useMemo, useState } from "react";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useSession } from "@/modules/session/SessionProvider";
import {
  getShopifyOrderBackfill,
  getShopifySync,
  startShopifyOrderBackfill,
  syncShopifyStore,
} from "@/modules/shopify/shopify.api";
import type {
  ShopifyBackfillStart,
  ShopifyBackfillStatus,
  ShopifyStatus,
  ShopifySyncResult,
} from "@/modules/shopify/shopify.types";
import { formatNumber, relativeTime } from "@/shared/lib/format";

function terminal(status: string) {
  return !["RUNNING", "PENDING", "QUEUED"].includes(status.toUpperCase());
}

function requestMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function ShopifyDataPipeline({
  status,
  reloadStatus,
}: {
  status: ShopifyStatus;
  reloadStatus: () => Promise<void>;
}) {
  const { store } = useSession();
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<ShopifySyncResult | null>(null);
  const [catalogSyncId, setCatalogSyncId] = useState<string | null>(null);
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
  const catalogBusy = syncing || Boolean(catalogSyncId);

  useEffect(() => {
    if (!store || !catalogSyncId) return;
    let cancelled = false;
    let timer: number | undefined;

    const inspect = async () => {
      try {
        const result = await getShopifySync(store.id, catalogSyncId);
        if (cancelled) return;
        setSyncResult(result);
        if (terminal(result.status)) {
          setCatalogSyncId(null);
          if (result.status.toUpperCase() !== "SUCCEEDED") {
            setError(`Catalog + inventory finished with status ${result.status}.`);
          }
          await reloadStatus();
          return;
        }
        timer = window.setTimeout(() => void inspect(), 1800);
      } catch (requestError) {
        if (!cancelled) {
          setError(`Catalog + inventory: ${requestMessage(requestError, "Unable to inspect Shopify sync")}`);
          timer = window.setTimeout(() => void inspect(), 5000);
        }
      }
    };

    void inspect();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [catalogSyncId, reloadStatus, store]);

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

  function applyCatalogStart(result: ShopifySyncResult) {
    setSyncResult(result);
    setCatalogSyncId(result.syncRunId);
  }

  function applyBackfillStart(result: ShopifyBackfillStart) {
    setBackfill(result);
    setBackfillId(result.syncRunId);
  }

  async function runCatalogSync() {
    if (!store || catalogBusy) return;
    setSyncing(true);
    setError(null);
    try {
      const result = await syncShopifyStore(store.id);
      applyCatalogStart(result);
    } catch (requestError) {
      setError(`Catalog + inventory: ${requestMessage(requestError, "Shopify sync failed")}`);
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
    if (!store || catalogBusy) return;
    setSyncing(true);
    setError(null);

    const importHistory = !historySucceeded && !backfillId;
    const catalogPromise = syncShopifyStore(store.id);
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
        applyCatalogStart(catalogOutcome.value);
      } else {
        failures.push(`Catalog + inventory: ${requestMessage(catalogOutcome.reason, "Shopify sync failed")}`);
      }

      if (historyOutcome?.status === "fulfilled") {
        applyBackfillStart(historyOutcome.value);
      } else if (historyOutcome?.status === "rejected") {
        failures.push(`Orders + refunds: ${requestMessage(historyOutcome.reason, "History import failed to start")}`);
      }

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
        state: catalogSyncId ? syncResult?.status ?? "PENDING" : hasInitialSync ? "SUCCEEDED" : "PENDING",
        detail: catalogSyncId
          ? syncResult?.status?.toUpperCase() === "RUNNING" ? "Syncing products, variants and inventory…" : "Queued for sync…"
          : syncResult?.status?.toUpperCase() === "SUCCEEDED"
            ? `${formatNumber(syncResult.recordsWritten)} records written`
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
    [backfill, catalogSyncId, hasInitialSync, ready, status, syncResult],
  );

  return (
    <section className="pipeline-card">
      <div className="pipeline-card-head">
        <div>
          <span>Shopify data</span>
          <h3>{ready ? "Your Shopify data is ready." : "Sync the data Stride needs to analyze your store."}</h3>
          <p>
            Catalog and inventory sync asynchronously. During first setup, order/refund history can import in parallel so neither job blocks the other.
          </p>
        </div>
        <StatusBadge status={ready ? "READY" : catalogSyncId || backfillId ? "IMPORTING" : "SETUP"} tone={ready ? "good" : catalogSyncId || backfillId ? "info" : "warn"} />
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
          <strong>Some Shopify data could not be synced.</strong>
          <span>{error}</span>
        </div>
      ) : null}

      <div className="pipeline-actions pipeline-actions-primary">
        {!canManage ? <span>Only store Owners/Admins can run imports.</span> : null}
        <button className="primary-button" type="button" disabled={!canManage || catalogBusy} onClick={() => void syncData()}>
          {catalogBusy ? (catalogSyncId ? "Sync in progress…" : "Starting sync…") : "Sync data"}
        </button>
        {catalogSyncId ? <span className="pipeline-action-note">Catalog and inventory are syncing in the background.</span> : null}
        {backfillId ? <span className="pipeline-action-note">Historical orders are still importing in the background.</span> : null}
      </div>

      {canManage ? (
        <details className="pipeline-advanced-actions">
          <summary>Advanced sync actions</summary>
          <div>
            <button className="secondary-button" type="button" disabled={catalogBusy} onClick={() => void runCatalogSync()}>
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
