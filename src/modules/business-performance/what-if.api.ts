import { api } from "@/shared/lib/api";

/* What if (backend AHM-296): GET /v1/stores/:storeId/business-performance/what-if with per-order amounts (store currency) and a delivery rate in percent. null is Unknown. The scenario is
   worked out on the server from the store's real numbers; nothing is calculated here. A typed delivery rate without a courier comes back ASSUMED. */
export type WhatIfKey = "price" | "productCost" | "shippingCost" | "paymentFees" | "otherCosts" | "shippingCharged" | "deliveryRate";
export type WhatIfInput = { key: WhatIfKey; today: number | null; scenario: number | null; changed: boolean; state: "KNOWN" | "ASSUMED" | "UNKNOWN" };
export type WhatIfResult = {
  currency: string; courierConnected: boolean; inputs: WhatIfInput[];
  today: ScenarioResult; scenario: ScenarioResult; currentRoas: number | null; basis?: string; missing?: { key: string; label?: string; reason?: string }[] | string[];
};
export type ScenarioResult = { price: number | null; profitPerOrder: number | null; contributionMargin: number | null; breakEvenRoas: number | null; breakEvenCpa: number | null; neverBreaksEven: boolean; roasHeadroom: number | null; unknownInputs: string[] };
export const getWhatIf = (storeId: string, q: Partial<Record<WhatIfKey, number>> & { days?: number } = {}) => {
  const p = new URLSearchParams();
  p.set("days", String(q.days ?? 30));
  for (const [k, v] of Object.entries(q)) if (k !== "days" && v !== undefined) p.set(k, String(v));
  return api<WhatIfResult>(`/v1/stores/${storeId}/business-performance/what-if?${p.toString()}`);
};
