export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001").replace(/\/$/, "");

export type ConnectionStatus = "ACTIVE" | "REAUTH_REQUIRED" | "DISCONNECTED" | "UNINSTALLED";

export type StoreSummary = {
  id: string;
  name: string;
  myshopifyDomain: string;
  currencyCode: string;
  ianaTimezone: string;
  memberships: Array<{ role: string }>;
  shopifyConnection: { status: ConnectionStatus } | null;
  metaConnection: { status: ConnectionStatus } | null;
};

export type ShopifyStatus = {
  store: { id: string; name: string; myshopifyDomain: string; currencyCode: string; ianaTimezone: string };
  connection: null | {
    status: ConnectionStatus;
    scopes: string[];
    apiVersion: string;
    installedAt: string;
    uninstalledAt: string | null;
    lastSyncedAt: string | null;
    lastReconciledAt: string | null;
    nextReconciliationAt: string | null;
    reconciliationIntervalMinutes: number;
  };
  counts: { products: number; variants: number; inventoryLevels: number; locations: number; orders: number };
  orderHistory: null | { status: string; recordsRead: number; recordsWritten: number; finishedAt: string | null; lastError: string | null };
  reconciliation: null | { status: string; recordsRead: number; recordsWritten: number; finishedAt: string | null; lastError: string | null };
};

export type ShopifySummary = {
  window: { from: string; to: string };
  catalog: {
    products: number; activeProducts: number; draftProducts: number; archivedProducts: number;
    variants: number; trackedInventoryItems: number; untrackedInventoryItems: number; activeLocations: number;
  };
  inventory: {
    available: number; onHand: number; incoming: number; committed: number; reserved: number;
    damaged: number; safetyStock: number; qualityControl: number; lowStockLevels: number;
    outOfStockLevels: number; lowStockBelow: number;
  };
  commerce: { orders: number; units: number; totalSales: string; discounts: string; refunds: number; refundedAmount: string };
};

export type ProductListItem = {
  id: string; shopifyProductId: string; title: string; handle: string | null; productType: string | null;
  vendor: string | null; tags: string[]; status: string; totalInventory: number | null; tracksInventory: boolean;
  publishedAt: string | null; shopifyUpdatedAt: string | null; variantCount: number;
  availableInventory: number; onHandInventory: number; incomingInventory: number;
  minPrice: string | null; maxPrice: string | null;
};

export type ProductListResponse = { items: ProductListItem[]; page: number; limit: number; total: number; hasMore: boolean };

export type InventoryRow = {
  id: string; available: number; incoming: number; committed: number; onHand: number; reserved: number;
  damaged: number; safetyStock: number; qualityControl: number; sourceUpdatedAt: string | null; lastReconciledAt: string | null;
  location: { id: string; shopifyLocationId: string; name: string; isActive: boolean };
  inventoryItem: {
    id: string; shopifyInventoryItemId: string; sku: string | null; tracked: boolean;
    variant: {
      id: string; shopifyVariantId: string; title: string; displayName: string | null; sku: string | null; price: string | null;
      product: { id: string; shopifyProductId: string; title: string; status: string };
    };
  };
};

export type InventoryResponse = { items: InventoryRow[]; page: number; limit: number; total: number; hasMore: boolean };

export type ProductDetail = {
  id: string; shopifyProductId: string; title: string; handle: string | null; productType: string | null; vendor: string | null;
  tags: string[]; status: string; totalInventory: number | null; tracksInventory: boolean; publishedAt: string | null;
  shopifyCreatedAt: string | null; shopifyUpdatedAt: string | null;
  variants: Array<{
    id: string; shopifyVariantId: string; title: string; displayName: string | null; sku: string | null; barcode: string | null;
    price: string | null; compareAtPrice: string | null; position: number | null; availableForSale: boolean; inventoryQuantity: number | null;
    inventoryPolicy: string | null; shopifyUpdatedAt: string | null;
    options: Array<{ name: string; value: string; position: number | null }>;
    inventoryItem: null | {
      id: string; shopifyInventoryItemId: string; tracked: boolean; requiresShipping: boolean;
      currentLevels: Array<{
        available: number; incoming: number; committed: number; onHand: number; reserved: number; damaged: number;
        safetyStock: number; qualityControl: number; sourceUpdatedAt: string | null; lastReconciledAt: string | null;
        location: { id: string; shopifyLocationId: string; name: string; isActive: boolean };
      }>;
    };
  }>;
};

export type ProductSales = {
  product: { id: string; title: string }; window: { from: string; to: string }; currencyCode: string | null;
  summary: { orderCount: number; orderedUnits: number; currentUnits: number; refundedUnits: number; grossSales: string; refundedSales: string; netSales: string };
  variants: Array<{ variantId: string | null; variantTitle: string | null; sku: string | null; orderCount: number; orderedUnits: number; currentUnits: number; refundedUnits: number; grossSales: string; refundedSales: string; netSales: string }>;
  daily: Array<{ date: string; orderCount: number; orderedUnits: number; currentUnits: number; grossSales: string; refundedSales: string; netSales: string }>;
};

export type OrdersResponse = {
  items: Array<{
    id: string; name: string; processedAt: string | null; shopifyCreatedAt: string; cancelledAt: string | null; sourceName: string | null;
    isTest: boolean; currencyCode: string; displayFinancialStatus: string | null; displayFulfillmentStatus: string | null;
    currentSubtotalLineItemsQuantity: number | null; currentTotalAmount: string | null; refundCount: number; refundedAmount: string;
  }>;
  page: number; limit: number; total: number; hasMore: boolean;
};

export function money(amount: string | number | null | undefined, currency: string | null | undefined) {
  const value = Number(amount ?? 0);
  if (!currency) return value.toLocaleString();
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }
  catch { return `${currency} ${value.toLocaleString()}`; }
}

export function relativeTime(value: string | null | undefined) {
  if (!value) return "Never";
  const diff = Date.now() - new Date(value).getTime();
  if (diff < 60_000) return "Just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return new Date(value).toLocaleString();
}
