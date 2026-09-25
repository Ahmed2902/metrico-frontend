import { api } from "@/shared/lib/api";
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

export function getShopifyProductSales(
  storeId: string,
  productId: string,
  range: number | ShopifyProductSalesRange = 30,
) {
  const params = new URLSearchParams();
  if (typeof range === "number") {
    params.set("days", String(range));
  } else if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
  } else {
    params.set("days", String(range.days ?? 30));
  }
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
