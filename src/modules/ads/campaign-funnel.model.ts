import type { CampaignChain, CampaignFunnel, ChainStep, StepStatus } from "./campaign-funnel.api";
import type { CampaignRetention, CampaignRetentionRead, RetentionPoint } from "./campaign-retention.api";

/* Words and numbers for the campaign funnel and retention. Pure functions. A step or figure that cannot be judged is "not enough data", never 0. */

/** Matured customers a campaign needs at a horizon before its numbers are shown (the backend's own gate). */
export const MIN_CAMPAIGN_CUSTOMERS = 30;
const num = (n: number, d = 0) => n.toLocaleString("en-US", { maximumFractionDigits: d });
export const rateText = (n: number | null) => (n === null ? null : `${num(n * 100, 1)}%`);

export const STATUS_LABEL: Record<StepStatus, string> = { OK: "Fine", BROKEN: "Broken", UNKNOWN: "Not enough data" };
export const STEP_TITLE: Record<ChainStep["stage"], string> = { AD: "Ad", LANDING: "Landing page", CART: "Cart", CHECKOUT: "Checkout", PURCHASE: "Purchase" };

/** Why there is no chain, in plain words. Null when there is one to show. */
export function funnelReason(f: Pick<CampaignFunnel, "state" | "linkedShare" | "paidSessions">): string | null {
  switch (f.state) {
    case "READY": return null;
    case "NO_PAID_SESSIONS": return "No visit from a paid ad was seen in the last 14 days, so there is no funnel to read yet.";
    case "TOO_FEW_LINKED": return `Too few paid visits carry a campaign id${f.linkedShare !== null ? ` (${num(f.linkedShare * 100)}% do)` : ""}, so Metrico cannot tell which campaign each visitor came from.`;
    case "NOT_ENOUGH_SESSIONS": return "No campaign has had enough visits in the last 14 days to read its funnel.";
  }
}

/** This campaign's chain, or null when it was not judged (too few visits, or nothing to compare with). */
export const chainFor = (funnel: Pick<CampaignFunnel, "chains">, campaignId: string): CampaignChain | null => funnel.chains.find((c) => c.campaignId === campaignId) ?? null;

export type StepView = { stage: ChainStep["stage"]; title: string; status: StepStatus; statusLabel: string; broken: boolean; rate: string | null; reference: string | null; flow: string | null; why: string | null };
/** One step as text. The first broken one is highlighted; an unknown step says why and shows no rate. */
export function stepViews(chain: Pick<CampaignChain, "steps" | "firstBroken">): StepView[] {
  return chain.steps.map((s) => ({
    stage: s.stage, title: STEP_TITLE[s.stage], status: s.status, statusLabel: STATUS_LABEL[s.status], broken: chain.firstBroken === s.stage,
    rate: s.status === "UNKNOWN" ? null : rateText(s.rate), reference: s.status === "UNKNOWN" ? null : rateText(s.reference),
    flow: s.entered !== null && s.moved !== null && s.status !== "UNKNOWN" ? `${num(s.moved)} of ${num(s.entered)} ${s.stage === "AD" ? "impressions clicked" : "moved on"}` : null,
    why: s.why,
  }));
}

/** The headline for a chain: where it breaks first, and what that means for the ad. */
export function chainHeadline(chain: Pick<CampaignChain, "firstBroken" | "adHealthy">): string {
  if (!chain.firstBroken) return "No broken step found against your other campaigns.";
  const where = STEP_TITLE[chain.firstBroken].toLowerCase();
  return chain.firstBroken === "AD" ? "The ad itself is the weak step: people see it but few click." : `The first broken step is the ${where}${chain.adHealthy ? ". The ad is fine, so cutting it would not fix this" : ""}.`;
}

/** This campaign's customers, from the PROVIDER:platformCampaignId key. */
export const retentionFor = (read: Pick<CampaignRetentionRead, "campaigns">, provider: string, providerEntityId: string): CampaignRetention | null => read.campaigns.find((c) => c.campaign === `${provider}:${providerEntityId}`) ?? null;

export type HorizonRow = { days: number; customers: string; repeat: string | null; firstOrder: number | null; repeatContribution: number | null; partial: boolean };
/** The horizons with enough customers to read. A campaign under the gate shows nothing for that horizon. */
export function horizonRows(points: RetentionPoint[]): HorizonRow[] {
  return points
    .filter((p) => p.customers >= MIN_CAMPAIGN_CUSTOMERS && p.repeatRate !== null)
    .map((p) => ({ days: p.days, customers: num(p.customers), repeat: rateText(p.repeatRate), firstOrder: p.firstOrderContributionPerCustomer, repeatContribution: p.repeatContributionPerCustomer, partial: p.contributionState !== "KNOWN" }));
}
