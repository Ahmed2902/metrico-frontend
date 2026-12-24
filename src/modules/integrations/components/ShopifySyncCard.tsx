"use client";
import { useState } from "react";
import { syncAllShopifyData } from "@/modules/shopify/shopify.api";
import type { ShopifyStatus } from "@/modules/shopify/shopify.types";
import { useSession } from "@/modules/session/SessionProvider";
import { formatNumber } from "@/shared/lib/format";
export function ShopifySyncCard({
  status,
  reloadStatus,
}: {
  status: ShopifyStatus;
  reloadStatus(): Promise<void>;
}) {
  const { store, markShopifySynced } = useSession();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  async function sync() {
    if (!store || !canManage || busy) return;
    setBusy(true);
    setError("");
    setMessage("Syncing products, inventory, orders and refunds…");
    try {
      await syncAllShopifyData(store.id);
      markShopifySynced(store.id);
      await reloadStatus();
      setMessage("Products, inventory, orders and refunds synced.");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Shopify sync could not finish.",
      );
      setMessage("");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="shopify-sync-card">
      <div className="sync-facts">
        <span>
          <strong>{formatNumber(status.counts?.products)}</strong> products
        </span>
        <span>
          <strong>{formatNumber(status.counts?.variants)}</strong> variants
        </span>
        <span>
          <strong>{formatNumber(status.counts?.orders)}</strong> orders
        </span>
      </div>
      <button
        className="primary-button"
        disabled={!canManage || busy}
        onClick={() => void sync()}
      >
        {busy ? "Syncing…" : "Sync all Shopify data"}
      </button>
      <p>Products, inventory, orders and refunds. Past orders are read again too, with how each one was paid.</p>
      {message ? <p role="status">{message}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
    </div>
  );
}
