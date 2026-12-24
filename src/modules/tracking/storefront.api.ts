import { api } from "@/shared/lib/api";

/* Storefront funnel, sessions and first-party attribution (backend AHM-236): /v1/stores/:storeId/tracking/{funnel,sessions,attribution}.
   What the Metrico Pixel observed. Not provider attribution and not causal. Rates and values can be null: Unknown, never 0.
   No personal data: no visitor id, checkout token, click id value, email, phone or full URL. */

export type Stages = { sessions: number; productViewSessions: number; addToCartSessions: number; cartViewSessions: number; checkoutStartedSessions: number; checkoutCompletedSessions: number; purchaseSessions: number };
export type Rates = { viewToCart: number | null; cartToCheckout: number | null; checkoutToPurchase: number | null; sessionToPurchase: number | null; checkoutDropOff: number | null };
export type SourceLabel = { key: string; label: string; channel: string | null; provider: string | null; paid: boolean | null };

export type Funnel = {
  contractVersion: string;
  range: { from: string; to: string; timezone: string; days: number };
  totals: Stages & { rates: Rates; /** The previous period; null when it had no sessions. Absent on an older server. */ previous?: { sessions: number; purchaseSessions: number; rates: Rates } | null };
  byDay: (Stages & { date: string; rates: Rates })[];
  bySource: (SourceLabel & Stages & { rates: Rates })[];
  byDevice: { state: "NOT_CAPTURED"; reason: string } | { state: "CAPTURED"; items: (Stages & { key: string; label: string; rates: Rates })[]; notCaptured: number; minSessions: number };
  /** Visit habits and the same for the previous period. Absent on an older server. */
  visits?: { sessions: number; onePageShare: number | null; avgMinutesPerVisit: number | null; avgPagesPerVisit: number | null; previous: { sessions: number; onePageShare: number | null; avgMinutesPerVisit: number | null; avgPagesPerVisit: number | null } | null };
  /** Visits by utm_campaign, most first (backend AHM-320). Absent on an older server. */
  utmCampaigns?: { taggedSessions: number; totalSessions: number; campaigns: number; items: { campaign: string; source: string | null; medium: string | null; sessions: number; addToCartSessions: number; checkoutStartedSessions: number; purchaseSessions: number }[] };
  purchases: { shopifyOrders: number; ordersWithSession: number; ordersWithoutSession: number; funnelPurchases: number; boundaryDifference: number; coverage: number | null; explanation: string };
  notes: string[];
};

export type ClickKind = "META" | "GOOGLE" | "TIKTOK";
export type SessionTouch = {
  ordinal: number; at: string; source: SourceLabel; basis: string | null;
  utm: { source: string | null; medium: string | null; campaign: string | null };
  landingPath: string | null; referrerHost: string | null; clickIdKinds: ClickKind[];
  campaignExternalId: string | null; adGroupExternalId: string | null; adExternalId: string | null;
};
export type SessionSummary = {
  id: string; startedAt: string; endedAt: string; durationSeconds: number; source: SourceLabel; landingPath: string | null; referrerHost: string | null;
  device: { state: "NOT_CAPTURED"; reason: string } | { state: "CAPTURED"; class: "MOBILE" | "TABLET" | "DESKTOP" | "UNKNOWN" };
  counts: { events: number; pageViews: number; productViews: number; collectionViews: number; searches: number; addToCart: number; cartViews: number; checkoutSteps: number };
  stages: { productView: boolean; addToCart: boolean; checkoutStarted: boolean; checkoutCompleted: boolean };
  purchase: { linked: boolean; orderId: string | null };
  touchCount: number; dataQualityFlags: string[];
};
export type SessionList = { contractVersion: string; range: { from: string; to: string }; items: SessionSummary[]; pagination: { page: number; limit: number; total: number }; notes: string[] };
export type SessionDetail = SessionSummary & { contractVersion: string; touches: SessionTouch[]; timeline: { event: string; at: string; path: string | null; productExternalId: string | null; collectionExternalId: string | null; quantity: number | null }[]; notes: string[] };

