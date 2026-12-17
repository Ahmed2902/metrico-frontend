"use client";

import { useEffect, useState } from "react";
import { BarList, Button, Card, EmptyState, KpiTile, PerformanceChart } from "@/shared/design-system";
import { getBusinessPerformance, type BusinessPerformance } from "@/modules/business-performance/business-performance.api";
import { readExpected, stateLabel, stateRows, trendPoints, unknownCaveat } from "@/modules/business-performance/business-performance.model";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { guardMoney } from "@/shared/lib/money-access";
import { formatStoreDate } from "@/shared/lib/store-time";

/* Revenue by state and expected revenue by order date, from the store's own orders. The same layout as the demo store. A state with no orders is
   not drawn, an amount that is missing is Unknown (never 0), and a courier that is not connected leaves revenue Assumed. */

const COLOR: Record<string, string> = { DELIVERED: "var(--mx-chart-3)", ASSUMED: "var(--mx-chart-1)", EXCLUDED: "#98a2b3" };

export function LiveBusinessPerformance({ storeId }: { storeId: string }) {
  const { filters, timeZone } = useSharedFilters();
  const [d, setD] = useState<BusinessPerformance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setD(null); setError(null);
    getBusinessPerformance(storeId, { from: filters.from, to: filters.to })
      .then((r) => { if (!cancelled) setD(r); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load business performance."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);

  if (error) return <EmptyState title="Could not load business performance" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!d) return <EmptyState title="Loading…" />;

  const cur = d.currency;
  const fmt = guardMoney((n: number) => `${cur} ${Math.round(n).toLocaleString("en-US")}`);
  const rows = stateRows(d, fmt).map((r) => ({ ...r, label: stateLabel(r.state, d.stateLabels) }));
  const known = rows.filter((r) => r.money.known && d.revenue.byState[r.state] && r.state !== "UNKNOWN");
  const points = trendPoints(d.series.cohort);
  const expected = readExpected(d.revenue.expected, fmt);
  const caveat = unknownCaveat(d.revenue.expected.unknownAmountOrders);

  return (
    <div className="mx-stack" data-testid="business-performance-live">
      <section aria-label="Orders in this period">
        <div className="mx-grid">
          <KpiTile label="Expected revenue" state={expected.known ? { kind: "number", value: d.revenue.expected.amount } : { kind: "unknown" }} format={fmt} hint={caveat ?? "Net revenue by order date"} />
          <KpiTile label="Orders counted" state={{ kind: "number", value: d.orders.demandEligible }} hint={`${d.orders.total.toLocaleString("en-US")} orders in all`} />
          <KpiTile label="Test orders left out" state={{ kind: "number", value: d.orders.excludedTest }} />
          <KpiTile label="Orders in another currency" state={{ kind: "number", value: d.orders.otherCurrency }} hint="Left out, never converted" />
        </div>
      </section>

      <Card title="Expected revenue by order date" money>
        {points.length < 2 ? <p className="mx-note" style={{ margin: 0 }}>Not enough days in this period to draw a chart.</p> : (
          <>
            <PerformanceChart
              title="Daily"
              dates={points.map((p) => p.date)}
              labels={points.map((p) => formatStoreDate(p.date, timeZone, { month: "short", day: "numeric" }))}
              longLabels={points.map((p) => formatStoreDate(p.date, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
              metrics={[{ key: "expected", label: "Expected revenue", color: "var(--mx-chart-1)", values: points.map((p) => p.amount), format: fmt, note: d.courier?.mode === "COURIER_CONFIRMED" ? "Courier-confirmed where delivered" : "Net revenue per order date, delivery assumed" }]}
            />
            <p className="mx-visually-hidden">{`Net revenue expected per order date from ${formatStoreDate(filters.from, timeZone)} to ${formatStoreDate(filters.to, timeZone)}.`}</p>
          </>
        )}
        {d.courier ? null : <p className="mx-note" style={{ margin: "var(--mx-space-3) 0 0" }}>No courier is connected, so revenue is Assumed from the order date. Connect a courier to see Courier-confirmed revenue.</p>}
      </Card>

      <div className="mx-grid mx-grid-2">
<Card title="Share of revenue by state" money>
        {known.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No revenue to split in this period.</p> : (
          <BarList
            ariaLabel="Revenue by state"
            items={known.map((r) => ({ key: r.state, label: r.label, value: d.revenue.byState[r.state]!.amount, display: r.money.text, sub: `${r.orders.toLocaleString("en-US")} orders`, color: COLOR[r.state] ?? "var(--mx-chart-2)" }))}
          />
        )}
      </Card>

      <Card title="Revenue by state" padded={false} money>
        <div className="mx-table-wrap">
          <table className="mx-table" data-testid="revenue-by-state">
            <caption className="mx-visually-hidden">Revenue by state</caption>
            <thead><tr><th scope="col">State</th><th scope="col" data-align="end">Orders</th><th scope="col" data-align="end">Amount</th><th scope="col">What it means</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.state} data-state={r.state}>
                  <th scope="row">{r.label}</th>
                  <td data-align="end">{r.orders.toLocaleString("en-US")}</td>
                  <td data-align="end">{r.money.known ? r.money.text : <span className="mx-unknown" data-value-state="unknown">Unknown</span>}{r.money.known && r.money.unknownOrders > 0 ? <span className="mx-note"> · {unknownCaveat(r.money.unknownOrders)}</span> : null}</td>
                  <td>{r.help}</td>
                </tr>
              ))}
              {rows.length === 0 ? <tr><td colSpan={4} className="mx-note">No orders in this period.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>

      </div>
    </div>
  );
}
