import { RESTRICTED_TEXT, moneyAllowed } from "@/shared/lib/money-access";
import type { DismissReason, EvidenceItem, FeedStatus, FindingArea, SettableStatus, Severity, StatusChange, StatusFilter } from "./advisor-feed.api";

/* Words and rules for showing the Advisor feed. Pure functions: no network, easy to test. */

export const AREA_LABEL: Record<FindingArea, string> = { ADS: "Ads", PRODUCTS: "Products", MONEY: "Money", DELIVERY: "Delivery", CUSTOMERS: "Customers", DATA_QUALITY: "Data quality" };
export const STATUS_LABEL: Record<FeedStatus, string> = { NEW: "New", SEEN: "Seen", DONE: "Done", DISMISSED: "Dismissed", SNOOZED: "Snoozed", RESOLVED: "Resolved" };
export const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "OPEN", label: "New and seen" }, { id: "DONE", label: "Done" }, { id: "SNOOZED", label: "Snoozed" }, { id: "DISMISSED", label: "Dismissed" }, { id: "RESOLVED", label: "Resolved by itself" }, { id: "ALL", label: "Everything" },
];
export const DISMISS_REASON_LABEL: Record<DismissReason, string> = { NOT_RELEVANT: "Not relevant to my store", ALREADY_HANDLED: "Already handled", DISAGREE: "I disagree with the evidence", OTHER: "Other" };
export const DISMISS_REASONS = Object.keys(DISMISS_REASON_LABEL) as DismissReason[];
export const SEVERITY_TONE: Record<Severity, "danger" | "warning" | "neutral"> = { CRITICAL: "danger", HIGH: "danger", MEDIUM: "warning", LOW: "neutral" };
/** The existing severity icon knows three levels; critical shows as high. */
export const iconSeverity = (s: Severity): "high" | "medium" | "low" => (s === "CRITICAL" || s === "HIGH" ? "high" : s === "MEDIUM" ? "medium" : "low");
export const CONFIDENCE_PIPS = { LOW: 2, MEDIUM: 3, HIGH: 5 } as const;

/** Resolved is the system's word for "cleared by itself": it is read only. */
export const isReadOnly = (status: FeedStatus) => status === "RESOLVED";

/** Impact money is Unknown unless the rule could compute it. Never 0 and never made up. */
export function formatImpact(impact: { amount: number | null; currency: string | null; state: string }, storeCurrency: string): { known: boolean; text: string } {
  if (impact.amount === null || impact.state === "UNKNOWN") return { known: false, text: "Unknown" };
  // A role that may not see money does not see the amount (and it is not shown as Unknown or 0).
  if (!moneyAllowed()) return { known: false, text: RESTRICTED_TEXT };
  const text = `${impact.currency ?? storeCurrency} ${Math.round(impact.amount).toLocaleString("en-US")}`;
  return { known: true, text: impact.state === "PARTIAL" ? `At least ${text}` : text };
}

/** One evidence value as text. A null value is Unknown, never 0 or blank. */
export function formatEvidence(item: Pick<EvidenceItem, "value" | "unit" | "state">, storeCurrency: string, currency?: string | null): string {
  const { value, unit } = item;
  if (!moneyAllowed() && (unit === "CURRENCY" || /roas|margin|profit|contribution|revenue|spend|cost|fee|value/i.test((item as { key?: string }).key ?? ""))) return RESTRICTED_TEXT;
  if (value === null || value === undefined || item.state === "UNKNOWN") return "Unknown";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return unit === "DATE" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }) : value;
  const n = (v: number, d = 0) => v.toLocaleString("en-US", { maximumFractionDigits: d });
  switch (unit) {
    case "CURRENCY": return `${currency ?? storeCurrency} ${Math.abs(value) < 100 ? value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : n(value)}`;
    case "RATIO": return `${n(value * 100, 1)}%`;
    case "DAYS": return `${n(value, 1)} days`;
    case "COUNT": return n(value);
    default: return n(value, 2);
  }
}

