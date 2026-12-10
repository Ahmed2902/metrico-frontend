import { storeApi } from "@/shared/lib/store-api";
import type { InventoryAnalyticsList } from "@/modules/analytics/analytics.types";
import type { UnifiedProductAdsDetail } from "@/modules/analytics/unified-analytics.types";

/* Demo products from the server's demo data (backend AHM-267): GET /analytics/products/leaderboard. The server answers from its own simulated dataset while the store is on
   the demo data source, with the product's real catalogue identity and simulated sales, costs and stock. Margin is worked out on the server (null = Unknown). Read only. */

export type LeaderboardMetrics = {
  orderCount: number; soldUnits: number; refundedUnits: number; netUnits: number;
  productRevenue: number | null; refunds: number | null; netProductRevenue: number | null;
  cogs: number | null; costCoverage: number | null; contributionBeforeAds: number | null; marginPct: number | null;
};
export type LeaderboardItem = { rank: number; product: { id: string; title: string; handle?: string | null; status?: string | null; imageUrl?: string | null }; current: LeaderboardMetrics };
export type Leaderboard = {
  window: { from?: string; to?: string; days?: number; current?: { from: string; to: string } };
  currency: string;
  ranking: { sort: string; windowActiveProducts: number; unknownMarginProducts: number };
  items: LeaderboardItem[];
};

export const getDemoLeaderboard = (storeId: string, range: { from: string; to: string }) =>
  storeApi<Leaderboard>(storeId, `/analytics/products/leaderboard?limit=100&sort=REVENUE&from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`, {}, { serverDemo: true });

const demo = { serverDemo: true } as const;
/** Stock per variant (days of cover and units per day) from the server's demo inventory. */
export const getDemoInventory = (storeId: string, range: { from: string; to: string }) =>
  storeApi<InventoryAnalyticsList>(storeId, `/analytics/inventory?limit=100&from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`, {}, demo);
/** The store's planning defaults (lead time) in the demo dataset. */
export const getDemoPlanningDefaults = (storeId: string) =>
  storeApi<{ inventoryRestockLeadTimeDays: number | null; inventoryLowStockThreshold?: number | null }>(storeId, "/intelligence/settings/inventory-planning", {}, demo);
/** The ads mapped to one product in the demo dataset. */
export const getDemoProductAds = (storeId: string, productId: string, range: { from: string; to: string }) =>
  storeApi<UnifiedProductAdsDetail>(storeId, `/analytics/product-ads/unified/${encodeURIComponent(productId)}?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`, {}, demo);
