"use client";

import { useEffect, useState } from "react";
import { BarList, Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { getBusinessPerformance, type BusinessPerformance } from "@/modules/business-performance/business-performance.api";
import { stateLabel, stateRows, unknownCaveat } from "@/modules/business-performance/business-performance.model";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { guardMoney } from "@/shared/lib/money-access";

/* Revenue by state, from the store's own orders. The same layout as the demo store. A state with no orders is
   not drawn, an amount that is missing is Unknown (never 0), and a courier that is not connected leaves revenue Assumed. */

const COLOR: Record<string, string> = { DELIVERED: "var(--mx-chart-3)", ASSUMED: "var(--mx-chart-1)", EXCLUDED: "#98a2b3" };

export function LiveBusinessPerformance({ storeId }: { storeId: string }) {
  const { filters } = useSharedFilters();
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
  if (!d) return <LoadingState />;

  const cur = d.currency;
  const fmt = guardMoney((n: number) => `${cur} ${Math.round(n).toLocaleString("en-US")}`);
  const rows = stateRows(d, fmt).map((r) => ({ ...r, label: stateLabel(r.state, d.stateLabels) }));
  const known = rows.filter((r) => r.money.known && d.revenue.byState[r.state] && r.state !== "UNKNOWN");

  return (
    <div className="mx-stack" data-testid="business-performance-live">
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
      <p className="mx-note" data-testid="orders-counted" style={{ margin: 0 }}>{d.orders.demandEligible.toLocaleString("en-US")} of {d.orders.total.toLocaleString("en-US")} orders are counted.{d.orders.excludedTest > 0 ? ` ${d.orders.excludedTest.toLocaleString("en-US")} test orders are left out.` : ""}{d.orders.otherCurrency > 0 ? ` ${d.orders.otherCurrency.toLocaleString("en-US")} in another currency are left out and never converted.` : ""}</p>
    </div>
  );
}
