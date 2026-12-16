import { api } from "@/shared/lib/api";

/* How it adds up (backend AHM-289): GET /v1/stores/:storeId/business-performance/explain/:metric?days=. The formula in words, each input with its sign and where to fix it, and what is
   missing. null is Unknown, never 0. */
export type ExplainMetricKey = "sales" | "netProfit" | "contributionAfterAds" | "adSpend" | "roas" | "breakEvenRoas" | "deliveryRate" | "codCollected";
export type ExplainInput = { key: string; label: string; sign: 1 | -1 | 0; amount: number | null; knownAmount: number; state: string; sources: string[]; screen: "HOME" | "MONEY" | "ADS" | "DELIVERY" | "COSTS"; coverage: { known: number; total: number } | null };
export type Explain = {
  metric: ExplainMetricKey; label: string; formula: string; unit: "AMOUNT" | "RATIO" | "PERCENT"; currency: string; range?: { from: string; to: string };
  value: number | null; state: string; inputs: ExplainInput[]; missing: { key: string; label: string; reason: string }[]; unavailable?: string | null;
  addsUp?: { computed: number | null; headline: number | null; matches: boolean } | null; courierConnected: boolean;
};
export const getExplain = (storeId: string, metric: ExplainMetricKey, q: { from?: string; to?: string } = {}) => {
  const p = new URLSearchParams();
  if (q.from && q.to) { p.set("from", q.from); p.set("to", q.to); } else p.set("days", "30");
  return api<Explain>(`/v1/stores/${storeId}/business-performance/explain/${metric}?${p.toString()}`);
};
