"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import {
  getShopifyOrderBackfill,
  startShopifyOrderBackfill,
  syncShopifyStore,
} from "@/modules/shopify/shopify.api";
import type {
  ShopifyBackfillStatus,
  ShopifyStatus,
  ShopifySyncResult,
} from "@/modules/shopify/shopify.types";
import { formatNumber, relativeTime } from "@/shared/lib/format";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";

function terminal(status: string) {
  return !["RUNNING", "PENDING"].includes(status.toUpperCase());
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
  const [backfill, setBackfill] = useState<ShopifyBackfillStatus | null>(null);
  const [backfillId, setBackfillId] = useState<string | null>(
    status.orderHistory?.status === "RUNNING" ? status.orderHistory.id ?? null : null,
  );
  const [error, setError] = useState<string | null>(null);

  const role = store?.memberships[0]?.role?.toUpperCase();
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
          setError(requestError instanceof Error ? requestError.message : "Unable to inspect Shopify history import");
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

  async function runCatalogSync() {
    if (!store) return null;
    setSyncing(true);
    setError(null);
    try {
      const result = await syncShopifyStore(store.id);
      setSyncResult(result);
      await reloadStatus();
      return result;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Shopify sync failed");
      return null;
    } finally {
      setSyncing(false);
    }
  }

  async function startHistory() {
    if (!store) return;
    setError(null);
    try {
      const result = await startShopifyOrderBackfill(store.id);
      setBackfill(result);
      setBackfillId(result.syncRunId);
      await reloadStatus();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Order history import failed to start");
    }
  }

  async function finishSetup() {
    if (!hasInitialSync) {
      const result = await runCatalogSync();
      if (!result) return;
    }
    if (!historySucceeded && !backfillId) await startHistory();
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
        state: syncing ? "RUNNING" : hasInitialSync ? "SUCCEEDED" : "PENDING",
        detail: syncResult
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
    [backfill, hasInitialSync, historySucceeded, ready, status, syncResult, syncing],
  );

  return (
    <section className="pipeline-card">
      <div className="pipeline-card-head">
        <div>
          <span>Initial data pipeline</span>
          <h3>{ready ? "Shopify data is ready." : "Finish importing your Shopify operating history."}</h3>
          <p>Catalog and inventory sync synchronously. Order/refund history uses Shopify Bulk Operations and continues in the background on Shopify.</p>
        </div>
        <StatusBadge status={ready ? "READY" : backfillId ? "IMPORTING" : "SETUP"} tone={ready ? "good" : backfillId ? "info" : "warn"} />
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

      {error ? <div className="pipeline-error" role="alert"><strong>Shopify needs attention.</strong><span>{error}</span></div> : null}

      <div className="pipeline-actions">
        {!canManage ? <span>Only store Owners/Admins can run imports.</span> : null}
        <button className="primary-button" type="button" disabled={!canManage || syncing || Boolean(backfillId) || ready} onClick={() => void finishSetup()}>
          {syncing ? "Syncing catalog…" : backfillId ? "Importing order history…" : ready ? "Setup complete" : "Finish Shopify setup"}
        </button>
        <button className="secondary-button" type="button" disabled={!canManage || syncing} onClick={() => void runCatalogSync()}>
          Re-sync catalog & inventory
        </button>
        <button className="secondary-button" type="button" disabled={!canManage || Boolean(backfillId)} onClick={() => void startHistory()}>
          Re-run order history
        </button>
      </div>
    </section>
  );
}
