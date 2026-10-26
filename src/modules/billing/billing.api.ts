import { storeApi } from "@/shared/lib/store-api";

export type BillingPlanCode = "ESSENTIALS" | "PRO";
export type BillingAdProvider = "META" | "TIKTOK" | "GOOGLE_ADS";

export type BillingState = {
  status: "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED";
  provider: "INTERNAL" | "SHOPIFY";
  selectedPlan: BillingPlanCode;
  effectivePlan: BillingPlanCode;
  essentialsAdProvider: BillingAdProvider | null;
  trial: {
    active: boolean;
    startedAt: string;
    endsAt: string;
    days: number;
    grantsProEntitlements: boolean;
  };
  accessActive: boolean;
  currentPeriodEndsAt: string | null;
  cancelAtEndOfCycle: boolean;
  shopifyPlanHandle: string | null;
  verification: {
    source: "INTERNAL" | "SHOPIFY_PARTNER_API";
    lastVerifiedAt: string | null;
    stale: boolean;
  };
  plans: Array<{
    code: BillingPlanCode;
    name: string;
    monthlyUsd: number;
    maxAdChannels: number | null;
    recommendationLimit: number;
    productAds: boolean;
    readOnlyMcp: boolean;
    sessionExplorer: boolean;
    visitorJourneys: boolean;
    advancedAttribution: boolean;
    crossChannelIntelligence: boolean;
    serverSideConversions: "NONE" | "SELECTED_PROVIDER" | "ALL_CONFIGURED_PROVIDERS";
  }>;
  entitlements: {
    maxAdChannels: number | null;
    recommendationLimit: number;
    productAds: boolean;
    readOnlyMcp: boolean;
    sessionExplorer: boolean;
    visitorJourneys: boolean;
    advancedAttribution: boolean;
    crossChannelIntelligence: boolean;
    serverSideConversions: "NONE" | "SELECTED_PROVIDER" | "ALL_CONFIGURED_PROVIDERS";
  };
};

export type BillingPortal = {
  mode: "INTERNAL_TRIAL" | "SHOPIFY_APP_PRICING";
  url: string | null;
  message: string;
};

export function getBillingState(storeId: string, options: { fresh?: boolean } = {}) {
  return storeApi<BillingState>(storeId, `/billing${options.fresh ? "?fresh=true" : ""}`);
}

export function getBillingPortal(storeId: string) {
  return storeApi<BillingPortal>(storeId, "/billing/portal");
}

export function refreshBillingState(storeId: string) {
  return storeApi<BillingState>(storeId, "/billing/refresh", { method: "POST" });
}

export function selectBillingPlan(storeId: string, plan: BillingPlanCode) {
  return storeApi<BillingState>(storeId, "/billing/plan", {
    method: "PATCH",
    body: JSON.stringify({ plan }),
  });
}

export function selectEssentialsAdProvider(storeId: string, provider: BillingAdProvider) {
  return storeApi<BillingState>(storeId, "/billing/ad-provider", {
    method: "PATCH",
    body: JSON.stringify({ provider }),
  });
}
