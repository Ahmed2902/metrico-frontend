import { RESTRICTED_TEXT, moneyAllowed } from "@/shared/lib/money-access";
import type { DecisionAction, DecisionChange, DismissReason, EvidenceItem, FindingDecision, FindingOutcome, MoneyAtStake, FindingDetail, ImpactSummary, TrackRecord, FeedStatus, FindingArea, SettableStatus, Severity, StatusChange, StatusFilter } from "./advisor-feed.api";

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
  // A role that may not see money does not see the amount (and it is not shown as Unknown or 0).
  if (!moneyAllowed()) return { known: false, text: RESTRICTED_TEXT };
  if (impact.amount === null || impact.state === "UNKNOWN") return { known: false, text: "Unknown" };
  const text = `${impact.currency ?? storeCurrency} ${Math.round(impact.amount).toLocaleString("en-US")}`;
  return { known: true, text: impact.state === "PARTIAL" ? `At least ${text}` : text };
}

/** The 30-day total: from the careful end to the high end when they differ. Null when nothing has an amount. */
export function impactRange(s: Pick<ImpactSummary, "low" | "expected" | "high" | "currency">): string | null {
  if (!moneyAllowed()) return RESTRICTED_TEXT;
  if (s.expected === null) return null;
  const n = (v: number) => Math.round(v).toLocaleString("en-US");
  const low = n(s.low ?? s.expected), high = n(s.high ?? s.expected);
  return low === high ? `${s.currency} ${low}` : `${s.currency} ${low} to ${high}`;
}

const NOT_COUNTED: Record<ImpactSummary["notCounted"][number]["reason"], [string, string]> = {
  SAME_MONEY: ["is the same money as a finding already counted", "are the same money as findings already counted"],
  TARGET_GAP: ["shows how far you are from a target: its causes are findings of their own", "show how far you are from a target: their causes are findings of their own"],
  CASH: ["is cash to pay or tied up in stock, not a loss", "are cash to pay or tied up in stock, not a loss"],
  NO_AMOUNT: ["has no known amount yet", "have no known amount yet"],
  OTHER_CURRENCY: ["is in another currency", "are in another currency"],
};
/** The findings that are not in the total, each with why. A reason this version does not know is still counted. */
export const notCountedLines = (list: ImpactSummary["notCounted"]) => list.filter((x) => x.count > 0).map(({ reason, count }) => {
  const words = NOT_COUNTED[reason] ?? ["is left out", "are left out"];
  return `${count} ${count === 1 ? `finding ${words[0]}` : `findings ${words[1]}`}.`;
});

/** "Advice you followed: 1 worked, 1 did not, 1 waiting." Nothing until something was marked done. */
export function trackRecordText(r: TrackRecord | null | undefined): string | null {
  if (!r || r.done === 0) return null;
  const parts = [[r.worked, "worked"], [r.didNotWork, "did not"], [r.unclear, "could not be told"], [r.waiting, "waiting"]].filter(([n]) => Number(n) > 0).map(([n, w]) => `${n} ${w}`);
  return `Advice you followed: ${parts.join(", ")}.`;
}

/** One evidence value as text. A null value is Unknown, never 0 or blank. */
export function formatEvidence(item: Pick<EvidenceItem, "value" | "unit" | "state">, storeCurrency: string, currency?: string | null): string {
  const { value, unit } = item;
  if (!moneyAllowed() && (unit === "CURRENCY" || /roas|margin|profit|contribution|revenue|spend|cost|fee|value/i.test((item as { key?: string }).key ?? ""))) return RESTRICTED_TEXT;
  if (value === null || value === undefined || item.state === "UNKNOWN") return "Unknown";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  // A code from the server ("SLOW_MEANS_LONG_COVER") reads as words.
  if (typeof value === "string" && /^[A-Z]+(_[A-Z]+)+$/.test(value)) return value[0] + value.slice(1).toLowerCase().replaceAll("_", " ");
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
const PRODUCTS_INVENTORY = "/app/business?tab=products&view=inventory";
/** Where a finding points the merchant: the forecast for a variant, Product × Ads for a product, stock value for the store. */
export function findingLinks(f: { ruleId: string; subject: { type: string; id: string | null }; confidence: { limitations: { code: string }[] } }): FindingLink[] {
  const out: FindingLink[] = [];
  const rule = f.ruleId.toLowerCase();
  if ((rule.includes("stockout_before_restock") || rule.includes("reorder_now") || rule.includes("inventory_sold_out")) && f.subject.type === "VARIANT" && f.subject.id) out.push({ label: "Open the forecast", href: `${PRODUCTS_INVENTORY}&forecast=${encodeURIComponent(f.subject.id)}` });
  if (f.confidence.limitations.some((l) => l.code === "LEAD_TIME_NOT_CONFIRMED")) out.push({ label: "Set the days for stock to arrive", href: "/app/business?tab=products#lead-times" });
  if (rule.includes("ads_on_low_stock")) out.push({ label: "See Product × Ads", href: "/app/business?tab=products&view=ads" });
  if (rule.includes("customers_campaign_low_retention")) out.push({ label: "Open campaigns", href: "/app/ads?tab=campaigns" });
  if (rule.includes("money_month_behind_target")) out.push({ label: "Open Money in and out", href: "/app/finance?tab=money" });
  // `productSource` matters only in the demo, where the product is one of the server's and not of the sample list.
  if (f.subject.type === "PRODUCT" && f.subject.id) out.push({ label: "Open the product", href: `/app/business?tab=products&productId=${encodeURIComponent(f.subject.id)}&productSource=server` });
  if (rule.includes("slow_moving_value")) out.push({ label: "Open stock value", href: `${PRODUCTS_INVENTORY}#stock-value` });
  return out;
}

/* ---- Evidence in context: the period, the sources, how it moved, and how it was worked out ---- */

const day = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }) : iso);
const range = (a: string, b: string) => (a.slice(0, 10) === b.slice(0, 10) ? day(a) : `${day(a)} to ${day(b)}`);

