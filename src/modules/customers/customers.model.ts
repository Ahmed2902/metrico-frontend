import { guardMoney } from "@/shared/lib/money-access";
import type { Cohort, CohortMonth, CustomersResponse, CustomersSummary, PeriodMetrics, Sum } from "./customers.api";

/* Showing the Customers numbers honestly: Unknown is never 0, a partial sum shows what is known as "at least". Pure functions. */

const num = (n: number, d = 0) => n.toLocaleString("en-US", { maximumFractionDigits: d });
export const money = guardMoney((n: number, currency: string) => `${currency} ${Math.abs(n) < 100 ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : num(n)}`);
export const percent = (fraction: number) => `${num(fraction * 100, 1)}%`;

/** A sum as text. KNOWN shows the amount; PARTIAL and UNKNOWN show Unknown, with the known part when there is one. */
export function describeSum(sum: Sum, currency: string): { text: string; known: boolean; atLeast: string | null; coverage: string | null } {
  const coverage = sum.coverage.total > 0 ? `${sum.coverage.known} of ${sum.coverage.total} orders known` : null;
  if (sum.state === "KNOWN" && sum.amount !== null) return { text: money(sum.amount, currency), known: true, atLeast: null, coverage: null };
  return { text: "Unknown", known: false, atLeast: sum.knownAmount > 0 ? `At least ${money(sum.knownAmount, currency)}` : null, coverage };
}

/** A per-customer value: null means Unknown. */
export const describePer = (value: number | null, currency: string) => (value === null ? "Unknown" : money(value, currency));

/** Change against the period it is compared with, or null when either side is missing or the earlier value is 0. */
export function changeText(current: number | null, previous: number | null, kind: "count" | "points", against = "previous period"): { text: string; direction: "up" | "down" | "flat" } | null {
  if (current === null || previous === null) return null;
  if (kind === "points") {
    const diff = (current - previous) * 100;
    if (Math.abs(diff) < 0.05) return { text: `no change vs ${against}`, direction: "flat" };
    return { text: `${num(Math.abs(diff), 1)} points vs ${against}`, direction: diff > 0 ? "up" : "down" };
  }
  if (previous === 0) return null;
  const pct = ((current - previous) / previous) * 100;
  if (Math.abs(pct) < 0.05) return { text: `no change vs ${against}`, direction: "flat" };
  return { text: `${num(Math.abs(pct), 1)}% vs ${against}`, direction: pct > 0 ? "up" : "down" };
}

/** The same answer with nothing to compare it with: no earlier values, no changes, no earlier days on the charts. Nothing is worked out again. */
export function withoutPreviousCustomers(d: CustomersResponse): CustomersResponse {
  const { summary } = d;
  if (!summary) return { ...d, previous: null };
  const figures = Object.fromEntries(Object.entries(summary).map(([key, f]) => [key, f && typeof f === "object" && "change" in f ? { ...f, previous: null, change: null } : f])) as CustomersSummary;
  return { ...d, previous: null, summary: { ...figures, repeatSplit: { ...summary.repeatSplit, previous: null }, series: { ...summary.series, previous: [] } } };
}

/** Orders by newness. New and returning orders work even when customer identity is not collected. */
export const orderSplit = (p: PeriodMetrics) => ({ new: p.newOrders, returning: p.returningOrders, unknown: p.unknownOrders });

export type CohortMeasure = "retention" | "revenue" | "contribution";
/** The value shown in one cohort cell, or null when the month has not been reached or the value is Unknown. */
export function cohortCell(month: CohortMonth, measure: CohortMeasure): { reached: boolean; value: number | null } {
  if (!month.reached) return { reached: false, value: null };
  return { reached: true, value: measure === "retention" ? month.retention : measure === "revenue" ? month.revenuePerCustomer : month.contributionPerCustomer };
}

/** Heat for a cell, 0 to 1. Retention is already a fraction; money is scaled to the largest value in the same row. */
export function cohortHeat(cohort: Cohort, month: CohortMonth, measure: CohortMeasure): number {
  const { value } = cohortCell(month, measure);
  if (value === null) return 0;
  if (measure === "retention") return Math.max(0, Math.min(1, value));
  const max = Math.max(0, ...cohort.months.map((m) => cohortCell(m, measure).value ?? 0));
  return max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
}

/** Retention averaged over the cohorts that have reached each month. A month no cohort has reached is null (not 0). */
export function averageRetention(cohorts: Cohort[], maxMonths: number): (number | null)[] {
  return Array.from({ length: maxMonths + 1 }, (_, k) => {
    const vals = cohorts.map((c) => c.months.find((m) => m.month === k)).filter((m): m is CohortMonth => !!m && m.reached && m.retention !== null).map((m) => m.retention as number);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  });
}

export const monthLabel = (cohort: string) => new Date(`${cohort}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
