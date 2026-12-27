import { api } from "@/shared/lib/api";
import type { LastResult } from "./report-schedules.api";

/* Where the weekly and monthly reviews are emailed: the one field in Settings (backend report-schedules/emails). The switches are the same schedules as on the Reports page. */
export type ReviewEmail = { on: boolean; scheduleId: string | null; nextSendAt: string | null; lastResult: LastResult | null };
export type ReportEmails = { /** False when the server has no way to send email. */ canSend: boolean; emails: string[]; /** Asked not to get these; they get nothing, also when typed again. */ unsubscribed: string[]; weekly: ReviewEmail; monthly: ReviewEmail };
const path = (storeId: string) => `/v1/stores/${storeId}/report-schedules/emails`;
export const getReportEmails = (storeId: string, demo: boolean) => api<ReportEmails>(path(storeId), {}, demo ? { serverDemo: true } : {});
/** The email as it would be sent now. Nothing is saved or sent. */
export type EmailPreview = { report: "weekly" | "monthly"; period: { from: string; to: string }; subject: string; html: string };
export const previewReportEmail = (storeId: string, report: "weekly" | "monthly", demo: boolean) => api<EmailPreview>(`${path(storeId)}/preview?report=${report}`, {}, demo ? { serverDemo: true } : {});
export const saveReportEmails = (storeId: string, input: { emails: string[]; weekly: boolean; monthly: boolean }) =>
  api<ReportEmails>(path(storeId), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
