import { storeApi } from "@/shared/lib/store-api";
import type { ForecastList } from "./forecast.api";
import type { UnifiedProductAdsDetail } from "@/modules/analytics/unified-analytics.types";
import type { ProductDelivery, RevenueBasis } from "./product-delivery.model";
import type { WithReasons } from "./unknown-reason";

/* Demo products from the server's demo data (backend AHM-267): GET /analytics/products/leaderboard. The server answers from its own simulated dataset while the store is on
   the demo data source, with the product's real catalogue identity and simulated sales, costs and stock. Margin is worked out on the server (null = Unknown). Read only. */

export type LeaderboardMetrics = {
  orderCount: number; soldUnits: number; refundedUnits: number; netUnits: number;
  productRevenue: number | null; refunds: number | null; netProductRevenue: number | null;
  cogs: number | null; costCoverage: number | null; contributionBeforeAds: number | null; marginPct: number | null; recalculating?: boolean;
  /** Only with a courier: what counted, what is on its way and what was not delivered. The money and `netUnits` are those of the counted units. */
  delivery?: ProductDelivery | null;
} & WithReasons;
/** The server's total over the whole filter, not only the rows sent. Null as soon as one line could not be read. Absent on an older server. */
export type LeaderboardTotals = { netProductRevenue: number | null; reason: string | null; unknownRevenueLines: number; recalculating: boolean; /** The figures of the chosen dates. `delivery` only with a courier. */ current?: { delivery?: ProductDelivery | null } };
export type LeaderboardItem = { rank: number; product: { id: string; title: string; handle?: string | null; status?: string | null; imageUrl?: string | null }; current: LeaderboardMetrics };
export type Leaderboard = {
  window: { from?: string; to?: string; days?: number; current?: { from: string; to: string } };
  currency: string;
  revenueBasis?: RevenueBasis;
  ranking: { sort: string; windowActiveProducts: number; unknownMarginProducts: number };
  totals?: LeaderboardTotals;
  items: LeaderboardItem[];
};

export const getDemoLeaderboard = (storeId: string, range: { from: string; to: string }) =>
  storeApi<Leaderboard>(storeId, `/analytics/products/leaderboard?limit=100&sort=REVENUE&from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`, {}, { serverDemo: true });

const demo = { serverDemo: true } as const;
/** The forecast per variant (days of cover, lead time, stock-out dates) from the server's demo inventory. */
export const getDemoForecast = (storeId: string) => storeApi<ForecastList>(storeId, "/inventory/forecast?limit=100&includeNoDemand=true", {}, demo);
/** The ads mapped to one product in the demo dataset. */
export const getDemoProductAds = (storeId: string, productId: string, range: { from: string; to: string }) =>
  storeApi<UnifiedProductAdsDetail>(storeId, `/analytics/product-ads/unified/${encodeURIComponent(productId)}?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`, {}, demo);
