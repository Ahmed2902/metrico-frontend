import { api } from "@/shared/lib/api";

/* Stock valuation and cost coverage (backend AHM-200): GET /v1/stores/:storeId/inventory/valuation. Stock value is available units times the unit cost
   from the cost model (the same cost profit uses). A unit whose cost is not known is never valued at 0: the value is the known part, labelled PARTIAL,
   with the coverage beside it. Stock that is not counted is not valued. Slow-moving stock has more days of cover than the setting, or no sales in 28 days. */

export type ValueState = "KNOWN" | "PARTIAL" | "UNKNOWN";
export type SlowState = "SLOW" | "NOT_SLOW" | "UNCLASSIFIED";
export type GroupBy = "variant" | "product" | "collection";
export type ValuationSort = "value_desc" | "units_desc" | "title";
export type Value = { amount: number | null; state: ValueState };
export type Coverage = { unitCoverage: number | null; unitsKnownCost: number; unitsUnknownCost: number; variantsStockUnknown: number };
export type SlowTotals = { variants: number; units: number; value: number; unclassifiedUnits: number; unclassifiedValue: number };

export type VariantRow = {
  variantId: string;
  product: { id: string; title: string; status: string; /** The product's main Shopify picture, or null when it has none. */ imageUrl?: string | null };
  variant: { title: string | null; displayName: string | null; sku: string | null };
  stock: { state: "KNOWN"; available: number; units: number; oversold: boolean } | { state: "UNKNOWN"; available: null; units: null; oversold: false; reason: string | null };
  unitCost: { state: string; amount: number | null; baseCost: number | null; customCost: number | null; customItems: { name: string; amount: number }[]; source: "SHOPIFY" | "MANUAL" | "STOCK_ORDER" | null; currency: string | null; reason: string | null };
  value: { amount: number | null; state: "KNOWN" | "UNKNOWN"; reason: string | null };
  cover: { daysOfCover: number | null; unitsPerDay: number | null; forecastState: string };
  slowMoving: { state: SlowState; reason: string | null; thresholdDays: number } | null;
};
export type GroupRow = { productId?: string; collectionId?: string; title: string; status?: string; variants: number; units: number; value: Value; coverage: Coverage; slowMoving: SlowTotals & { days: number } };

export type Valuation<R = VariantRow | GroupRow> = {
  contractVersion: string;
  asOf: { date: string; timezone: string; currency: string };
  slowMovingDays: number;
  totals: { variants: number; units: number; value: Value; coverage: Coverage; oversoldVariants: number };
  slowMoving: SlowTotals & { days: number; shareOfValue: number | null };
  groupBy: GroupBy;
  items: R[];
  pagination: { page: number; limit: number; total: number };
  truncated?: { shown: number; total: number; hint: string };
  notes: string[];
};

export type ValuationQuery = { /** Only this product's variants (the totals stay store-wide). */ productId?: string; groupBy?: GroupBy; page?: number; limit?: number; search?: string; sort?: ValuationSort; slowMovingDays?: number; onlySlowMoving?: boolean };
function qs(q: Record<string, string | number | boolean | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}
export const getValuation = (storeId: string, q: ValuationQuery = {}) =>
  api<Valuation>(`/v1/stores/${storeId}/inventory/valuation${qs({ groupBy: q.groupBy && q.groupBy !== "variant" ? q.groupBy : undefined, page: q.page, limit: q.limit, search: q.search?.trim() || undefined, productId: q.productId, sort: q.sort, slowMovingDays: q.slowMovingDays, onlySlowMoving: q.onlySlowMoving ? true : undefined })}`);
