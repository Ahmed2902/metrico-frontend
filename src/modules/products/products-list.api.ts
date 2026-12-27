import { api } from "@/shared/lib/api";
import type { RevenueBasis } from "./product-delivery.model";
import type { LeaderboardMetrics, LeaderboardTotals } from "./demo-products.api";

/* The Products list on real data (backend AHM-310 and AHM-309): GET /analytics/products/leaderboard with a filter, and GET /customers/discounts. A figure the server cannot
   work out is null with a reason: Unknown, never 0. Ordering by profit or margin is for roles that may see money. */

export type ProductFilterKey = "ALL" | "SELLING" | "STALLED" | "LOW_STOCK" | "HIGH_RETURN_RATE";
export type ProductSortKey = "REVENUE" | "CONTRIBUTION" | "MARGIN_HIGH" | "MARGIN_LOW";
export type ProductTagKey = "SELLING" | "STALLED" | "LOW_STOCK" | "OUT_OF_STOCK" | "HIGH_RETURN_RATE" | "NO_SALES";
export type ProductAdvice = "RESTOCK" | "RESTOCK_SOON" | "CHECK_RETURNS" | "REVIEW_STALLED";
export type ProductListItem = {
  rank: number; product: { id: string; title: string; handle?: string | null; status?: string | null; imageUrl?: string | null }; current: LeaderboardMetrics;
  tags: ProductTagKey[];
  /** What to do next, worked out by the server; null when there is nothing to do. */
  advice?: ProductAdvice | null;
  returnRate: { value: number | null; basis: string; unitsSold: number; unitsRefunded: number };
  breakEvenRoas: { value: number | null; reason: string | null };
  stock: { state: "KNOWN" | "UNKNOWN"; reason: string | null; available: number | null; daysOfCover: number | null; atRisk: boolean };
};
export type ProductList = {
  currency: string;
  /** "DELIVERED" with a courier; absent without one. */
  revenueBasis?: RevenueBasis;
  ranking: { sort: string; filter: ProductFilterKey; chips: Record<ProductFilterKey, number>; storeReturnRate: number | null; windowActiveProducts: number };
  totals?: LeaderboardTotals;
  items: ProductListItem[];
};
export const getProductList = (storeId: string, q: { from?: string; to?: string; sort?: ProductSortKey; filter?: ProductFilterKey; limit?: number }) => {
  const p = new URLSearchParams();
  if (q.from && q.to) { p.set("from", q.from); p.set("to", q.to); }
  p.set("limit", String(q.limit ?? 100));
  // Also list catalog products that sold nothing in the dates (zero sales, real stock, tag NO_SALES).
  p.set("includeCatalog", "true");
  if (q.sort) p.set("sort", q.sort);
  if (q.filter && q.filter !== "ALL") p.set("filter", q.filter);
  return api<ProductList>(`/v1/stores/${storeId}/analytics/products/leaderboard?${p.toString()}`);
};

type Group = { pct: number | null; known: number; total: number };
type Buyers = { firstTimeBuyers: number; cameBack: number | null; cameBackRate: number | null; enoughToJudge: boolean };
export type DiscountSummary = {
  range: { from: string; to: string };
  orders: { total: number; discounted: number; fullPrice: number; discountedShare: number | null };
  discountGiven: { amount: number | null; knownAmount: number; known: number; total: number };
  margin: { discounted: Group; fullPrice: Group };
  firstTimeBuyers: { withDiscount: Buyers; fullPrice: Buyers };
  topCodes: { code: string; orders: number; discountGiven: { amount: number | null; knownAmount: number }; margin: Group; firstTimeBuyers: number; cameBackRate: number | null; enoughToJudge: boolean }[];
  note: string;
};
export const getDiscounts = (storeId: string, q: { from?: string; to?: string } = {}) => {
  const p = new URLSearchParams();
  if (q.from && q.to) { p.set("from", q.from); p.set("to", q.to); }
  const s = p.toString();
  return api<DiscountSummary>(`/v1/stores/${storeId}/customers/discounts${s ? `?${s}` : ""}`);
};
