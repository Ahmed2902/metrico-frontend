import { api } from "@/shared/lib/api";

/* Advisor feed (backend AHM-176): the store's Findings ranked for this merchant, with a status each.
   GET  /v1/stores/:storeId/findings?area=&status=&page=&pageSize=   -> ranked feed + counts + Brain context
   GET  /v1/stores/:storeId/findings/:findingId                     -> one finding with all evidence and status history
   POST /v1/stores/:storeId/findings/:findingId/status               -> { status, reason?, note?, snoozedUntil? }
   GET  /v1/stores/:storeId/findings/top?limit=5                    -> "Top recommendations": findings that carry a decision, ranked, with why each is where it is
   POST /v1/stores/:storeId/findings/courier-prompt/dismiss          -> owner or admin
   Advice only: nothing here changes an ad, order or shipment. */

export type FindingArea = "ADS" | "PRODUCTS" | "MONEY" | "DELIVERY" | "CUSTOMERS" | "DATA_QUALITY";
export const FINDING_AREAS: FindingArea[] = ["ADS", "PRODUCTS", "MONEY", "DELIVERY", "CUSTOMERS", "DATA_QUALITY"];
export type FeedStatus = "NEW" | "SEEN" | "DONE" | "DISMISSED" | "SNOOZED" | "RESOLVED";
export const FEED_STATUSES: FeedStatus[] = ["NEW", "SEEN", "DONE", "DISMISSED", "SNOOZED", "RESOLVED"];
export type StatusFilter = "OPEN" | "ALL" | FeedStatus;
export type SettableStatus = "NEW" | "SEEN" | "DONE" | "DISMISSED" | "SNOOZED";
export type DismissReason = "NOT_RELEVANT" | "ALREADY_HANDLED" | "DISAGREE" | "OTHER";
export type ValueState = "KNOWN" | "PARTIAL" | "UNKNOWN";
export type EvidenceUnit = "CURRENCY" | "RATIO" | "COUNT" | "DAYS" | "NUMBER" | "TEXT" | "DATE";
export type Severity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

/** `previous` and `change` arrive when a rule rests on history: the same figure in the comparison period and how it moved. Absent for a rule that looks at one period. */
export type EvidenceChange = { absolute: number | null; percent: number | null };
export type EvidenceItem = {
  key: string; label: string; value: number | string | boolean | null; unit: EvidenceUnit; state: ValueState; source: string;
  previous?: { value: number | string | boolean | null; state: ValueState } | null; change?: EvidenceChange | null;
};
/** How a finding was worked out, in the server's own words. Absent on a server that does not send it. */
export type FindingExplanation = { summary: string; steps?: string[] };
export type RankReason = { code: string; message: string; boost: number };
export type Rank = { impactScore: number; boost: number; score: number; reasons: RankReason[] };
export type BrainGoals = { targetMarginPercent: number | null; targetCostPerOrder: number | null; targetRoas: number | null; monthlyRevenueTarget: number | null };
export type FeedContext = { goals: BrainGoals | null; rules: { id: string; text: string }[]; seasons: { id: string; name: string; startDate: string; endDate: string; expectedEffect: string }[] };

/** What Metrico suggests doing, as one decision. Advice only. An amount that cannot be priced is null with state UNKNOWN, never 0. */
export type DecisionAction = "CUT" | "SCALE" | "HOLD" | "RESTOCK" | "FIX_CREATIVE" | "FIX_LANDING" | "FIX_CHECKOUT" | "FILL_COSTS" | "FIX_TRACKING";
export type DecisionChange = { metric: string; from: number | null; to: number | null; percent: number | null; unit: "CURRENCY" | "UNITS" | "RATIO" | "DAYS" | "NUMBER"; currency: string | null };
export type MoneyAtStake = { low: number | null; expected: number | null; high: number | null; currency: string | null; state: ValueState; horizonDays: number | null; basis: string | null };
export type FindingDecision = {
  action: DecisionAction;
  target: { type: string; id: string | null; name: string | null };
  change: DecisionChange | null;
  moneyAtStake: MoneyAtStake;
  because: { domain: string; summary: string; evidenceKeys: string[] }[];
  blockedBy: { code: string; message: string }[];
  reviewAfterDays: number | null;
  alsoConsidered: { action: DecisionAction; ruleId: string; summary: string }[];
};

/** Did the advice work (backend AHM-254). Appears after the owner marks a CUT, SCALE or RESTOCK finding Done. INCONCLUSIVE means "not enough data to tell", not a failure. Null when there is none, and for a role that cannot see money. */
export type OutcomeVerdict = "PENDING" | "WORKED" | "DID_NOT_WORK" | "INCONCLUSIVE";
export type FindingOutcome = { verdict: OutcomeVerdict; summary: string | null; doneOn: string | null; reviewOn: string | null; windowDays: number | null; action: DecisionAction | null };

export type ImpactKind = "EVERY_WEEK" | "ONE_TIME" | "TARGET_GAP" | "CASH";
/** What dealing with the listed findings is worth over the next 30 days, over all pages. Added up by the server; never from the rows. */
export type ImpactSummary = {
  days: number; currency: string; low: number | null; expected: number | null; high: number | null; counted: number;
  byArea: { area: FindingArea; expected: number; counted: number }[];
  notCounted: { reason: "SAME_MONEY" | "TARGET_GAP" | "CASH" | "NO_AMOUNT" | "OTHER_CURRENCY"; count: number }[];
  basis: string;
};
/** Advice marked Done, and what was measured afterwards. */
export type TrackRecord = { done: number; waiting: number; worked: number; didNotWork: number; unclear: number };

