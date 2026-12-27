"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Card, DataTable, EmptyState, ProductCell, type Column } from "@/shared/design-system";
import { MARGIN_DEFINITION, MARGIN_SORTS, SORT_LABEL, arrange, marginOf, marginText, type MarginFilter, type MarginSort } from "../product-margin.model";
import { NOTHING_DELIVERED, nothingDelivered } from "../product-delivery.model";
import { amountText, contributionReason, returnRateText, type Amount, type PerformanceRow } from "../product-performance.model";
import { DeliveredNote, DeliveryUnits } from "./DeliveredBasis";
import { reasonText } from "../unknown-reason";

const SET_COST_HREF = "/app/settings?tab=costs";

export function Figure({ amount, currency, addCost }: { amount: Amount; currency: string; addCost?: boolean }) {
  if (amount.kind === "unknown") return <span><span className="mx-unknown" data-value-state="unknown">Unknown</span>{addCost ? <> <Link className="mx-card-link" href={SET_COST_HREF}>Add cost</Link></> : null}</span>;
  return <span data-value-state={amount.kind}>{amountText(amount, currency)}{amount.kind === "partial" && addCost ? <> <Link className="mx-card-link" href={SET_COST_HREF}>Add cost</Link></> : null}</span>;
}

function whyMargin(r: PerformanceRow) {
  const reason = contributionReason(r);
  if (reason === "MISSING_COST") return <>Some units have no cost. <Link className="mx-card-link" href={SET_COST_HREF}>Add the product cost</Link></>;
  return reasonText(reason, r.unknownRevenueLines) ?? (nothingDelivered(r.delivery) ? `${NOTHING_DELIVERED}.` : "No revenue in this range.");
}

/* The product list with a margin column: sort by contribution, margin, revenue or units, filter to margin known, unknown or under a percent, a lowest-margin
   shortcut, and the products whose margin is Unknown grouped apart with the reason. Used for real data and for the demo data (both are rows of the same shape). */
export function MarginTable({ rows, currency, onOpen }: { rows: PerformanceRow[]; currency: string; onOpen: (productId: string) => void }) {
  const [sort, setSort] = useState<MarginSort>("contribution");
  const [filter, setFilter] = useState<MarginFilter>({ kind: "all" });
  const [belowText, setBelowText] = useState("30");
  const columns: Column<PerformanceRow>[] = [
    { key: "t", header: "Product", render: (r) => (r.linked ? <button type="button" className="mx-link-button" aria-label={`Open ${r.title}`} onClick={() => onOpen(r.productId!)}><ProductCell productId={r.productId} title={r.title} /></button> : <ProductCell title={r.title} sub="Not linked to a product" />) },
    { key: "n", header: "Net revenue", align: "end", render: (r) => <Figure amount={r.revenue} currency={r.currency ?? currency} /> },
    { key: "u", header: "Units sold", align: "end", render: (r) => <span>{r.unitsSold.toLocaleString("en-US")}{r.unitsRefunded > 0 ? <span className="mx-note"> · {r.unitsRefunded.toLocaleString("en-US")} refunded</span> : null}<DeliveryUnits delivery={r.delivery} /></span> },
    { key: "c", header: "Cost of goods", align: "end", render: (r) => <Figure amount={r.cogs} currency={r.currency ?? currency} addCost /> },
    { key: "k", header: "Contribution before ads", align: "end", render: (r) => <Figure amount={r.contribution} currency={r.currency ?? currency} /> },
    { key: "m", header: "Margin", align: "end", render: (r) => { const m = marginOf(r); return m === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : <span data-testid={`margin-${r.key}`}>{marginText(m)}</span>; } },
    { key: "r", header: "Refund rate", align: "end", render: (r) => returnRateText(r.returnRate) },
  ];
  const view = arrange(rows, sort, filter);
  const below = Number(belowText);
  const lowest = () => { setSort("margin_low"); setFilter({ kind: "known" }); };
  const unknownCols: Column<PerformanceRow>[] = [
    columns[0]!, columns[1]!, columns[3]!, columns[4]!,
    { key: "why", header: "Why the margin is Unknown", render: (r) => <span className="mx-note">{r.mixedCurrencies ? "Orders in more than one currency." : whyMargin(r)}</span> },
  ];

  return (
    <>
            <div className="mx-row" role="group" aria-label="Margin controls" data-testid="margin-controls">
        <label className="mx-filter-field"><span>Sort by</span>
          <select aria-label="Sort products" value={sort} onChange={(e) => setSort(e.target.value as MarginSort)}>{MARGIN_SORTS.map((k) => <option key={k} value={k}>{SORT_LABEL[k]}</option>)}</select>
        </label>
        <label className="mx-filter-field"><span>Show</span>
          <select aria-label="Filter products" value={filter.kind} onChange={(e) => setFilter(e.target.value === "below" ? { kind: "below", belowPct: Number.isFinite(below) ? below : 0 } : { kind: e.target.value as MarginFilter["kind"] })}>
            <option value="all">All products</option><option value="known">Margin known</option><option value="unknown">Margin unknown</option><option value="below">Margin under…</option>
          </select>
        </label>
        {filter.kind === "below" ? <label className="mx-filter-field"><span>Percent</span><input type="number" aria-label="Margin under percent" min={0} max={100} value={belowText} onChange={(e) => { setBelowText(e.target.value); const n = Number(e.target.value); setFilter({ kind: "below", belowPct: Number.isFinite(n) ? n : 0 }); }} /></label> : null}
        <Button variant="ghost" onClick={lowest} data-testid="lowest-margin">Lowest margin first</Button>
      </div>
      <p className="mx-note" style={{ margin: 0 }} data-testid="margin-definition">{MARGIN_DEFINITION}</p>
      <DeliveredNote basis={rows.some((r) => r.delivery) ? "DELIVERED" : null} />
      <Card title="Product performance" padded={false} money>
        <div data-testid="margin-known">
          <DataTable caption="Product performance" rows={view.known} rowKey={(r) => r.key} columns={columns} empty={<EmptyState title={filter.kind === "all" && view.unknown.length === 0 ? "No products sold in this range" : "No product with a known margin matches"} description={filter.kind === "all" && view.unknown.length === 0 ? "Products appear here once they have orders in the date range." : "Change the filter, or add the missing product costs so more margins are known."} />} />
        </div>
      </Card>
      {view.unknown.length ? (
        <Card title="Margin unknown" padded={false} money>
          <p className="mx-note" style={{ margin: 0, padding: "var(--mx-space-3) var(--mx-space-4)" }} data-testid="margin-unknown-note">These products are kept apart: a margin cannot be worked out until every unit has a cost, and an unknown margin is never counted as 0%.</p>
          <div data-testid="margin-unknown"><DataTable caption="Products with an unknown margin" rows={view.unknown} rowKey={(r) => r.key} columns={unknownCols} /></div>
        </Card>
      ) : null}
    </>
  );
}
