import type { Metric } from "@/shared/design-system/kit";
import type { CustomersBoard } from "@/modules/demo-data/types";
import { addDays } from "@/shared/filters/shared-filters";
import type { Cohort, CustomersSummary, SummaryFigure } from "./customers.api";

/* The Customers board on real data: the server's own summary (backend AHM-261, AHM-187), read as it comes. A null figure is Unknown. Nothing is added or divided here; the cost ratio is
   the server's costRatio (contribution per customer over cost per new customer), so contribution per customer is shown beside it. */
const metric = (f: SummaryFigure, goodWhen: "up" | "down" = "up", series: Metric["series"] = null): Metric => ({
  value: f.value, knownValue: null, state: f.value === null ? "UNKNOWN" : "MEASURED", previous: f.previous, change: f.change, goodWhen, series, share: null, sources: [], coverage: null,
});
const unknown = (): Metric => metric({ value: null, previous: null, change: null });

type Dates = { from: string; to: string };
type Day = CustomersSummary["series"]["current"][number];
/** Every day of the range in order, so the two lines stand day against day: the server lists only the days that have orders. A day between two of those had none, so 0; before the first and after
    the last (orders still on their way) nothing is drawn. */
function everyDay(days: Day[], range: Dates | null | undefined, key: "newSales" | "returningSales") {
  const last = days.at(-1)?.date;
  if (!range || !last || range.from > range.to) return days.map((p) => ({ date: p.date, value: p[key] }));
  const known = new Map(days.map((p) => [p.date, p[key]])), out: { date: string; value: number | null }[] = [];
  for (let date = range.from; date <= range.to; date = addDays(date, 1)) out.push({ date, value: known.has(date) ? known.get(date)! : date > days[0]!.date && date < last ? 0 : null });
  return out;
}

export function customersBoardFromSummary(s: CustomersSummary, cohorts: Cohort[], ranges: { current?: Dates | null; previous?: Dates | null } = {}): CustomersBoard {
  const pick = (key: "newSales" | "returningSales") => ({ current: everyDay(s.series.current, ranges.current, key), previous: everyDay(s.series.previous, ranges.previous, key) });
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
