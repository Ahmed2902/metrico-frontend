import { api } from "@/shared/lib/api";
import { sendRequest } from "@/shared/lib/api-core";

/* Report snapshots (backend AHM-215), public links (AHM-218). A snapshot is the finished numbers of one report for one store-local period and never changes;
   a correction is a new version that points at the one it replaces, and both stay readable. A section that could not be made is ABSENT from content and
   listed in `missing` with its reason: it is never shown as 0. */

export type ReportType = "MONEY_SUMMARY" | "DELIVERY_SUMMARY" | "WEEKLY_BUSINESS_REVIEW" | "DAILY_BRIEF" | "WEEKLY_REVIEW" | "MONTHLY_REVIEW" | "PROFIT_AND_LOSS";
export type Completeness = "COMPLETE" | "PARTIAL";
export type SourceName = "SHOPIFY" | "META" | "TIKTOK" | "GOOGLE_ADS" | "COURIER";
export type SourceState = "READY" | "STALE" | "NOT_CONNECTED" | "NEVER_SYNCED" | "NEEDS_ATTENTION";
export type Source = { source: SourceName; state: SourceState; lastSuccessAt: string | null };
export type Missing = { section: string; source: SourceName; state: SourceState; severity: "WITHHELD" | "DISCLOSED"; reason: string };
export type ReportItem = { id: string; type: string; title: string; period: { from: string; to: string; timezone: string }; version: number; supersedesId: string | null; correctionReason: string | null; completeness: Completeness; courierMode: "none" | "bosta"; createdByUserId: string | null; createdAt: string };
export type ReportList = { items: ReportItem[]; nextCursor: string | null };
export type Readiness = { type: string; period: { from: string; to: string; timezone: string }; sources: Source[]; completeness: Completeness | "BLOCKED"; produce: string[]; withheld: string[]; missing: Missing[]; contractVersion: number };
export type ReportContent = { review?: unknown; /** Sales, costs and net profit (backend `content.money`). Missing on reports saved before it existed, and for a Viewer. */ money?: unknown; commerce?: unknown; fulfilment?: unknown; courierOutcomes?: unknown; dataQuality?: unknown; /** The answer of the profit and loss page for one month, kept as it was. */ profitAndLoss?: unknown };
export type Snapshot = ReportItem & { missing: Missing[]; sources: Source[]; versionsInForce: unknown; contractVersion: number; content: ReportContent; versions: ReportItem[]; isLatest: boolean };

const base = (storeId: string) => `/v1/stores/${storeId}/reports`;
const json = (method: string, body?: unknown) => ({ method, headers: { "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export function listReports(storeId: string, q: { type?: string; includeSuperseded?: boolean; cursor?: string; limit?: number } = {}) {
  const p = new URLSearchParams();
  if (q.type) p.set("type", q.type);
  if (q.includeSuperseded) p.set("includeSuperseded", "true");
  if (q.cursor) p.set("cursor", q.cursor);
  p.set("limit", String(q.limit ?? 25));
  return api<ReportList>(`${base(storeId)}?${p.toString()}`);
}
export const getReadiness = (storeId: string, type: string, from: string, to: string) => api<Readiness>(`${base(storeId)}/readiness?${new URLSearchParams({ type, from, to }).toString()}`);
export const createReport = (storeId: string, input: { type: string; from: string; to: string }) => api<Snapshot>(base(storeId), json("POST", input));
export const getReport = (storeId: string, id: string) => api<Snapshot>(`${base(storeId)}/${encodeURIComponent(id)}`);
export const correctReport = (storeId: string, id: string, reason: string) => api<Snapshot>(`${base(storeId)}/${encodeURIComponent(id)}/corrections`, json("POST", { reason }));

type ErrorLike = { status?: number; code?: string; message?: string; details?: { reportId?: string; latestReportId?: string; missing?: Missing[] } };
const err = (e: unknown): ErrorLike => (e && typeof e === "object" ? (e as ErrorLike) : {});
export const errorCode = (e: unknown) => err(e).code;
export const alreadyExistsId = (e: unknown) => (err(e).code === "REPORT_ALREADY_EXISTS" ? (err(e).details?.reportId ?? null) : null);
export const latestIdOf = (e: unknown) => (err(e).code === "REPORT_NOT_LATEST" ? (err(e).details?.latestReportId ?? null) : null);
export const blockedMissing = (e: unknown): Missing[] => (err(e).code === "REPORT_BLOCKED" ? (err(e).details?.missing ?? []) : []);

/* ---- Public links (management needs sign-in; the public view needs none) ---- */
export type LinkStatus = "ACTIVE" | "EXPIRED" | "REVOKED";
export type ReportLink = { id: string; reportId: string; status: LinkStatus; expiresAt: string | null; revokedAt: string | null; viewCount: number; lastViewedAt: string | null; createdAt: string };
export type CreatedLink = ReportLink & { token: string; url: string };
export type LinkAccess = { link: ReportLink; accesses: { occurredAt: string; event: "VIEWED" | "EXPIRED" | "REVOKED"; country: string | null }[]; retentionDays: number };
const links = (storeId: string) => `/v1/stores/${storeId}/report-links`;
export const listReportLinks = (storeId: string, reportId: string) => api<{ links: ReportLink[] }>(`${links(storeId)}?reportId=${encodeURIComponent(reportId)}`);
export const createReportLink = (storeId: string, input: { reportId: string; expiresInDays?: number; neverExpires?: boolean }) => api<CreatedLink>(links(storeId), json("POST", input));
export const revokeReportLink = (storeId: string, linkId: string) => api<ReportLink>(`${links(storeId)}/${encodeURIComponent(linkId)}/revoke`, json("POST"));
export const getLinkAccess = (storeId: string, linkId: string) => api<LinkAccess>(`${links(storeId)}/${encodeURIComponent(linkId)}/access?limit=50`);

export type PublicReport = {
  report: { title: string; type: string; period: { from: string; to: string; timezone?: string }; version: number; isLatest: boolean; completeness: Completeness; courierMode: "none" | "bosta"; createdAt: string };
  sources: { source: SourceName; state: SourceState }[]; missing: { section: string; severity: "WITHHELD" | "DISCLOSED"; reason: string }[];
  content: ReportContent; link: { expiresAt: string | null }; notice?: string;
};
/** No sign-in, no token header: the link is the only credential. Any failure is the same "not available". */
export const getPublicReport = (token: string) => sendRequest<PublicReport>(`/v1/public/reports/${encodeURIComponent(token)}`, {}, null);