/** The periods a finding looked at: what it observed and, when it has one, what it compared with. */
export function periodLines(f: Pick<FindingDetail, "freshness">): { label: string; text: string }[] {
  const fr = f.freshness;
  const out = [{ label: "Looked at", text: range(fr.observationStart, fr.observationEnd) }];
  if (fr.comparisonStart && fr.comparisonEnd) out.push({ label: "Compared with", text: range(fr.comparisonStart, fr.comparisonEnd) });
  return out;
}

/** The distinct places the numbers came from, in the order they first appear. */
export const sourceList = (evidence: Pick<EvidenceItem, "source">[]): string[] => [...new Set(evidence.map((e) => e.source).filter(Boolean))];

/** How an evidence figure moved against the comparison period, worked out from the two figures the server sent. Null when either is missing or the earlier one is 0. */
export function evidenceMove(e: Pick<EvidenceItem, "previous" | "value">): { text: string; direction: "up" | "down" | "flat" } | null {
  const cur = e.value, prev = e.previous?.value;
  if (typeof cur !== "number" || typeof prev !== "number" || e.previous?.state === "UNKNOWN" || prev === 0) return null;
  const share = (cur - prev) / Math.abs(prev);
  const direction = Math.abs(share) < 0.005 ? "flat" : share > 0 ? "up" : "down";
  return { text: `${share > 0 ? "+" : ""}${(share * 100).toFixed(Math.abs(share) < 0.1 ? 1 : 0)}%`, direction };
}

/** How the finding was worked out: the server's explanation when it sends one, otherwise only what is known for certain from the finding itself. */
export function howWorkedOut(d: Pick<FindingDetail, "explanation" | "freshness" | "evidence" | "confidence">): { summary: string; steps: string[]; fromServer: boolean } {
  if (d.explanation?.summary) return { summary: d.explanation.summary, steps: d.explanation.steps ?? [], fromServer: true };
  const periods = periodLines(d);
  const sources = sourceList(d.evidence);
  const steps = [
    `${periods[0]!.label} ${periods[0]!.text}${periods[1] ? `, ${periods[1].label.toLowerCase()} ${periods[1].text}` : ""}.`,
    sources.length ? `The numbers come from: ${sources.join(", ")}.` : "No source is listed for the numbers.",
    ...(d.confidence.limitations.length ? [`What limits the confidence: ${d.confidence.limitations.map((l) => l.message).join(" ")}`] : []),
  ];
  return { summary: "Metrico checked your store's own figures for this period. These are the periods and sources it used.", steps, fromServer: false };
}

/* ---- Decisions: what to do, how much money is at stake, what it rests on ---- */