type FindingBase = {
  id: string; area: FindingArea; ruleId: string; category: string; severity: Severity;
  subject: { type: string; id: string | null; name: string | null };
  title: string; why: string;
  /** `period` is the words after the amount ("a week", "once, over the next 14 days", "cash, not a loss"), `basis` how that amount was worked out. Both absent on an older server. */
  impact: { amount: number | null; currency: string | null; state: ValueState; score: number; kind?: ImpactKind | null; period?: string | null; basis?: string | null };
  confidence: { level: "HIGH" | "MEDIUM" | "LOW"; score: number; limitations: { code: string; message: string }[] };
  /** What to do, with its numbers, in the server's words. Null when there is none; absent on an older server. */
  suggestion?: string | null;
  /** When Metrico looks again. */
  nextCheck: string;
  freshness: { observationStart: string; observationEnd: string; comparisonStart: string | null; comparisonEnd: string | null; evaluatedAt: string };
  courierMode: "none" | "bosta";
  firstSeenAt: string; lastSeenAt: string;
  status: FeedStatus; resolvedAt: string | null;
  dismissReason?: DismissReason | null; statusNote?: string | null; snoozedUntil?: string | null;
  seasonIds: string[]; rank: Rank;
  /** Absent on a server that does not send decisions, null when the rule has none. */
  decision?: FindingDecision | null;
  outcome?: FindingOutcome | null;
};
export type FindingItem = FindingBase & { kind: "FINDING"; evidenceCount: number };
export type CourierPromptItem = { kind: "COURIER_PROMPT"; id: string; title: string; why: string; dismissible: boolean };
export type FeedItem = FindingItem | CourierPromptItem;

/** Whether findings have been generated yet. lastSucceededAt null means the first run has not finished: that is "Checking your store", not "all clear". */
export type FeedGeneration = { status: string; lastSucceededAt: string | null };
/** `total` counts findings only: the "Connect a courier" prompt is a note and is not counted. */
export type FeedResponse = { page: number; pageSize: number; total: number; items: FeedItem[]; counts: Record<FeedStatus, number>; courierMode: "none" | "bosta"; context: FeedContext; generation?: FeedGeneration; impactSummary?: ImpactSummary | null; trackRecord?: TrackRecord | null };
export type StatusEvent = { id: string; fromStatus: SettableStatus; toStatus: SettableStatus; reason: DismissReason | null; note: string | null; snoozedUntil: string | null; actorUserId: string | null; createdAt: string };
export type FindingDetail = FindingBase & { evidence: EvidenceItem[]; history: StatusEvent[]; context: FeedContext; explanation?: FindingExplanation | null };

/** PRICED: Metrico could put a number on it. UNPRICED: it is advice without a price yet. */
export type TopRecommendation = { rank: number; pricing: "PRICED" | "UNPRICED"; rankReason: string; finding: FindingItem };
export type TopRecommendations = { limit: number; totalWithDecision: number; items: TopRecommendation[]; generation?: FeedGeneration };

export type FeedQuery = { area?: FindingArea; status?: StatusFilter; page?: number; pageSize?: number };
export type StatusChange = { status: SettableStatus; reason?: DismissReason; note?: string; snoozedUntil?: string };

/** For a role that may not see money the server sends no impact at all. It reads as one that is not known, so the finding still opens. */
const NO_IMPACT: FindingBase["impact"] = { amount: null, currency: null, state: "UNKNOWN", score: 0 };
const withImpact = <T extends { impact: FindingBase["impact"] | null }>(f: T) => ({ ...f, impact: f.impact ?? NO_IMPACT });

const base = (storeId: string) => `/v1/stores/${storeId}/findings`;

export function getFindingsFeed(storeId: string, query: FeedQuery = {}) {
  const q = new URLSearchParams();
  if (query.area) q.set("area", query.area);
  if (query.status) q.set("status", query.status);
  if (query.page) q.set("page", String(query.page));
  if (query.pageSize) q.set("pageSize", String(query.pageSize));
  const s = q.toString();
  return api<FeedResponse>(`${base(storeId)}${s ? `?${s}` : ""}`).then((r) => ({ ...r, items: r.items.map((i) => (i.kind === "FINDING" ? withImpact(i) : i)) }));
}
export const getTopRecommendations = (storeId: string, limit = 5) => api<TopRecommendations>(`${base(storeId)}/top?limit=${Math.min(10, Math.max(1, Math.round(limit)))}`).then((r) => ({ ...r, items: r.items.map((i) => ({ ...i, finding: withImpact(i.finding) })) }));
export const getFindingDetail = (storeId: string, findingId: string) => api<FindingDetail>(`${base(storeId)}/${encodeURIComponent(findingId)}`).then(withImpact);
export function changeFindingStatus(storeId: string, findingId: string, change: StatusChange) {
  return api<FindingDetail>(`${base(storeId)}/${encodeURIComponent(findingId)}/status`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) }).then(withImpact);
}
export const dismissCourierPrompt = (storeId: string) => api<{ dismissed: boolean }>(`${base(storeId)}/courier-prompt/dismiss`, { method: "POST" });

type ErrorLike = { status?: number; code?: string };
const asError = (e: unknown): ErrorLike => (e && typeof e === "object" ? (e as ErrorLike) : {});
/** The finding cleared by itself; nothing is left to change. */
export const isFindingResolved = (e: unknown) => asError(e).status === 409 && asError(e).code === "FINDING_RESOLVED";
export const isFindingGone = (e: unknown) => asError(e).status === 404;
export const isForbidden = (e: unknown) => asError(e).status === 403;
