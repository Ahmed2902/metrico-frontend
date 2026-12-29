import type { Completeness, LinkStatus, Missing, ReportItem, Source, SourceState } from "./report-snapshots.api";

/* Words and checks for report snapshots and their links. Pure functions. A section that was not made is "Not included: <reason>", never 0. */

export const TYPE_LABEL: Record<string, string> = { MONEY_SUMMARY: "Money summary", DELIVERY_SUMMARY: "Delivery summary", DAILY_BRIEF: "Daily brief", WEEKLY_REVIEW: "Weekly review", MONTHLY_REVIEW: "Monthly review", WEEKLY_BUSINESS_REVIEW: "Weekly business review", PROFIT_AND_LOSS: "Profit and loss", MONTH_END_PACK: "Month-end pack", ADS_REPORT: "Ads report", STOCK_REPORT: "Stock and reorder", PRODUCT_REPORT: "Product profit", CUSTOMER_REPORT: "Customers" };
export const TYPE_HELP: Record<string, string> = { WEEKLY_REVIEW: "The week (Sunday to Saturday) against the one before, products to watch, goals and decisions.", MONTHLY_REVIEW: "The month against the one before, with goals and decisions.", DAILY_BRIEF: "Yesterday at a glance, with what to watch.", MONEY_SUMMARY: "Revenue and orders for a period.", DELIVERY_SUMMARY: "Fulfilment and, with a courier, delivery outcomes.", WEEKLY_BUSINESS_REVIEW: "Money, delivery and data quality in one report.", PROFIT_AND_LOSS: "One finished month from gross sales to net profit, kept as it was on the day it was made.",
  MONTH_END_PACK: "One finished month for your accountant: the profit and loss, every cost of the month, and what is still owed.", ADS_REPORT: "What each ad channel and campaign cost and brought in.", STOCK_REPORT: "The stock at the moment the report is made, and what to order next.", PRODUCT_REPORT: "What each product sold and what you kept of it.", CUSTOMER_REPORT: "New and returning customers of the period." };
/** The headings that ready-made reports and the list of types stand under, by the names the server gives them. */
export const REPORT_GROUPS: { id: string; label: string; types: string[] }[] = [
  { id: "BUSINESS", label: "Your business", types: ["DAILY_BRIEF", "WEEKLY_REVIEW", "MONTHLY_REVIEW", "WEEKLY_BUSINESS_REVIEW"] },
  { id: "MONEY", label: "Money", types: ["MONEY_SUMMARY", "PROFIT_AND_LOSS", "MONTH_END_PACK"] },
  { id: "ADS", label: "Ads", types: ["ADS_REPORT"] },
  { id: "STOCK_AND_PRODUCTS", label: "Stock and products", types: ["STOCK_REPORT", "PRODUCT_REPORT"] },
  { id: "CUSTOMERS", label: "Customers", types: ["CUSTOMER_REPORT"] },
  { id: "DELIVERY", label: "Delivery", types: ["DELIVERY_SUMMARY"] },
];
export const typeLabel = (t: string) => TYPE_LABEL[t] ?? t.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
export const SECTION_LABEL: Record<string, string> = { money: "What you kept", commerce: "Orders placed", fulfilment: "Fulfilment in Shopify", courierOutcomes: "Delivery by the courier", dataQuality: "Data quality", profitAndLoss: "Profit and loss", adsReport: "Ads", stockReport: "Stock and reorder", productReport: "Product profit", customerReport: "Customers", monthCosts: "Costs and expenses", owedMoney: "Who owes what" };
export const sectionLabel = (s: string) => SECTION_LABEL[s] ?? s;
export const SECTION_ORDER = ["money", "commerce", "fulfilment", "courierOutcomes", "dataQuality", "adsReport", "stockReport", "productReport", "customerReport", "profitAndLoss", "monthCosts", "owedMoney"] as const;

