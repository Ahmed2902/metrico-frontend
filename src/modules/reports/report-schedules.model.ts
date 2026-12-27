import type { Delivery, Frequency, LastResult, Recipient, Schedule, ScheduleFormat, ScheduleInput } from "./report-schedules.api";

/* Words and checks for scheduled report emails. Pure functions. */

export const FREQUENCY_LABEL: Record<Frequency, string> = { DAILY: "Every day", WEEKLY: "Every week", MONTHLY: "Every month" };
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const weekdayName = (n: number) => WEEKDAYS[n - 1] ?? "Unknown day";
export const FORMAT_LABEL: Record<ScheduleFormat, string> = { EMAIL_PDF: "PDF attached", EMAIL_LINK: "Link to the report (valid 30 days)" };
export const PERIOD_NOTE: Record<Frequency, string> = { DAILY: "Covers yesterday.", WEEKLY: "Covers the 7 days before the send day.", MONTHLY: "Covers the previous calendar month." };
export const MAX_EXTERNAL = 10;

export function whenText(s: Pick<Schedule, "frequency" | "weekday" | "dayOfMonth" | "sendTime">): string {
  if (s.frequency === "DAILY") return `Every day at ${s.sendTime}`;
  if (s.frequency === "WEEKLY") return `Every ${s.weekday ? weekdayName(s.weekday) : "week (day Unknown)"} at ${s.sendTime}`;
  const d = s.dayOfMonth;
  return `Monthly on day ${d ?? "Unknown"} at ${s.sendTime}${d && d > 28 ? " (the last day of shorter months)" : ""}`;
}

export type ResultView = { text: string; tone: "success" | "warning" | "danger" | "neutral"; detail: string | null };
/** How the last send went. A failure shows the server's reason; a skip says why nothing was sent; partial says what it is. */
export function resultView(result: LastResult | null, error: string | null): ResultView {
  if (result === null) return { text: "Not sent yet", tone: "neutral", detail: null };
  if (result === "SENT") return { text: "Sent", tone: "success", detail: null };
  if (result === "SENT_PARTIAL") return { text: "Partial", tone: "warning", detail: error ?? "Sent, but some sections were left out. The email says which." };
  if (result === "FAILED") return { text: "Failed", tone: "danger", detail: error ?? "The reason was not recorded." };
  return { text: "Skipped: not enough data", tone: "warning", detail: error ?? "Nothing could be made for that period, so nobody was emailed. The store's owners were told why." };
}

export const DELIVERY_STATUS: Record<string, string> = { PENDING: "Waiting to send", SENDING: "Sending", RETRYING: "Will try again", SENT: "Sent", FAILED: "Failed", SKIPPED: "Skipped", DONE: "Done" };
export const deliveryStatus = (d: Pick<Delivery, "status">) => DELIVERY_STATUS[d.status] ?? d.status.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
export const attemptsText = (n: number) => (n <= 1 ? "1 attempt" : `${n} attempts`);

export function recipientLabel(r: Pick<Recipient, "kind" | "name" | "email" | "unsubscribed">): string {
  const who = r.name ? (r.email ? `${r.name} (${r.email})` : r.name) : (r.email ?? "Unknown recipient");
  return r.unsubscribed ? `${who} · unsubscribed` : who;
}
/** A Viewer may not see money, so the server does not send them a report. */
export const VIEWER_SKIPPED = "skipped, because Viewers can't see money";
export const isViewer = (role: string | null | undefined) => (role ?? "").toUpperCase() === "VIEWER";
export const recipientSummary = (rs: Recipient[]) => {
  const members = rs.filter((r) => r.kind === "MEMBER").length, outside = rs.length - members;
  const parts = [members ? `${members} ${members === 1 ? "member" : "members"}` : null, outside ? `${outside} outside ${outside === 1 ? "address" : "addresses"}` : null].filter(Boolean);
  return parts.length ? parts.join(", ") : "No recipients";
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Splits what was typed on commas, semicolons, spaces and new lines; lower-cases; removes repeats. */
export function parseEmails(text: string): { emails: string[]; invalid: string[] } {
  const seen = new Set<string>(), emails: string[] = [], invalid: string[] = [];
  for (const raw of text.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean)) {
    const e = raw.toLowerCase();
    if (!EMAIL.test(e) || e.length > 254) { if (!invalid.includes(raw)) invalid.push(raw); continue; }
    if (!seen.has(e)) { seen.add(e); emails.push(e); }
  }
  return { emails, invalid };
}

export type FormState = { reportType: string; frequency: Frequency; weekday: number; dayOfMonth: number; sendTime: string; format: ScheduleFormat; memberUserIds: string[]; emailsText: string };
export const emptyForm = (): FormState => ({ reportType: "WEEKLY_BUSINESS_REVIEW", frequency: "WEEKLY", weekday: 1, dayOfMonth: 1, sendTime: "08:00", format: "EMAIL_PDF", memberUserIds: [], emailsText: "" });
export const formOf = (s: Schedule): FormState => ({
  reportType: s.reportType, frequency: s.frequency, weekday: s.weekday ?? 1, dayOfMonth: s.dayOfMonth ?? 1, sendTime: s.sendTime, format: s.format,
  memberUserIds: s.recipients.flatMap((r) => (r.kind === "MEMBER" && r.userId ? [r.userId] : [])), emailsText: s.recipients.filter((r) => r.kind === "EXTERNAL" && r.email).map((r) => r.email).join("\n"),
});

/** What is wrong with the form, or null. The server checks again; this only saves a round trip. */
export function validateForm(f: FormState): string | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.sendTime)) return "Choose a send time.";
  const { emails, invalid } = parseEmails(f.emailsText);
  if (invalid.length) return `These are not email addresses: ${invalid.join(", ")}.`;
  if (emails.length > MAX_EXTERNAL) return `At most ${MAX_EXTERNAL} outside addresses.`;
  if (f.memberUserIds.length + emails.length === 0) return "Choose at least one person to send it to.";
  return null;
}
export function inputOf(f: FormState): ScheduleInput {
  const { emails } = parseEmails(f.emailsText);
  return {
    reportType: f.reportType, frequency: f.frequency, weekday: f.frequency === "WEEKLY" ? f.weekday : null, dayOfMonth: f.frequency === "MONTHLY" ? f.dayOfMonth : null,
    sendTime: f.sendTime, format: f.format, memberUserIds: f.memberUserIds, externalEmails: emails,
  };
}

export const UNSUBSCRIBE = { done: "You will no longer receive this report", failed: "This link is not valid", doneNote: "You can close this page. Nothing else was changed.", failedNote: "The link may be incomplete or no longer exist. If you still get emails you do not want, reply to one of them." } as const;
