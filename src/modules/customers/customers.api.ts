import { api } from "@/shared/lib/api";

/* Customers (backend AHM-187/188): GET /v1/stores/:storeId/customers?from=&to=&compare=
   Aggregates only: no customer is ever identified (no names, emails, phones or ids).
   Every money sum is { amount | null, knownAmount, state, coverage }. amount is null unless every input is known:
   show Unknown (or "at least" the known part), never 0. A cohort month that has not been reached has null values: show a dash. */

export type ValueState = "KNOWN" | "PARTIAL" | "UNKNOWN";
export type Sum = { amount: number | null; knownAmount: number; state: ValueState; coverage: { known: number; total: number } };

export type PeriodMetrics = {
  range: { from: string; to: string };
  orders: number; guestOrders: number; newOrders: number; returningOrders: number; unknownOrders: number;
  customers: number; newCustomers: number; returningCustomers: number; unknownCustomers: number;
  repeatRate: number | null; ordersPerCustomer: number | null;
  netRevenue: { total: Sum; new: Sum; returning: Sum; unknown: Sum };
  aov: { new: number | null; returning: number | null };
  daysToSecondOrder: { average: number | null; customers: number };
};

export type CohortMonth = { month: number; reached: boolean; complete: boolean; retention: number | null; revenuePerCustomer: number | null; contributionPerCustomer: number | null; revenue: Sum | null; contribution: Sum | null };
export type Cohort = { cohort: string; customers: number; months: CohortMonth[]; /** Customers who bought again, and their share of the cohort (0 to 1). */ boughtAgain?: { customers: number | null; share: number | null } };
export type BreakdownGroup = { /** Null: the first product could not be decided, and `reason` says why. */ key: string | null; reason?: string | null; label: string; customers: number; repeatRate: number | null; revenuePerCustomer: number | null; contributionPerCustomer: number | null; revenue: Sum; contribution: Sum };
export type Breakdown = { groups: BreakdownGroup[]; otherGroups: number };
export type IdentityState = "CAPTURED" | "PARTIAL" | "NOT_CAPTURED";
export type CustomersDataQuality = { code: string; severity: "INFO" | "WARNING"; message: string; count?: number };

/** A summary figure: null is Unknown (shown as a dash), never 0. Money-named keys are null for a role that cannot see money (backend AHM-261, AHM-187). */
export type SummaryFigure = { value: number | null; previous: number | null; change: { absolute: number; percent: number | null } | null };
export type CustomersSummary = {
  customers: SummaryFigure; newCustomers: SummaryFigure; salesPerCustomer: SummaryFigure; ordersPerCustomer: SummaryFigure; contributionPerCustomer: SummaryFigure; profitPerCustomer: SummaryFigure;
  costPerNewCustomer: SummaryFigure; /** Contribution per customer over cost per new customer. */ costRatio: SummaryFigure; repeatRate: SummaryFigure;
  /** Orders in the period whose contribution is known, out of those with a customer. Absent on an older server. */ contributionCoverage?: { known: number; total: number };
  repeatSplit: { current: RepeatSplit; previous: RepeatSplit | null };
  newSales: SummaryFigure; returningSales: SummaryFigure;
  series: { current: { date: string; newSales: number | null; returningSales: number | null }[]; previous: { date: string; newSales: number | null; returningSales: number | null }[] };
  basis?: Record<string, string>;
};
export type RepeatSplit = { newCustomers: number; returningCustomers: number; unknownCustomers: number; newShare: number | null; returningShare: number | null };

/** Who buys how often (backend): customers by how many times they ordered, and the ones to win back. Null when no customers are captured. Counts only; nobody is listed. */
export type CustomerSegments = {
  customers: number;
  segments: { key: "ONE_TIME" | "REPEAT" | "LOYAL"; customers: number; sharePct: number | null; orders: number; revenue: number | null; ordersWithUnknownRevenue: number }[];
  winBack: { note: string; atRisk: number | null; lapsed: number | null };
};

export type CustomersResponse = {
  /** Present on a newer server; null when no customers are captured. */
  segments?: CustomerSegments | null;
  /** The summary the new Customers layout reads. Absent on an older server. */
  summary?: CustomersSummary;
  contractVersion: number;
  range: { from: string; to: string; timezone: string };
  currency: string;
  identity: { state: IdentityState; orders: number; ordersWithCustomer: number; guestOrders: number; customersSeen: number; /** Why customers are missing, when they are (backend): what happened and what to do. */ why?: { cause: string; message: string; nextStep: string } | null };
  basis: { newOrReturning: string; revenue: string; contribution: string; revenueTiming: string };
  courier: { connected: boolean; mode: "NO_COURIER" | "COURIER_CONNECTED_OUTCOMES_PENDING" | "COURIER_CONFIRMED"; note: string };
  period: PeriodMetrics;
  previous: PeriodMetrics | null;
  cohorts: { maxMonths: number; firstCohort: string; items: Cohort[]; customersLeftOut: number };
  breakdowns: { channel: Breakdown; firstProduct: Breakdown };
  dataQuality: CustomersDataQuality[];
};

export type CustomersQuery = { from?: string; to?: string; days?: number; compare?: boolean; compareWith?: "year" };

/* A role that may not see money is sent null in place of each money block. Each becomes an unknown amount in its own shape, so the counts and rates on the page still show. */
const NO_SUM: Sum = { amount: null, knownAmount: 0, state: "UNKNOWN", coverage: { known: 0, total: 0 } };
const NO_FIGURE: SummaryFigure = { value: null, previous: null, change: null };
const MONEY_FIGURES = ["salesPerCustomer", "contributionPerCustomer", "profitPerCustomer", "costPerNewCustomer", "costRatio", "newSales", "returningSales"] as const;
const periodShape = (p: PeriodMetrics): PeriodMetrics => ({ ...p, netRevenue: p.netRevenue ?? { total: NO_SUM, new: NO_SUM, returning: NO_SUM, unknown: NO_SUM }, aov: p.aov ?? { new: null, returning: null } });
const breakdownShape = (b: Breakdown): Breakdown => ({ ...b, groups: b.groups.map((g) => ({ ...g, revenue: g.revenue ?? NO_SUM, contribution: g.contribution ?? NO_SUM })) });
export function customersShape(r: CustomersResponse): CustomersResponse {
  // The demo answer may hold the segments only.
  if (!r.period || !r.breakdowns) return r;
  const summary = r.summary && { ...r.summary, ...Object.fromEntries(MONEY_FIGURES.map((k) => [k, r.summary![k] ?? NO_FIGURE])) };
  return { ...r, summary, period: periodShape(r.period), previous: r.previous && periodShape(r.previous), breakdowns: { channel: breakdownShape(r.breakdowns.channel), firstProduct: breakdownShape(r.breakdowns.firstProduct) } };
}

export function getCustomers(storeId: string, query: CustomersQuery = {}, options: { serverDemo?: boolean } = {}) {
  const q = new URLSearchParams();
  if (query.from && query.to) { q.set("from", query.from); q.set("to", query.to); } else if (query.days) q.set("days", String(query.days));
  if (query.compare !== undefined) q.set("compare", String(query.compare));
  if (query.compareWith) q.set("compareWith", query.compareWith);
  const s = q.toString();
  return api<CustomersResponse>(`/v1/stores/${storeId}/customers${s ? `?${s}` : ""}`, {}, options).then(customersShape);
}
