import { api } from "@/shared/lib/api";

/* What happened after each price change: GET /v1/stores/:storeId/business-performance/price-changes. The server compares the same number of days before and after and works out every figure.
   Null is Unknown, with the reason in `message`. The rates count only days the product could be bought. Read only. It says what happened after the change, never because of it: `alsoChanged` lists what else moved. */
export type PriceSide = { from: string; to: string; units: number; inStockDays: number; unitsPerDay: number | null; netRevenue: number | null; profitPerUnit: number | null; profitPerDay: number | null };
export type PriceVerdict = "BETTER" | "WORSE" | "NO_CLEAR_CHANGE" | "TOO_EARLY" | "NOT_ENOUGH_SALES" | "COST_UNKNOWN";
export type PriceChange = {
  id: string; variantId: string; productId: string; productTitle: string; variantTitle: string | null;
  changedOn: string; oldPrice: number; newPrice: number; changePercent: number;
  /** ORDERS: read from what past orders were charged. */
  source: "SHOPIFY" | "ORDERS";
  /** Complete days on each side: 7, 14, 21 or 28, or fewer than 7 while it is too early. Under 7 it is TOO_EARLY and every value in `change` is null; 0 on the day of the change, when the sides hold nothing. */
  windowDays: number; before: PriceSide | null; after: PriceSide | null;
  /** profitTotal: the profit a day difference over the days it was on sale after the change (`after.inStockDays`). It is not after minus before. */
  change: { unitsPerDayPercent: number | null; profitPerDay: number | null; profitTotal: number | null };
  verdict: PriceVerdict;
  alsoChanged: { key: "AD_SPEND" | "OUT_OF_STOCK" | "DISCOUNTS" | "ANOTHER_PRICE_CHANGE" | "STORE_DEMAND"; text: string }[];
  message: string;
};
export type PriceChanges = { currency: string; recordingSince: string | null; /** Without a courier, sales are taken as delivered, and the note says so. */ courier: { connected: boolean; note?: string }; items: PriceChange[]; pagination: { page: number; limit: number; total: number } };

export const getPriceChanges = (storeId: string, q: { days: number; page: number; limit: number; productId?: string }, demo = false) =>
  api<PriceChanges>(`/v1/stores/${storeId}/business-performance/price-changes?days=${q.days}${q.productId ? `&productId=${encodeURIComponent(q.productId)}` : ""}&page=${q.page}&limit=${q.limit}`, {}, demo ? { serverDemo: true } : {});
