import { plainMessage } from "@/shared/lib/plain-message";
import { api, clearApiClientReadState } from "@/shared/lib/api";
import type {
  ProductSales,
  ShopifyBackfillStart,
  ShopifyBackfillStatus,
  ShopifyInstallResponse,
} from "./shopify.types";

export type ShopifyDisconnectResult = {
  status: "DISCONNECTED" | "UNINSTALLED";
  shop: string;
  providerUninstalled: boolean;
};

export type ShopifySyncStatusResult = {
  syncRunId: string;
  status: string;
  resourceType: string;
  deduplicated?: boolean;
  recordsRead?: number;
  recordsWritten?: number;
  startedAt?: string | null;
  finishedAt?: string | null;
  lastError?: string | null;
  breakdown?: Record<string, number | boolean>;
};

export type ShopifyProductSalesRange = {
  days?: number;
  from?: string;
  to?: string;
};

const SHOPIFY_SYNC_TERMINAL_STATUSES = new Set(["SUCCEEDED", "FAILED", "PARTIAL"]);
const DEFAULT_SYNC_POLL_INTERVAL_MS = 1_000;
const DEFAULT_SYNC_TIMEOUT_MS = 120_000;

export function shopifyStoreApi<T>(storeId: string, path: string, init: RequestInit = {}) {
  return api<T>(`/v1/stores/${storeId}/integrations/shopify${path}`, init);
}

export function beginShopifyInstall(shop: string) {
  return api<ShopifyInstallResponse>("/v1/integrations/shopify/install", {
    method: "POST",
    body: JSON.stringify({ shop }),
  });
}

export function disconnectShopifyStore(storeId: string) {
  return shopifyStoreApi<ShopifyDisconnectResult>(storeId, "/disconnect", { method: "POST" });
}

export function syncShopifyStore(storeId: string) {
  return shopifyStoreApi<ShopifySyncStatusResult>(storeId, "/sync", { method: "POST" });
}

export function getShopifySync(storeId: string, syncRunId: string) {
  return shopifyStoreApi<ShopifySyncStatusResult>(storeId, `/sync/${syncRunId}`);
}

export function isTerminalShopifySyncStatus(status: string) {
  return SHOPIFY_SYNC_TERMINAL_STATUSES.has(status.toUpperCase());
}

export async function waitForShopifySync(
  storeId: string,
  accepted: ShopifySyncStatusResult,
  options: {
    pollIntervalMs?: number;
    timeoutMs?: number;
    onStatus?: (result: ShopifySyncStatusResult) => void;
  } = {},
) {
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_SYNC_POLL_INTERVAL_MS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_SYNC_TIMEOUT_MS;
  const startedAt = Date.now();
  let result = accepted;
  options.onStatus?.(result);

  while (!isTerminalShopifySyncStatus(result.status)) {
    if (Date.now() - startedAt >= timeoutMs) {
      throw new Error("Shopify sync is still running. Check Integrations for its final status.");
    }
    await new Promise<void>((resolve) => globalThis.setTimeout(resolve, pollIntervalMs));
    result = await getShopifySync(storeId, accepted.syncRunId);
    options.onStatus?.(result);
  }

  if (result.status.toUpperCase() === "FAILED") {
    throw new Error(result.lastError || "Shopify sync failed. Open Integrations to review the sync error.");
  }

  return result;
}

/** The Shopify read API validates ISO instants, not calendar-date strings or days. */
export function shopifyProductSalesParams(range: number | ShopifyProductSalesRange = 30) {
  const params = new URLSearchParams();
  if (typeof range !== "number" && range.from && range.to) {
    const from = /^\d{4}-\d{2}-\d{2}$/.test(range.from)
      ? `${range.from}T00:00:00.000Z` : range.from;
    const to = /^\d{4}-\d{2}-\d{2}$/.test(range.to)
      ? `${range.to}T23:59:59.999Z` : range.to;
    params.set("from", from);
    params.set("to", to);
  } else {
    const days = Math.max(1, Math.min(365, Math.trunc(typeof range === "number" ? range : range.days ?? 30)));
    const to = new Date();
    const from = new Date(to.getTime() - days * 86_400_000);
    params.set("from", from.toISOString());
    params.set("to", to.toISOString());
  }
  return params;
}

export function getShopifyProductSales(
  storeId: string,
  productId: string,
  range: number | ShopifyProductSalesRange = 30,
) {
  const params = shopifyProductSalesParams(range);
  return shopifyStoreApi<ProductSales>(storeId, `/products/${encodeURIComponent(productId)}/sales?${params.toString()}`);
}

export function startShopifyOrderBackfill(storeId: string) {
  return shopifyStoreApi<ShopifyBackfillStart>(storeId, "/orders/backfill", {
    method: "POST",
  });
}

export function getShopifyOrderBackfill(storeId: string, syncRunId: string) {
  return shopifyStoreApi<ShopifyBackfillStatus>(storeId, `/orders/backfill/${syncRunId}`);
}

export function normalizeShopDomain(input: string) {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return "";
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    try {
      return new URL(trimmed).hostname;
    } catch {
      return trimmed;
    }
  }
  return trimmed.includes(".") ? trimmed : `${trimmed}.myshopify.com`;
}

/** Sync the complete Shopify dataset and wait until both imports have finished. */
export async function syncAllShopifyData(
  storeId: string,
  onStatus?: (result: { status: string }) => void,
  options: { pollIntervalMs?: number; timeoutMs?: number } = {},
) {
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_SYNC_POLL_INTERVAL_MS;
  const timeoutMs = options.timeoutMs ?? 300_000;
  const startedAt = Date.now();
  const jobs = await Promise.allSettled([
    syncShopifyStore(storeId).then((accepted) =>
      waitForShopifySync(storeId, accepted, { onStatus, pollIntervalMs, timeoutMs })),
    (async () => {
      let result: ShopifyBackfillStatus = await startShopifyOrderBackfill(storeId);
      onStatus?.(result);
      while (!isTerminalShopifySyncStatus(result.status)) {
        if (Date.now() - startedAt >= timeoutMs) {
          throw new Error("Order import is still running. Open Connections to check its status.");
        }
        await new Promise<void>((resolve) => globalThis.setTimeout(resolve, pollIntervalMs));
        result = await getShopifyOrderBackfill(storeId, result.syncRunId);
        onStatus?.(result);
      }
      return result;
    })(),
  ]);
  // Queue acknowledgements invalidate reads before data arrives; invalidate again after ingestion.
  clearApiClientReadState();
  const labels = ["Products and inventory", "Orders and refunds"];
  const errors = jobs.flatMap((job, index) => {
    if (job.status === "rejected") {
      return [`${labels[index]}: ${job.reason instanceof Error ? job.reason.message : "Sync failed"}`];
    }
    return job.value.status.toUpperCase() === "SUCCEEDED"
      ? [] : [`${labels[index]}: ${plainMessage(job.value.lastError, "Sync completed with warnings")}`];
  });
  if (errors.length) throw new Error(errors.join(" · "));
}