/** The body for a status change, or the plain-words problem with it. Snooze dates are store calendar dates. */
export function buildStatusChange(status: SettableStatus, input: { reason?: DismissReason | ""; note?: string; snoozeUntil?: string }, today: string, now: Date = new Date()): { change: StatusChange } | { error: string } {
  if (status === "DISMISSED") {
    if (!input.reason) return { error: "Say why you are dismissing this." };
    const note = input.note?.trim();
    if (note && note.length > 300) return { error: "The note must be 300 characters or fewer." };
    return { change: { status, reason: input.reason, ...(note ? { note } : {}) } };
  }
  if (status === "SNOOZED") {
    const until = input.snoozeUntil ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) return { error: "Pick a date to snooze until." };
    if (until <= today) return { error: "Snooze until a date in the future." };
    const at = new Date(`${until}T00:00:00Z`);
    if (at.getTime() > now.getTime() + 365 * 86_400_000) return { error: "Snooze for at most 365 days." };
    return { change: { status, snoozedUntil: at.toISOString() } };
  }
  return { change: { status } };
}

/** What a status event says, in words: who is the system when the actor is null. */
export function describeEvent(e: { fromStatus: string; toStatus: string; reason: DismissReason | null; actorUserId: string | null }): string {
  const who = e.actorUserId ? "A team member" : "Metrico";
  const label = (s: string) => STATUS_LABEL[s as FeedStatus] ?? s;
  return `${who} changed it from ${label(e.fromStatus)} to ${label(e.toStatus)}${e.reason ? ` (${DISMISS_REASON_LABEL[e.reason]})` : ""}.`;
}

/** When a contribution figure is Unknown because some products have no cost, say what to do and how much is covered. */
export function evidenceHint(item: Pick<EvidenceItem, "key" | "value" | "state">, all: Pick<EvidenceItem, "key" | "value" | "unit" | "state">[]): string | null {
  const leaf = item.key.split(".").pop() ?? "";
  // A partial stock value counts only the units that have a cost.
  if (/^slowMovingValue$/i.test(leaf) && item.state === "PARTIAL") {
    const c = all.find((e) => e.key === "costCoverage");
    return `Only units with a known cost are valued${c && typeof c.value === "number" && c.state !== "UNKNOWN" ? ` (${Math.round(c.value * 100)}% of units have a cost)` : ""}. Add product costs in Settings → Costs.`;
  }
  if (!/^contribution/i.test(leaf) || (item.value !== null && item.state !== "UNKNOWN")) return null;
  const prefix = item.key.slice(0, item.key.length - leaf.length);
  const cov = all.find((e) => e.key === `${prefix}costCoverage` || e.key === "costCoverage");
  const known = cov && typeof cov.value === "number" && cov.state !== "UNKNOWN" ? ` ${Math.round(cov.value * 100)}% of units have a cost.` : "";
  return `Unknown until every unit has a cost. Add product costs in Settings → Costs.${known}`;
}

export type FindingLink = { label: string; href: string };
const PRODUCTS_INVENTORY = "/app/products?tab=inventory";
/** Where a finding points the merchant: the forecast for a variant, Product × Ads for a product, stock value for the store, and the lead-time settings when the lead time is only a Metrico starting value. */
export function findingLinks(f: { ruleId: string; subject: { type: string; id: string | null }; confidence: { limitations: { code: string }[] } }): FindingLink[] {
  const out: FindingLink[] = [];
  const rule = f.ruleId.toLowerCase();
  if ((rule.includes("stockout_before_restock") || rule.includes("reorder_now")) && f.subject.type === "VARIANT" && f.subject.id) out.push({ label: "Open the forecast", href: `${PRODUCTS_INVENTORY}&forecast=${encodeURIComponent(f.subject.id)}` });
  if (rule.includes("ads_on_low_stock")) out.push({ label: "See Product × Ads", href: "/app/products?tab=ads" });
  if (rule.includes("slow_moving_value")) out.push({ label: "Open stock value", href: `${PRODUCTS_INVENTORY}#stock-value` });
  if (f.confidence.limitations.some((l) => l.code === "LEAD_TIME_NOT_CONFIRMED")) out.push({ label: "Set your supplier lead time for a sharper date", href: `${PRODUCTS_INVENTORY}#planning-settings` });
  return out;
}
