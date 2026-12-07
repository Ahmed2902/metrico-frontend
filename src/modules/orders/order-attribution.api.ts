import { api } from "@/shared/lib/api";

/* Why was this order attributed? (backend AHM-193) GET /v1/stores/:storeId/pixel/orders/:orderId/attribution (Pro).
   First-party only: what the Metrico Pixel saw before the order. Ad platforms report their own conversions, which are
   separate and never merged into this evidence. NOT_RECORDED means no linked session yet: never "direct". */

export type AttributionState = "ATTRIBUTED" | "DIRECT_ONLY" | "NO_TOUCHES";
export type VersionReason = "INITIAL" | "LATE_TOUCH" | "CHANGED_INPUT";
export type ClickIdKind = "META" | "GOOGLE" | "TIKTOK";

export type AttributionTouch = {
  sessionId: string; ordinal: number; eventAt: string; source: string;
  channel: string | null; provider: string | null; paid: boolean | null; basis: string | null;
  utmSource: string | null; utmMedium: string | null; utmCampaign: string | null;
  clickIdKinds: ClickIdKind[];
  campaignExternalId: string | null; adGroupExternalId: string | null; adExternalId: string | null;
};

export type AttributionVersion = {
  version: number; reason: VersionReason; computedAt: string; supersededAt: string | null;
  model: string; modelVersion: number; lookbackDays: number; orderPlacedAt: string;
  state: AttributionState; channel: string | null; provider: string | null; paid: boolean | null; basis: string | null;
  /** Index into touches of the winner, or null. */
  winningIndex: number | null;
  /** The touches inside the window, oldest first. */
  touches: AttributionTouch[];
};

export type OrderAttribution = {
  orderId: string;
  source: "METRICO_FIRST_PARTY";
  state: "RECORDED" | "NOT_RECORDED";
  current: AttributionVersion | null;
  /** Newest first. Superseded versions are kept as they were. */
  versions: AttributionVersion[];
  providerReported: { included: false; note: string };
  notes: string[];
};

export const getOrderAttribution = (storeId: string, orderId: string) => api<OrderAttribution>(`/v1/stores/${storeId}/pixel/orders/${encodeURIComponent(orderId)}/attribution`);

type ErrorLike = { status?: number };
const status = (e: unknown) => (e && typeof e === "object" ? (e as ErrorLike).status : undefined);
export const isOrderNotFound = (e: unknown) => status(e) === 404;
export const isPlanBlocked = (e: unknown) => status(e) === 403;
