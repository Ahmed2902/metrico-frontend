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
export type Cohort = { cohort: string; customers: number; months: CohortMonth[] };
export type BreakdownGroup = { key: string; label: string; customers: number; repeatRate: number | null; revenuePerCustomer: number | null; contributionPerCustomer: number | null; revenue: Sum; contribution: Sum };
export type Breakdown = { groups: BreakdownGroup[]; otherGroups: number };
export type IdentityState = "CAPTURED" | "PARTIAL" | "NOT_CAPTURED";
export type CustomersDataQuality = { code: string; severity: "INFO" | "WARNING"; message: string; count?: number };

export type CustomersResponse = {
  contractVersion: number;
  range: { from: string; to: string; timezone: string };
  currency: string;
  identity: { state: IdentityState; orders: number; ordersWithCustomer: number; guestOrders: number; customersSeen: number };
  basis: { newOrReturning: string; revenue: string; contribution: string; revenueTiming: string };
  courier: { connected: boolean; mode: "NO_COURIER" | "COURIER_CONNECTED_OUTCOMES_PENDING"; note: string };
  period: PeriodMetrics;
  previous: PeriodMetrics | null;
  cohorts: { maxMonths: number; firstCohort: string; items: Cohort[]; customersLeftOut: number };
  breakdowns: { channel: Breakdown; firstProduct: Breakdown };
  dataQuality: CustomersDataQuality[];
};

export type CustomersQuery = { from?: string; to?: string; days?: number; compare?: boolean };

export function getCustomers(storeId: string, query: CustomersQuery = {}) {
  const q = new URLSearchParams();
  if (query.from && query.to) { q.set("from", query.from); q.set("to", query.to); } else if (query.days) q.set("days", String(query.days));
  if (query.compare !== undefined) q.set("compare", String(query.compare));
  const s = q.toString();
  return api<CustomersResponse>(`/v1/stores/${storeId}/customers${s ? `?${s}` : ""}`);
}
