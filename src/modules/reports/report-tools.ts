/* Pure helpers for the Reports screen: CSV export, share links and schedule validation. */
import type { ReportItem, ScheduleRow } from "@/modules/demo-data/types";

const csvCell = (value: string | number) => {
  const text = String(value);
  // Quote cells that hold a comma, quote or newline; neutralise spreadsheet formulas.
  const safe = /^[=+\-@]/.test(text) && Number.isNaN(Number(text)) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Aggregate-only CSV for one report. No customer rows, ever. */
export function reportCsv(report: ReportItem): string {
  const revenue = "value" in report.revenue && typeof report.revenue.value === "number" ? report.revenue.value : "Unknown";
  const basis = report.revenue.kind === "courier-confirmed" ? "Courier-confirmed" : report.revenue.kind === "assumed" ? "Assumed" : "";
  const rows: (string | number)[][] = [
    ["Report", report.name],
    ["Period", `${report.period.from} to ${report.period.to}`],
    ["Completeness", report.completeness],
    ["Version", report.versions.at(-1)?.version ?? 1],
    [],
    ["Measure", "Value", "Basis"],
    ["Revenue (EGP)", revenue, basis],
    ["Orders", report.orders, "Shopify"],
    ["Ad spend (EGP)", report.adSpend, "Ad platforms"],
  ];
  return rows.map((r) => r.map(csvCell).join(",")).join("\n");
}

export function shareToken(reportId: string, seed: number): string {
  let h = seed >>> 0;
  for (const ch of reportId) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  return h.toString(36).padStart(7, "0") + (seed % 1296).toString(36).padStart(2, "0");
}
export const shareUrl = (token: string) => `https://app.metrico.live/r/${token}`;

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
export function parseRecipients(text: string): { emails: string[]; invalid: string[] } {
  const parts = text.split(/[,;\n]/).map((p) => p.trim()).filter(Boolean);
  return { emails: parts.filter((p) => EMAIL.test(p)), invalid: parts.filter((p) => !EMAIL.test(p)) };
}

export function validateSchedule(input: { name: string; recipients: string; frequency: ScheduleRow["frequency"]; day: number; hour: number }): string[] {
  const errors: string[] = [];
  if (!input.name.trim()) errors.push("Give the schedule a name.");
  const { emails, invalid } = parseRecipients(input.recipients);
  if (emails.length === 0) errors.push("Add at least one recipient email.");
  if (invalid.length) errors.push(`Not an email address: ${invalid.join(", ")}.`);
  if (!Number.isInteger(input.hour) || input.hour < 0 || input.hour > 23) errors.push("Choose an hour from 0 to 23.");
  if (input.frequency === "weekly" && !(Number.isInteger(input.day) && input.day >= 0 && input.day <= 6)) errors.push("Choose a weekday.");
  if (input.frequency === "monthly" && !(Number.isInteger(input.day) && input.day >= 1 && input.day <= 28)) errors.push("Choose a day of the month from 1 to 28.");
  return errors;
}
