"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card, DataTable, EmptyState, KpiTile, ProductCell, type Column } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getProductPerformance, type ProductPerformance } from "../product-performance.api";
import { amountText, money, qualityNotes, returnRateText, rowOf, sharedCurrency, totalsOf, type Amount, type PerformanceRow } from "../product-performance.model";

/* Revenue, cost of goods and contribution for each product, from the same cost and refund model the Money statement uses. Unknown is never 0:
   a product with a unit that has no cost has an Unknown contribution, and a total with an unknown part reads "At least". */

const SET_COST_HREF = "/app/settings?tab=costs";

function Figure({ amount, currency, addCost }: { amount: Amount; currency: string; addCost?: boolean }) {
  if (amount.kind === "unknown") return <span><span className="mx-unknown" data-value-state="unknown">Unknown</span>{addCost ? <> <Link className="mx-card-link" href={SET_COST_HREF}>Add cost</Link></> : null}</span>;
  return <span data-value-state={amount.kind}>{amountText(amount, currency)}{amount.kind === "partial" && addCost ? <> <Link className="mx-card-link" href={SET_COST_HREF}>Add cost</Link></> : null}</span>;
}
const tileState = (a: Amount) => (a.kind === "unknown" ? ({ kind: "unknown" } as const) : ({ kind: "number", value: a.value } as const));

export function LiveProductPerformance({ storeId, currency, onOpen }: { storeId: string; currency: string; onOpen: (productId: string) => void }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<ProductPerformance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getProductPerformance(storeId, { from: filters.from, to: filters.to })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load product performance."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);

  if (error) return <EmptyState title="Could not load product performance" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!data) return <EmptyState title="Loading…" />;

  const rows = data.products.map(rowOf);
  const totals = totalsOf(rows, currency);
  // Totals are in the shared currency; the store's is the fallback for a server that does not send one.
  const totalCur = sharedCurrency(rows, currency) ?? currency;
  const notes = qualityNotes(data, totals);
  const loss = data.returnLoss;
  const lossCur = loss.currency ?? currency;
  const columns: Column<PerformanceRow>[] = [
    { key: "t", header: "Product", render: (r) => (r.linked ? <button type="button" className="mx-link-button" aria-label={`Open ${r.title}`} onClick={() => onOpen(r.productId!)}><ProductCell productId={r.productId} title={r.title} /></button> : <ProductCell title={r.title} sub="Not linked to a product" />) },
    { key: "n", header: "Net revenue", align: "end", render: (r) => <Figure amount={r.revenue} currency={r.currency ?? currency} /> },
    { key: "u", header: "Units sold", align: "end", render: (r) => <span>{r.unitsSold.toLocaleString("en-US")}{r.unitsRefunded > 0 ? <span className="mx-note"> · {r.unitsRefunded.toLocaleString("en-US")} refunded</span> : null}</span> },
    { key: "c", header: "Cost of goods", align: "end", render: (r) => <Figure amount={r.cogs} currency={r.currency ?? currency} addCost /> },
    { key: "k", header: "Contribution before ads", align: "end", render: (r) => <Figure amount={r.contribution} currency={r.currency ?? currency} /> },
    { key: "r", header: "Refund rate", align: "end", render: (r) => returnRateText(r.returnRate) },
  ];

  return (
    <div className="mx-stack" data-testid="product-performance-live">
      <p className="mx-note" style={{ margin: 0 }}>Real data from your store, on the same cost and refund model as the Money statement. Net revenue is after discounts and refunds, before tax and customer-paid shipping.</p>
      <section aria-label="Totals">
        <div className="mx-grid">
          <KpiTile label="Net revenue" state={tileState(totals.revenue)} format={(n) => amountText(totals.revenue.kind === "partial" ? { kind: "partial", value: n } : { kind: "known", value: n }, totalCur)} hint={`${data.orders.toLocaleString("en-US")} orders`} />
          <KpiTile label="Cost of goods" state={tileState(totals.cogs)} format={(n) => amountText(totals.cogs.kind === "partial" ? { kind: "partial", value: n } : { kind: "known", value: n }, totalCur)} hint={totals.unknownCogs > 0 ? `${totals.unknownCogs} of ${rows.length} products have units with no cost` : undefined} />
          <KpiTile label="Contribution before ads" state={tileState(totals.contribution)} format={(n) => money(n, totalCur)} hint={totals.contribution.kind === "unknown" ? "Unknown until every product has a cost" : "Ad spend is on the Ad spend tab"} />
          <KpiTile label="Return loss" state={loss.recognisedTotal === null ? { kind: "unknown" } : { kind: "number", value: loss.recognisedTotal }} format={(n) => money(n, lossCur)} hint={loss.ordersNotInspected > 0 ? `${loss.ordersNotInspected} returned orders not inspected yet` : loss.pendingTotal ? `${money(loss.pendingTotal, lossCur)} more pending` : undefined} />
        </div>
      </section>
      <Card title="Product performance" padded={false} money>
        <DataTable caption="Product performance" rows={rows} rowKey={(r) => r.key} columns={columns} empty={<EmptyState title="No products sold in this range" description="Products appear here once they have orders in the date range." />} />
      </Card>
      {notes.length ? <ul className="mx-plain" aria-label="What these numbers do not cover" data-testid="performance-notes">{notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul> : null}
      <p className="mx-note" style={{ margin: 0 }}>Ad spend mapped to each product is on the Ad spend tab, and shown there with what is not mapped. The refunded-units share counts Shopify refunds; courier-confirmed returns are in Orders.</p>
    </div>
  );
}
