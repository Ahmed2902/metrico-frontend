"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState, KpiTile, LoadingState } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getProductPerformance, type ProductPerformance } from "../product-performance.api";
import { MarginTable } from "./MarginTable";
import { LiveDiscounts, LiveProductsExplorer } from "./LiveProductsBoard";
import { LiveProductsSummary } from "./LiveProductsSummary";
import { amountText, money, qualityNotes, rowOf, sharedCurrency, contributionHint, totalsFor, type Amount } from "../product-performance.model";
import { reasonText } from "../unknown-reason";

/* Revenue, cost of goods and contribution for each product, from the same cost and refund model the Money statement uses. Unknown is never 0:
   a product with a unit that has no cost has an Unknown contribution, and a total with an unknown part reads "At least". */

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
  if (!data) return <LoadingState />;

  const rows = data.products.map(rowOf);
  const totals = totalsFor(data, rows, currency);
  // Totals are in the shared currency; the store's is the fallback for a server that does not send one.
  const totalCur = data.totals?.currency ?? sharedCurrency(rows, currency) ?? currency;
  const notes = qualityNotes(data, totals);
  const loss = data.returnLoss;
  const lossCur = loss.currency ?? currency;

  return (
    <div className="mx-stack" data-testid="product-performance-live">
      <p className="mx-note" style={{ margin: 0 }}>Same cost and refund model as the Money statement. Net revenue is after discounts and refunds, before tax and customer-paid shipping.</p>
      <LiveProductsSummary storeId={storeId} currency={currency} onOpen={onOpen} />
      <LiveDiscounts storeId={storeId} currency={totalCur} />
      <LiveProductsExplorer storeId={storeId} currency={totalCur} onOpen={onOpen} />
      <section aria-label="Totals">
        <div className="mx-grid">
          <KpiTile label="Net revenue" state={tileState(totals.revenue)} format={(n) => amountText(totals.revenue.kind === "partial" ? { kind: "partial", value: n } : { kind: "known", value: n }, totalCur)} hint={`${data.orders.toLocaleString("en-US")} orders${totals.unknownRevenueLines ? `. ${reasonText("UNREADABLE_LINES", totals.unknownRevenueLines)!.replace("so this is not known", totals.revenue.kind === "partial" ? "so this is only the known part" : "so this is not known")}` : ""}`} />
          <KpiTile label="Cost of goods" state={tileState(totals.cogs)} format={(n) => amountText(totals.cogs.kind === "partial" ? { kind: "partial", value: n } : { kind: "known", value: n }, totalCur)} hint={totals.unknownCogs > 0 ? `${totals.unknownCogs} of ${rows.length} products have units with no cost` : undefined} />
          <KpiTile label="Contribution before ads" state={tileState(totals.contribution)} format={(n) => money(n, totalCur)} hint={contributionHint(totals)} />
          <KpiTile label="Return loss" state={loss.recognisedTotal === null ? { kind: "unknown" } : { kind: "number", value: loss.recognisedTotal }} format={(n) => money(n, lossCur)} hint={loss.ordersNotInspected > 0 ? `${loss.ordersNotInspected} returned orders not inspected yet` : loss.pendingTotal ? `${money(loss.pendingTotal, lossCur)} more pending` : undefined} />
        </div>
      </section>
      <MarginTable rows={rows} currency={currency} onOpen={onOpen} />
      {notes.length ? <ul className="mx-plain" aria-label="What these numbers do not cover" data-testid="performance-notes">{notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul> : null}
      <p className="mx-note" style={{ margin: 0 }}>Ad spend mapped to each product is on the Ad spend tab, and shown there with what is not mapped. The refunded-units share counts Shopify refunds; courier-confirmed returns are in Orders.</p>
    </div>
  );
}
