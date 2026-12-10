import type { BillingPlanCode, BillingState } from "./billing.api";

/* Words for the real Billing tab. Pure functions. Prices always come from the plans the server sent, never from this file. */

export const planLabel = (code: BillingPlanCode | string) => (code === "PRO" ? "Pro" : code === "ESSENTIALS" ? "Essentials" : String(code));
export const usd = (n: number) => `$${n.toFixed(2)} USD`;

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });

/** The plan in force: the name and its price per 30 days from the plans the server sent. A price the server did not send is Unknown, never 0. */
export function currentPlan(b: Pick<BillingState, "effectivePlan" | "plans">): { code: BillingPlanCode; name: string; price: string | null } {
  const plan = b.plans.find((p) => p.code === b.effectivePlan);
  return { code: b.effectivePlan, name: plan?.name ?? planLabel(b.effectivePlan), price: plan ? `${usd(plan.monthlyUsd)} every 30 days` : null };
}

/** Where the subscription stands, in one sentence. */
export function statusLine(b: Pick<BillingState, "status" | "accessActive" | "trial" | "currentPeriodEndsAt" | "cancelAtEndOfCycle">): { tone: "success" | "warning" | "danger" | "info"; label: string; text: string } {
  if (!b.accessActive) return { tone: "danger", label: b.status === "EXPIRED" ? "Expired" : "Not active", text: "Your subscription is not active. Choose a plan in Shopify to continue." };
  if (b.trial.active) return { tone: "info", label: "Trial", text: `Your trial ends ${day(b.trial.endsAt)}. Shopify confirms when billing starts.` };
  if (b.status === "PAST_DUE") return { tone: "warning", label: "Payment due", text: "Shopify could not collect the last payment. Update it in Shopify to keep access." };
  if (b.cancelAtEndOfCycle) return { tone: "warning", label: "Ending", text: `Your subscription ends${b.currentPeriodEndsAt ? ` ${day(b.currentPeriodEndsAt)}` : " at the end of this billing period"}.` };
  return { tone: "success", label: "Active", text: b.currentPeriodEndsAt ? `Current period ends ${day(b.currentPeriodEndsAt)}.` : "Your store has access to the features in your plan." };
}

/** What the other plan adds, from the flags the server sent: shown to a store on Essentials so the difference is not a guess. */
export function whatProAdds(b: Pick<BillingState, "effectivePlan" | "plans" | "entitlements">): string[] {
  if (b.effectivePlan === "PRO") return [];
  const pro = b.plans.find((p) => p.code === "PRO");
  if (!pro) return [];
  const out: string[] = [];
  if (pro.productAds && !b.entitlements.productAds) out.push("Ad-level reads: ads, creatives, ad exposure and Product × Ads");
  if (pro.crossChannelIntelligence && !b.entitlements.crossChannelIntelligence) out.push("Cross-channel findings");
  if (pro.recommendationLimit > b.entitlements.recommendationLimit) out.push(`Top recommendations: ${pro.recommendationLimit} instead of ${b.entitlements.recommendationLimit}`);
  return out;
}

const TRIAL_NOTICE_DAYS = 3;

/** What to say app-wide about the subscription, if anything: not active, payment due, ending, or a trial that is nearly over. Null when all is well, or while it is not known. */
export function billingNotice(b: Pick<BillingState, "status" | "accessActive" | "trial" | "currentPeriodEndsAt" | "cancelAtEndOfCycle">, now: number): { tone: "warning" | "danger" | "info"; label: string; text: string } | null {
  const line = statusLine(b);
  if (line.tone === "success") return null;
  if (line.label === "Trial") {
    const ends = Date.parse(b.trial.endsAt);
    if (!Number.isFinite(ends) || ends - now > TRIAL_NOTICE_DAYS * 86_400_000) return null;
  }
  return { tone: line.tone as "warning" | "danger" | "info", label: line.label, text: line.text };
}