export const DECISION_LABEL: Record<DecisionAction, string> = {
  CUT: "Cut", SCALE: "Scale", HOLD: "Hold", RESTOCK: "Restock", FIX_CREATIVE: "Fix the creative", FIX_LANDING: "Fix the landing page", FIX_CHECKOUT: "Fix checkout", FILL_COSTS: "Fill in costs", FIX_TRACKING: "Fix tracking",
};
export const DECISION_TONE: Record<DecisionAction, "danger" | "success" | "warning" | "info" | "neutral"> = {
  CUT: "danger", SCALE: "success", HOLD: "neutral", RESTOCK: "warning", FIX_CREATIVE: "warning", FIX_LANDING: "warning", FIX_CHECKOUT: "warning", FILL_COSTS: "info", FIX_TRACKING: "info",
};
/** The decision as a sentence: the action and what it is about. */
const PROVIDER_NAME: Record<string, string> = { META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads" };
/** The ad platform a tracking decision is about, from a target id like AD_ACCOUNT:META. */
export const trackingProvider = (d: Pick<FindingDecision, "action" | "target">): string | null => {
  if (d.action !== "FIX_TRACKING") return null;
  const m = /^AD_ACCOUNT:([A-Z_]+)$/.exec(d.target.id ?? "");
  return m ? PROVIDER_NAME[m[1]!] ?? null : null;
};
export const decisionHeadline = (d: Pick<FindingDecision, "action" | "target">): string => {
  const provider = trackingProvider(d);
  // Tracking that cannot be trusted holds back Cut and Scale for that platform, so it comes first.
  if (provider) return `Fix tracking first: ${provider}`;
  return `${DECISION_LABEL[d.action]}${d.target.name ? `: ${d.target.name}` : ""}`;
};

/** How many Cut and Scale decisions are held back until tracking can be trusted. Null when the evidence does not say. */
export function heldDecisionCount(evidence: Pick<EvidenceItem, "key" | "value" | "state">[]): number | null {
  const e = evidence.find((x) => x.key === "heldDecisions" || x.key.endsWith(".heldDecisions"));
  return e && typeof e.value === "number" && e.state !== "UNKNOWN" && e.value > 0 ? e.value : null;
}

/** Did the advice work, as a short line. Pending shows the review date; no verdict yet is never shown as a failure. */
export function outcomeLine(o: FindingOutcome | null | undefined): { tone: "success" | "danger" | "neutral" | "info"; label: string; text: string } | null {
  if (!o) return null;
  const on = (iso: string | null) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" }) : null);
  switch (o.verdict) {
    case "WORKED": return { tone: "success", label: "It worked", text: o.summary ?? "The numbers moved the way the advice expected." };
    case "DID_NOT_WORK": return { tone: "danger", label: "It did not work", text: o.summary ?? "The numbers did not move the way the advice expected." };
    case "INCONCLUSIVE": return { tone: "neutral", label: "Not enough data to tell", text: o.summary ?? "There is not enough data yet to say whether it helped." };
    default: return { tone: "info", label: "Checking", text: o.summary ?? `Metrico will check whether it helped${on(o.reviewOn) ? ` on ${on(o.reviewOn)}` : " after the review window"}.` };
  }
}

const n0 = (v: number) => Math.round(v).toLocaleString("en-US");
const num = (v: number, unit: DecisionChange["unit"], currency: string | null, storeCurrency: string) =>
  unit === "CURRENCY" ? `${currency ?? storeCurrency} ${Math.abs(v) < 100 ? v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : n0(v)}` : unit === "RATIO" ? `${(v * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%` : v.toLocaleString("en-US", { maximumFractionDigits: 2 });
/** "Daily budget: EGP 500 to EGP 350 (-30%)". Null when the decision proposes no change. A role that may not see money gets nothing for a money figure. */
export function changeText(c: DecisionChange | null | undefined, storeCurrency: string): string | null {
  if (!c) return null;
  if (c.unit === "CURRENCY" && !moneyAllowed()) return null;
  // A decision can name what to look at without suggesting a new figure (to is null): say where it stands now.
  if (c.from !== null && c.to === null && c.percent === null) return `${c.metric}: ${num(c.from, c.unit, c.currency, storeCurrency)} now`;
  if (c.from === null || c.to === null) return c.percent === null ? null : `${c.metric}: ${c.percent > 0 ? "+" : ""}${(c.percent * 100).toFixed(0)}%`;
  const pct = c.percent === null ? "" : ` (${c.percent > 0 ? "+" : ""}${(c.percent * 100).toFixed(Math.abs(c.percent) < 0.1 ? 1 : 0)}%)`;
  return `${c.metric}: ${num(c.from, c.unit, c.currency, storeCurrency)} to ${num(c.to, c.unit, c.currency, storeCurrency)}${pct}`;
}

/** The money at stake in words. An amount that is not known reads "Can't price this yet", never 0. A role that may not see money gets null: show nothing. */
export function moneyAtStakeText(m: MoneyAtStake | null | undefined, storeCurrency: string): { known: boolean; text: string; range: string | null } | null {
  if (!moneyAllowed()) return null;
  if (!m || m.state === "UNKNOWN" || m.expected === null) return { known: false, text: "Can't price this yet", range: null };
  const cur = m.currency ?? storeCurrency;
  const horizon = m.horizonDays ? ` over ${m.horizonDays} days` : "";
  const range = m.low !== null && m.high !== null && (m.low !== m.expected || m.high !== m.expected) ? `${cur} ${n0(m.low)} to ${cur} ${n0(m.high)}` : null;
  return { known: true, text: `${m.state === "PARTIAL" ? "At least " : ""}${cur} ${n0(m.expected)}${horizon}`, range };
}
