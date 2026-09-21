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

export function getShopifyProductSales(storeId: string, productId: string, days = 30) {
  const params = new URLSearchParams({ days: String(days) });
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
