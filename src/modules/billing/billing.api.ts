import { storeApi } from "@/shared/lib/store-api";

export type BillingPlanCode = "ESSENTIALS" | "PRO";

export type BillingState = {
  status: "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED";
  provider: "INTERNAL" | "SHOPIFY";
  selectedPlan: BillingPlanCode;
  effectivePlan: BillingPlanCode;
  trial: {
    active: boolean;
    startedAt: string;
    endsAt: string;
    days: number;
  };
  accessActive: boolean;
  currentPeriodEndsAt: string | null;
  plans: Array<{
    code: BillingPlanCode;
    name: string;
    monthlyUsd: number;
    maxAdChannels: number | null;
    recommendationLimit: number;
    historyDays: number;
    deepJourneys: boolean;
    advancedAttribution: boolean;
  }>;
  entitlements: {
    maxAdChannels: number | null;
    recommendationLimit: number;
    historyDays: number;
    deepJourneys: boolean;
    advancedAttribution: boolean;
  };
};

export function getBillingState(storeId: string) {
  return storeApi<BillingState>(storeId, "/billing");
}

export function selectBillingPlan(storeId: string, plan: BillingPlanCode) {
  return storeApi<BillingState>(storeId, "/billing/plan", {
    method: "PATCH",
    body: JSON.stringify({ plan }),
  });
}
