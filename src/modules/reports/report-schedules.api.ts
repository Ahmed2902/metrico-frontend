import { api } from "@/shared/lib/api";
import { sendRequest } from "@/shared/lib/api-core";

/* Scheduled report emails (backend AHM-219): /v1/stores/:storeId/report-schedules. Any member can read; owners and admins change.
   Never shows a recipient's address anywhere but the schedule that holds it; failure reasons never contain an address (the server guarantees it). */

export type Frequency = "DAILY" | "WEEKLY" | "MONTHLY";
export type ScheduleFormat = "EMAIL_PDF" | "EMAIL_LINK";
export type LastResult = "SENT" | "SENT_PARTIAL" | "FAILED" | "SKIPPED_BLOCKED";
export type Recipient = { id: string; kind: "MEMBER" | "EXTERNAL"; userId: string | null; name: string | null; email: string | null; unsubscribed: boolean };
export type Schedule = {
  id: string; reportType: string; title: string; frequency: Frequency; weekday: number | null; dayOfMonth: number | null; sendTime: string; timezone: string; format: ScheduleFormat;
  enabled: boolean; nextSendAt: string | null; lastRunAt: string | null; lastResult: LastResult | null; lastError: string | null; recipients: Recipient[];
};
export type ScheduleInput = { reportType: string; frequency: Frequency; weekday?: number | null; dayOfMonth?: number | null; sendTime: string; format: ScheduleFormat; memberUserIds: string[]; externalEmails: string[] };
export type Delivery = { id: string; dueAt: string; status: string; attempts: number; result: LastResult | null; lastError: string | null; reportId: string | null; periodFrom: string | null; periodTo: string | null; finishedAt: string | null };
export type StoreMember = { userId: string; name: string | null; email: string; role: string };

const base = (storeId: string) => `/v1/stores/${storeId}/report-schedules`;
const json = (method: string, body?: unknown) => ({ method, headers: { "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const one = (storeId: string, id: string) => `${base(storeId)}/${encodeURIComponent(id)}`;

export const listSchedules = (storeId: string) => api<{ schedules: Schedule[] }>(base(storeId));
export const createSchedule = (storeId: string, input: ScheduleInput) => api<Schedule>(base(storeId), json("POST", input));
export const updateSchedule = (storeId: string, id: string, input: Partial<ScheduleInput> & { enabled?: boolean }) => api<Schedule>(one(storeId, id), json("PATCH", input));
export const deleteSchedule = (storeId: string, id: string) => api<{ deleted: boolean }>(one(storeId, id), json("DELETE"));
export const runScheduleNow = (storeId: string, id: string) => api<{ queued: boolean }>(`${one(storeId, id)}/run`, json("POST"));
export const listDeliveries = (storeId: string, id: string, limit = 25) => api<{ deliveries: Delivery[] }>(`${one(storeId, id)}/deliveries?limit=${limit}`);
/** The store's members for the recipient picker. The backend has no such list yet: a 404 means "not available", not an empty team. */
export async function listStoreMembers(storeId: string): Promise<StoreMember[] | null> {
  try { return (await api<{ members: StoreMember[] }>(`/v1/stores/${storeId}/members`)).members; }
  catch (e) { if ((e as { status?: number })?.status === 404) return null; throw e; }
}

/** One click from the email. A POST on purpose (mail scanners open links), and no sign-in. Repeating it is harmless. */
export const unsubscribeFromReports = (token: string) => sendRequest<{ unsubscribed: boolean }>(`/v1/public/report-schedules/unsubscribe/${encodeURIComponent(token)}`, { method: "POST" }, null);

type ErrorLike = { status?: number; code?: string; message?: string };
export const scheduleErrorText = (e: unknown): string => {
  const x: ErrorLike = e && typeof e === "object" ? (e as ErrorLike) : {};
  if (x.status === 403) return "Only owners and admins can change scheduled reports.";
  if (x.code === "REPORT_SCHEDULE_LIMIT") return x.message || "This store already has the most scheduled reports it can have.";
  if (x.code === "REPORT_TEMPLATE_NEEDS_COURIER") return "Connect a courier first, then turn this on.";
  if (x.code === "REPORT_TEMPLATE_NEEDS_ADS") return "Connect an ad account first, then turn this on.";
  if (x.code === "REPORT_TEMPLATE_NEEDS_PROFIT_AND_LOSS") return "This report needs the profit and loss, which is not on for this store.";
  if (x.code === "REPORT_BLOCKED") return "A sample cannot be made yet because some data is not connected.";
  if (x.code === "REPORT_SCHEDULE_INVALID") return x.message || "That schedule is not valid.";
  if (x.status === 429) return "Too many requests. Try again in a little while.";
  return x.message || "Something went wrong. Try again.";
};

/* Ready-made schedules (backend AHM-294). A template that needs a courier or an ad account says so and cannot be turned on until one is connected. */
export type ReportTemplate = {
  key: string; /** The heading it stands under. Absent on an older server. */ group?: string; title: string; description: string; reportType: string; frequency: Frequency;
  weekday: number | null; dayOfMonth: number | null; sendTime: string; format: ScheduleFormat; needsCourier: boolean; needsAds?: boolean; available: boolean; unavailableReason: string | null;
};
const tpl = (storeId: string, key: string) => `${base(storeId)}/templates/${encodeURIComponent(key)}`;
export const listReportTemplates = (storeId: string) => api<{ courierConnected: boolean; templates: ReportTemplate[] }>(`${base(storeId)}/templates`);
export const turnOnTemplate = (storeId: string, key: string) => api<Schedule>(`${tpl(storeId, key)}/turn-on`, json("POST"));
export const sendTemplateSample = (storeId: string, key: string) => api<{ sent: boolean; to: string; period?: unknown }>(`${tpl(storeId, key)}/sample`, json("POST"));