export type AttributionSource = SourceLabel & { orders: number; revenue: number; share: number | null };
export type Attribution = {
  contractVersion: string;
  range: { from: string; to: string; timezone: string };
  currency: string;
  firstParty: {
    label: string; model: { name: string; note: string };
    orders: number; ordersWithEvidence: number; coverage: number | null;
    states: { attributed: number; directOnly: number; noTouches: number; noEvidence: number };
    sources: AttributionSource[];
    paths: { state: "AVAILABLE"; items: { path: string; steps: string[]; orders: number; revenue: number }[] } | { state: "PLAN_REQUIRED"; entitlement: string; requiredPlan: string; items: null };
  };
  platformReported: {
    label: string; note: string;
    channels: { provider: string; displayLabel: string; connected: boolean; providerReported: { purchases: number | null; purchaseValue: number | null; roas: number | null; clicks: number | null; impressions: number | null; ctr: number | null; cpc: number | null; label: string; note: string }; firstPartyCredited: { label: string; state: "KNOWN" | "PARTIAL" | "UNKNOWN"; orders: number | null; revenue: number | null } }[];
  };
  notes: string[];
};

export type RangeQuery = { from?: string; to?: string; days?: number };
export type SessionQuery = RangeQuery & { page?: number; limit?: number; channel?: string; provider?: string; checkoutCompleted?: boolean; purchased?: boolean };

function qs(q: Record<string, string | number | boolean | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}
const range = (q: RangeQuery) => (q.from && q.to ? { from: q.from, to: q.to } : { days: q.days });
const base = (storeId: string) => `/v1/stores/${storeId}/tracking`;

export const getFunnel = (storeId: string, q: RangeQuery & { excludeToday?: boolean } = {}) => api<Funnel>(`${base(storeId)}/funnel${qs({ ...range(q), excludeToday: q.excludeToday })}`);
export const getSessions = (storeId: string, q: SessionQuery = {}) => api<SessionList>(`${base(storeId)}/sessions${qs({ ...range(q), page: q.page, limit: q.limit, channel: q.channel, provider: q.provider, checkoutCompleted: q.checkoutCompleted, purchased: q.purchased })}`);
export const getSession = (storeId: string, id: string) => api<SessionDetail>(`${base(storeId)}/sessions/${encodeURIComponent(id)}`);
export const getAttribution = (storeId: string, q: RangeQuery & { pathLimit?: number } = {}) => api<Attribution>(`${base(storeId)}/attribution${qs({ ...range(q), pathLimit: q.pathLimit })}`);

/* Sessions by device class (backend AHM-247): GET /v1/stores/:storeId/pixel/analytics/devices?from&to. The four classes always come back, in this order.
   Sessions from before capture began have no class: they are `notCaptured`, never a device and never 0. UNKNOWN means the browser sent nothing readable. */
export type DeviceClass = "MOBILE" | "TABLET" | "DESKTOP" | "UNKNOWN";
export type DeviceBreakdown = {
  devices: { deviceClass: DeviceClass; sessions: number; linkedPurchaseSessions: number }[];
  notCaptured: { sessions: number; linkedPurchaseSessions: number };
  totalSessions: number;
};

/** The breakdown, or null when the server does not have the route yet (404): the card then keeps saying Not captured. */
export async function getDeviceBreakdown(storeId: string, q: { from: string; to: string }): Promise<DeviceBreakdown | null> {
  try {
    return await api<DeviceBreakdown>(`/v1/stores/${storeId}/pixel/analytics/devices${qs({ from: q.from, to: q.to })}`);
  } catch (error) {
    if (typeof error === "object" && error !== null && (error as { status?: number }).status === 404) return null;
    throw error;
  }
}
