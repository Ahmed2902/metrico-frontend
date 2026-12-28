import type { Metric } from "@/shared/design-system/kit";
import type { CostBoard } from "@/modules/demo-data/types";

/* The Money cost cards on real data: the server's own Money `metrics` (backend AHM-322). totalCosts is the sum of the parts below (courier fees on returned parcels, returnLoss,
   stay apart); when any part is Unknown the server sends totalCosts and costPerOrder as Unknown, never a smaller sum. Nothing is added or divided here. A key the server does
   not send (an older server) is left out; without totalCosts there is no board. */
const PARTS: [string, string][] = [["cogs", "Product cost"], ["adSpend", "Ads"], ["adVat", "VAT on ad bills"], ["shippingCost", "Shipping"], ["paymentFees", "Payment fees"], ["otherCosts", "Other costs"], ["fixedCosts", "Fixed costs"], ["oneOffExpenses", "One-off expenses"]];
const PER_ORDER: [string, string, string][] = [["cogs", "cogsPerOrder", "Product cost"], ["ads", "adSpendPerOrder", "Ads"], ["adVat", "adVatPerOrder", "VAT on ad bills"], ["shipping", "shippingPerOrder", "Shipping"], ["paymentFees", "paymentFeesPerOrder", "Payment fees"], ["other", "otherCostsPerOrder", "Other"], ["fixed", "fixedCostsPerOrder", "Fixed costs"], ["oneOff", "oneOffExpensesPerOrder", "One-off expenses"]];
const missing = (): Metric => ({ value: null, knownValue: null, state: "UNKNOWN", previous: null, change: null, goodWhen: "down", series: null, share: null, sources: [], coverage: null });

export function costBoardFromMetrics(m: Record<string, Metric> | undefined): CostBoard | undefined {
  if (!m?.totalCosts) return undefined;
  return {
    total: m.totalCosts,
    shareOfSales: m.totalCostsShareOfSales ?? missing(),
    parts: PARTS.filter(([key]) => m[key] && !(key === "adVat" && m[key]!.value === 0)).map(([key, label]) => ({ key, label, metric: m[key]!, share: m[key]!.share })),
    returnFees: m.returnLoss ?? null,
    perOrder: {
      total: m.costPerOrder ?? missing(),
      parts: PER_ORDER.filter(([, key]) => m[key]).map(([key, apiKey, label]) => ({ key, label, metric: m[apiKey]! })),
    },
  };
}