export const SOURCE_LABEL: Record<string, string> = { SHOPIFY: "Shopify", META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads", COURIER: "Courier" };
export const sourceLabel = (s: string) => SOURCE_LABEL[s] ?? s;
export const SOURCE_STATE: Record<SourceState, { text: string; tone: "success" | "warning" | "neutral" | "danger" }> = {
  READY: { text: "Up to date", tone: "success" }, STALE: { text: "Out of date", tone: "warning" }, NOT_CONNECTED: { text: "Not connected", tone: "neutral" }, NEVER_SYNCED: { text: "Never synced", tone: "warning" }, NEEDS_ATTENTION: { text: "Needs attention", tone: "danger" },
};
export const COMPLETENESS: Record<Completeness | "BLOCKED", { text: string; tone: "success" | "warning" | "danger" }> = { COMPLETE: { text: "Complete", tone: "success" }, PARTIAL: { text: "Partial", tone: "warning" }, BLOCKED: { text: "Cannot be made yet", tone: "danger" } };
export const SEVERITY_TEXT = { WITHHELD: "Left out", DISCLOSED: "Included, with a caveat" } as const;

/** Why a section is not in the report, from `missing`. Null when it is there or nothing says why. */
export const notIncludedReason = (missing: Pick<Missing, "section" | "reason" | "severity">[], section: string) => missing.find((m) => m.section === section && m.severity === "WITHHELD")?.reason ?? null;
/** Sections the type was meant to have, in a fixed order, split into present and withheld. */
export function sectionStatus(content: Record<string, unknown>, missing: Pick<Missing, "section" | "reason" | "severity">[]) {
  const names = [...new Set([...SECTION_ORDER.filter((s) => s in content || missing.some((m) => m.section === s)), ...Object.keys(content), ...missing.map((m) => m.section)])];
  return names.map((name) => ({ name, present: content[name] !== undefined && content[name] !== null, reason: notIncludedReason(missing, name) }));
}

/** The day of a date or a time, as "Jan 1, 2027". */
export const dateText = (iso: string) => periodText({ from: iso, to: iso });
/** "Nov 23 to 29, 2026", "Dec 29, 2025 to Jan 4, 2026", or "November 2026" for a whole month. */
export function periodText(p: { from: string; to: string }): string {
  // A delivery sends its days with a time.
  const from = p.from.slice(0, 10), to = p.to.slice(0, 10);
  const at = (d: string) => new Date(`${d}T00:00:00Z`), word = (d: string, o: Intl.DateTimeFormatOptions) => at(d).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
  if (Number.isNaN(at(from).getTime()) || Number.isNaN(at(to).getTime())) return `${from} to ${to}`;
  const full = (d: string) => word(d, { month: "short", day: "numeric", year: "numeric" }), sameYear = from.slice(0, 4) === to.slice(0, 4), sameMonth = from.slice(0, 7) === to.slice(0, 7);
  if (from === to) return full(from);
  if (sameMonth && from.endsWith("-01") && new Date(at(to).getTime() + 86_400_000).getUTCDate() === 1) return word(from, { month: "long", year: "numeric" });
  return sameMonth ? `${word(from, { month: "short", day: "numeric" })} to ${Number(to.slice(8))}, ${to.slice(0, 4)}` : `${sameYear ? word(from, { month: "short", day: "numeric" }) : full(from)} to ${full(to)}`;
}
export const versionText = (r: Pick<ReportItem, "version" | "correctionReason">) => (r.version === 1 ? "Version 1" : `Version ${r.version}${r.correctionReason ? `, corrected: ${r.correctionReason}` : ""}`);

/** Of one whole month that is over, and sent every month. They hold the profit and loss, so they need its switch. */
export const isMonthReport = (type: string) => type === "PROFIT_AND_LOSS" || type === "MONTH_END_PACK";

/** Completed days only: the latest day a report can end on is yesterday. Defaults to the last full week. */
export function defaultPeriod(today: string): { from: string; to: string } {
  const d = (n: number) => { const x = new Date(`${today}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  return { from: d(-7), to: d(-1) };
}
export function validatePeriod(from: string, to: string, today: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return "Choose a start and an end date.";
  if (from > to) return "The period starts after it ends.";
  const yesterday = new Date(`${today}T12:00:00Z`); yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  if (to > yesterday.toISOString().slice(0, 10)) return "A report covers completed days only. Choose an end date before today.";
  if ((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 + 1 > 366) return "A report covers at most 366 days.";
  return null;
}
export const readinessNote = (c: Completeness | "BLOCKED") => (c === "COMPLETE" ? "Everything this report needs is ready." : c === "PARTIAL" ? "Some sections are left out or carry a caveat. They are listed below." : "Nothing can be made yet: every section is missing a source it needs.");

export const REASONS_BY_CODE: Record<string, string> = {
  REPORT_PERIOD_INVALID: "The period starts after it ends.", REPORT_PERIOD_NOT_COMPLETE: "A report covers completed days only. Choose an end date before today.", REPORT_PERIOD_TOO_LONG: "A report covers at most 366 days.",
  REPORT_BLOCKED: "This report cannot be made yet: every section is missing a source it needs.", REPORT_TYPE_UNKNOWN: "This report type is not available.",
};

export const LINK_STATUS: Record<LinkStatus, { text: string; tone: "success" | "neutral" | "warning" }> = { ACTIVE: { text: "Active", tone: "success" }, EXPIRED: { text: "Expired", tone: "neutral" }, REVOKED: { text: "Revoked", tone: "warning" } };
export const EXPIRY_CHOICES: { value: string; label: string }[] = [{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "90", label: "90 days" }, { value: "never", label: "Never expires" }];
/** The body for a new link from the picker. */
export const linkBody = (reportId: string, choice: string) => (choice === "never" ? { reportId, neverExpires: true } : { reportId, expiresInDays: Number(choice) });
export const expiryText = (l: { expiresAt: string | null }) => (l.expiresAt ? `Expires ${dateText(l.expiresAt)}` : "Never expires");
export const viewsText = (l: { viewCount: number; lastViewedAt: string | null }) => `${l.viewCount.toLocaleString("en-US")} ${l.viewCount === 1 ? "view" : "views"}`;
export const COPY_ONCE = "Copy this link now. For security it is shown only once and cannot be shown again. If you lose it, revoke it and make a new one.";
export const hasSource = (sources: Pick<Source, "source">[], s: string) => sources.some((x) => x.source === s);
