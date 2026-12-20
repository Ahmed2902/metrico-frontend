import { revenueOf, adSpendOf, recognised } from "./aggregate";
import type { DataQualityGap, Range, ReportItem, SavedView, ScheduleRow } from "./types";
import { addDays, type DemoWorld } from "./world";

const range = (w: DemoWorld, days: number, endOffset = 0): Range => ({ from: addDays(w.today, -(days - 1) - endOffset), to: addDays(w.today, -endOffset) });

export function buildLibrary(w: DemoWorld): ReportItem[] {
  const bosta = w.scenario === "bosta";
  const mk = (id: string, name: string, r: Range, extra: Partial<ReportItem> = {}): ReportItem => ({
    id, name, period: r, createdAt: `${addDays(r.to, 1)}T08:00:00Z`,
    revenue: { kind: bosta ? "courier-confirmed" : "assumed", value: revenueOf(w, r) },
    orders: recognised(w, r).length, adSpend: adSpendOf(w, r),
    completeness: "complete", versions: [{ version: 1, date: addDays(r.to, 1), note: "Original snapshot" }],
    ...extra,
  });
  const lastMonth = range(w, 30, 30);
  const lastWeek = range(w, 7, 7);
  return [
    mk("rep-weekly", "Weekly performance", lastWeek),
    mk("rep-monthly", "Monthly business review", lastMonth, {
      versions: [{ version: 1, date: addDays(lastMonth.to, 1), note: "Original snapshot" }, { version: 2, date: addDays(lastMonth.to, 6), note: "Refunds corrected after a late Shopify update" }],
    }),
    mk("rep-ads", "Ad spend by channel", range(w, 30), { completeness: "partial", completenessNote: "TikTok data is more than 26 hours old" }),
    mk("rep-margins", "Product margins", range(w, 90), { completeness: "estimated", completenessNote: "One product has no cost, so its margin is Estimated" }),
    mk("rep-delivery", bosta ? "Delivery outcomes" : "Revenue (assumed delivered)", range(w, 30, 7), bosta ? {} : { completeness: "estimated", completenessNote: "Delivery is assumed: no courier is connected" }),
  ];
}

export function buildSavedViews(w: DemoWorld): SavedView[] {
  return [
    { id: "sv-1", name: "Ads last 30 days, Meta only", scope: "personal", href: "/app/ads?days=30&provider=META", owner: "You" },
    { id: "sv-2", name: "Products running low", scope: "team", href: "/app/business?tab=products&view=inventory", owner: "Analyst" },
    { id: "sv-3", name: w.scenario === "bosta" ? "Refusals this month" : "COD orders this month", scope: "team", href: "/app/orders?days=30", owner: "Owner" },
    { id: "sv-4", name: "Profit with 90-day comparison", scope: "personal", href: "/app/money?days=90&compare=year", owner: "You" },
  ];
}

export type Frequency = "daily" | "weekly" | "monthly";
/** Next send after `today` in the store's calendar. Weekly uses weekday 0 (Sunday) to 6; monthly uses day of month 1 to 28. */
export function nextSend(frequency: Frequency, day: number, hour: number, today: string, nowHour = 0): { date: string; hour: number } {
  const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
  const dom = (d: string) => Number(d.slice(8, 10));
  const matches = (d: string) => (frequency === "daily" ? true : frequency === "weekly" ? dow(d) === day : dom(d) === Math.min(28, day));
  let d = today;
  // A send later today still counts; otherwise start tomorrow.
  if (!(matches(today) && hour > nowHour)) d = addDays(today, 1);
  for (let i = 0; i < 62 && !matches(d); i++) d = addDays(d, 1);
  return { date: d, hour };
}

export function buildSchedules(w: DemoWorld): ScheduleRow[] {
  return [
    { id: "sch-1", name: "Monday performance email", reportId: "rep-weekly", recipients: ["owner@example.test", "analyst@example.test"], frequency: "weekly", day: 1, hour: 9, lastResult: { status: "sent", at: addDays(w.today, -3) } },
    { id: "sch-2", name: "Monthly review", reportId: "rep-monthly", recipients: ["owner@example.test"], frequency: "monthly", day: 1, hour: 8, lastResult: { status: "sent", at: addDays(w.today, -20) } },
    { id: "sch-3", name: "Daily ad spend", reportId: "rep-ads", recipients: ["marketing@example.test"], frequency: "daily", day: 0, hour: 7, lastResult: w.scenario === "bosta" ? { status: "failed", at: addDays(w.today, -1), reason: "Recipient mailbox rejected the message" } : { status: "sent", at: addDays(w.today, -1) } },
  ];
}

export function buildDataQuality(w: DemoWorld): DataQualityGap[] {
  const bosta = w.scenario === "bosta";
  const gaps: DataQualityGap[] = [
    { id: "missing-cost", kind: "Missing cost", severity: "high", title: "Silk scarf has no cost", detail: "Its margin and contribution are Unknown, and totals use an Estimated cost.", fixLabel: "Add cost", fixHref: "/app/settings?tab=costs" },
    { id: "unknown-stock", kind: "Unknown values", severity: "medium", title: "Silk scarf has no tracked stock", detail: "Days of cover and stock value are Unknown.", fixLabel: "Open Products", fixHref: "/app/business?tab=products&view=inventory" },
    { id: "fx", kind: "FX unavailable", severity: "low", title: "No exchange rate for AED yet", detail: "Amounts cannot be shown in AED until a rate is available.", fixLabel: "Open Settings", fixHref: "/app/settings" },
  ];
  if (bosta) {
    gaps.push(
      { id: "stale-tiktok", kind: "Stale sync", severity: "medium", title: "TikTok Ads data is more than 26 hours old", detail: "Ad spend for TikTok may be missing the last day.", fixLabel: "Open Connections", fixHref: "/app/integrations" },
      { id: "unmatched", kind: "Unmatched shipments", severity: "medium", title: "3 Bosta shipments match no order", detail: "Their cash to collect is not counted anywhere yet.", fixLabel: "Open Delivery outcomes", fixHref: "/app/orders?tab=delivery" },
    );
  } else {
    gaps.push({ id: "no-courier", kind: "Missing source", severity: "high", title: "No courier connected", detail: "Delivery, refusal and return rates are hidden and revenue is Assumed delivered.", fixLabel: "Connect Bosta", fixHref: "/app/integrations" });
  }
  return gaps;
}
