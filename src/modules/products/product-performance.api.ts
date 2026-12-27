import { api } from "@/shared/lib/api";
import type { ProductDelivery, RevenueBasis } from "./product-delivery.model";
import type { WithReasons } from "./unknown-reason";

/* Product performance from the store's own cost model (backend 04.5, GET /v1/stores/:storeId/costs/returns/products): net revenue and cost of goods
   per product, units sold, refunded and restocked, and the return-loss totals. It is the same cost and refund pipeline the Money statement uses, so the
   products add up to what Money shows. A product with a line whose revenue or cost is not known has that figure as null (Unknown) and only a known part. */

export type LineStatus = "KNOWN" | "INCOMPLETE";
export type ProductPerformanceRow = {
  productId: string | null;
  title: string;
  unitsSold: number;
  unitsRefunded: number;
  unitsRestocked: number;
  netRevenue: number | null;
  netRevenueKnownSubtotal: number;
  revenueStatus: LineStatus;
  netCogs: number | null;
  netCogsKnownSubtotal: number;
  cogsStatus: LineStatus;
  mixedCurrencies: boolean;
  /** The currency of this product's amounts: null when they are in more than one. Absent on a server that does not send it. */
  currency?: string | null;
  /** Only with a courier. */
  delivery?: ProductDelivery | null;
} & WithReasons;
/** Totals over every product. Amounts are null when products are in more than one currency. Absent on an older server. */
export type PerformanceTotals = { netRevenue: number | null; netRevenueKnownSubtotal: number | null; unknownRevenueLines: number; netCogs: number | null; netCogsKnownSubtotal: number | null; unknownCostLines: number; currency: string | null; mixedCurrencies: boolean };
export type ProductPerformance = {
  range: { from: string; to: string; timezone: string };
  basis: string;
  revenueBasis?: RevenueBasis;
  orders: number;
  products: ProductPerformanceRow[];
  totals?: PerformanceTotals;
  returnLoss: { orders: number; recognisedTotal: number | null; pendingTotal: number | null; ordersIncomplete: number; ordersNotInspected: number; converted: false; currency?: string | null };
  unallocatedRefunds: number;
  truncated: boolean;
};

export function getProductPerformance(storeId: string, range: { from?: string; to?: string; days?: number } = {}) {
  const p = new URLSearchParams();
  if (range.from) p.set("from", range.from);
  if (range.to) p.set("to", range.to);
  if (!range.from && !range.to && range.days) p.set("days", String(range.days));
  const q = p.toString();
  return api<ProductPerformance>(`/v1/stores/${storeId}/costs/returns/products${q ? `?${q}` : ""}`);
}
