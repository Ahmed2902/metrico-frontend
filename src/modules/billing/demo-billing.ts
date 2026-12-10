import type { BillingPlanCode, BillingState } from "./billing.api";

/* Billing states for the demo data. The server never serves demo billing (a charge is always real), so these are built here: a plan of the real catalogue (its price and flags come
   from the plans the server sent) put into each state a store can be in. Read only: nothing here talks to Shopify. */

export type DemoBillingKind = "essentials" | "pro" | "pro-trial" | "essentials-due" | "pro-ending" | "expired";
export const DEMO_BILLING_KINDS: { id: DemoBillingKind; label: string }[] = [
  { id: "essentials", label: "Essentials, active" }, { id: "pro", label: "Pro, active" }, { id: "pro-trial", label: "Pro, on trial" },
  { id: "essentials-due", label: "Essentials, payment due" }, { id: "pro-ending", label: "Pro, ending this period" }, { id: "expired", label: "Not active" },
];

/** The plans to build states from when the real ones cannot be read: the catalogue as it stands, marked as a demo fixture. */
export const FALLBACK_PLANS: BillingState["plans"] = [
  { code: "ESSENTIALS", name: "Essentials", monthlyUsd: 34.99, maxAdChannels: null, recommendationLimit: 10, productAds: false, readOnlyMcp: true, sessionExplorer: true, visitorJourneys: true, advancedAttribution: true, crossChannelIntelligence: false, serverSideConversions: "ALL_CONFIGURED_PROVIDERS" },
  { code: "PRO", name: "Pro", monthlyUsd: 49.99, maxAdChannels: null, recommendationLimit: 50, productAds: true, readOnlyMcp: true, sessionExplorer: true, visitorJourneys: true, advancedAttribution: true, crossChannelIntelligence: true, serverSideConversions: "ALL_CONFIGURED_PROVIDERS" },
];

const DAY = 86_400_000;
export function demoBillingState(kind: DemoBillingKind, plans: BillingState["plans"], now: Date = new Date()): BillingState {
  const code: BillingPlanCode = kind.startsWith("pro") ? "PRO" : "ESSENTIALS";
  const plan = plans.find((p) => p.code === code) ?? FALLBACK_PLANS.find((p) => p.code === code)!;
  const entitlements = Object.fromEntries(Object.entries(plan).filter(([k]) => k !== "code" && k !== "name" && k !== "monthlyUsd")) as unknown as BillingState["entitlements"];
  const iso = (days: number) => new Date(now.getTime() + days * DAY).toISOString();
  const trial = kind === "pro-trial";
  const base: BillingState = {
    status: "ACTIVE", provider: "SHOPIFY", selectedPlan: code, effectivePlan: code,
    essentialsAdProvider: null,
    trial: { active: trial, startedAt: iso(-7), endsAt: iso(7), days: 14, grantsProEntitlements: trial },
    accessActive: true, currentPeriodEndsAt: iso(18), cancelAtEndOfCycle: false, shopifyPlanHandle: null,
    verification: { source: "SHOPIFY_PARTNER_API", lastVerifiedAt: iso(0), stale: false },
    plans, entitlements,
  };
  switch (kind) {
    case "essentials-due": return { ...base, status: "PAST_DUE" };
    case "pro-ending": return { ...base, cancelAtEndOfCycle: true };
    case "expired": return { ...base, status: "EXPIRED", accessActive: false, currentPeriodEndsAt: null };
    case "pro-trial": return { ...base, status: "TRIALING", currentPeriodEndsAt: null };
    default: return base;
  }
}
