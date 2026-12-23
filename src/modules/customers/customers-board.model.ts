import type { Metric } from "@/shared/design-system/kit";
import type { CustomersBoard } from "@/modules/demo-data/types";
import type { Cohort, CustomersSummary, SummaryFigure } from "./customers.api";

/* The Customers board on real data: the server's own summary (backend AHM-261, AHM-187), read as it comes. A null figure is Unknown. Nothing is added or divided here; the cost ratio is
   the server's costRatio (contribution per customer over cost per new customer), so contribution per customer is shown beside it. */
const metric = (f: SummaryFigure, goodWhen: "up" | "down" = "up", series: Metric["series"] = null): Metric => ({
  value: f.value, knownValue: null, state: f.value === null ? "UNKNOWN" : "MEASURED", previous: f.previous, change: f.change, goodWhen, series, share: null, sources: [], coverage: null,
});
const unknown = (): Metric => metric({ value: null, previous: null, change: null });

export function customersBoardFromSummary(s: CustomersSummary, cohorts: Cohort[]): CustomersBoard {
  const pick = (key: "newSales" | "returningSales") => ({
    current: s.series.current.map((p) => ({ date: p.date, value: p[key] })),
    previous: s.series.previous.map((p) => ({ date: p.date, value: p[key] })),
  });
  const total = (r: { newCustomers: number; returningCustomers: number }) => r.newCustomers + r.returningCustomers;
  const cur = s.repeatSplit.current;
  return {
    value: { contributionPerCustomer: metric(s.contributionPerCustomer), costedOrders: s.contributionCoverage ?? null, profitPerCustomer: metric(s.profitPerCustomer), costPerNewCustomer: metric(s.costPerNewCustomer, "down"), ratio: metric(s.costRatio), coverage: null },
    sales: {
      perCustomer: metric(s.salesPerCustomer), ordersPerCustomer: metric(s.ordersPerCustomer),
      repeat: total(cur) > 0 ? [
        { key: "new", label: "New customers", customers: cur.newCustomers, share: cur.newShare === null ? 0 : Math.round(cur.newShare * 1000) / 10 },
        { key: "returning", label: "Returning customers", customers: cur.returningCustomers, share: cur.returningShare === null ? 0 : Math.round(cur.returningShare * 1000) / 10 },
      ] : [],
    },
    newVsReturning: { firstTime: metric(s.newCustomers), newSales: metric(s.newSales, "up", pick("newSales")), returningSales: metric(s.returningSales, "up", pick("returningSales")) },
    cohorts: cohorts.filter((c) => c.boughtAgain).map((c) => ({
      cohort: c.cohort, size: c.customers,
      boughtAgain: c.boughtAgain!.share === null ? unknown() : metric({ value: Math.round(c.boughtAgain!.share * 1000) / 10, previous: null, change: null }),
    })),
  };
}
