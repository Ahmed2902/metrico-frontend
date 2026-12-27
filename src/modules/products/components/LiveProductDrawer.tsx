"use client";

import { DeliveredNote } from "./DeliveredBasis";
import { NOTHING_DELIVERED, deliveryText, nothingDelivered } from "../product-delivery.model";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, DataTable, EmptyState, KpiTile, ProductCell, LoadingState } from "@/shared/design-system";
import { getProductAnalyticsDetail } from "@/modules/analytics/analytics.api";
import type { ProductAnalyticsDetail } from "@/modules/analytics/analytics.types";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getProductPerformance, type ProductPerformanceRow } from "../product-performance.api";
import { amountText, contributionReason, money, qualityNotes, returnRateText, rowOf, totalsOf, type Amount } from "../product-performance.model";
import { reasonText } from "../unknown-reason";
import { getValuation, type VariantRow } from "../valuation.api";
import { costBreakdown } from "../valuation.model";
import { ProductBreakdown } from "./ProductBreakdown";
import { MARGIN_DEFINITION, marginOf, marginText } from "../product-margin.model";
import { PriceChanges } from "./PriceChanges";
import { LiveStockAds } from "./LiveStockAds";

/* One real product: what it is, how it sold in the date range, what a unit costs and how many are in stock. The numbers are the ones in the
   Performance table (same model as the Money statement). A role that may not see money gets the product and its stock, and no prices or costs. */

const SET_COST_HREF = "/app/settings?tab=costs";
const tileState = (a: Amount) => (a.kind === "unknown" ? ({ kind: "unknown" } as const) : ({ kind: "number", value: a.value } as const));
const fmt = (a: Amount, currency: string) => (n: number) => amountText(a.kind === "partial" ? { kind: "partial", value: n } : { kind: "known", value: n }, currency);

type Loaded = { detail: ProductAnalyticsDetail; row: ProductPerformanceRow | null; notes: string[]; variants: VariantRow[] };

export function LiveProductDrawer({ storeId, productId, currency, onPlanningSaved }: { storeId: string; productId: string; currency: string; onPlanningSaved?: () => void }) {
  const { filters } = useSharedFilters();
  const canMoney = useCanViewMoney();
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    (async () => {
      const detail = await getProductAnalyticsDetail(storeId, productId, { from: filters.from, to: filters.to });
      if (!canMoney) return { detail, row: null, notes: [], variants: [] } satisfies Loaded;
      // The performance read and the unit costs are the money part. A failure there is the drawer's error, not a silent gap.
      const [perf, valuation] = await Promise.all([
        getProductPerformance(storeId, { from: filters.from, to: filters.to }),
        getValuation(storeId, { productId, limit: 100 }),
      ]);
      const row = perf.products.find((p) => p.productId === productId) ?? null;
      const notes = row ? qualityNotes({ ...perf, unallocatedRefunds: 0, truncated: perf.truncated }, totalsOf([rowOf(row, 0)], currency)) : [];
      return { detail, row, notes, variants: (valuation.items as VariantRow[]).filter((v) => v.product?.id === productId) } satisfies Loaded;
    })()
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load this product."); });
    return () => { cancelled = true; };
  }, [storeId, productId, filters.from, filters.to, canMoney, currency, attempt]);

  // The price changes have their own period and page, so they stay on screen while the rest is read again for new dates.
  return (
    <div className="mx-stack" data-testid={data && !error ? "product-drawer-live" : undefined}>
      {error ? <EmptyState title="Could not load this product" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <LoadingState /> : <ProductTop data={data} storeId={storeId} productId={productId} currency={currency} canMoney={canMoney} />}
      <PriceChanges storeId={storeId} productId={productId} />
      {data && !error ? <ProductStock onPlanningSaved={onPlanningSaved} data={data} storeId={storeId} productId={productId} currency={currency} canMoney={canMoney} /> : null}
    </div>
  );
}

type PartProps = { data: Loaded; storeId: string; productId: string; currency: string; canMoney: boolean; onPlanningSaved?: () => void };
function ProductTop({ data, storeId, productId, currency, canMoney }: PartProps) {
  const { detail, row, notes, variants } = data;
  const p = detail.product;
  const r = row ? rowOf(row, 0) : null;
  const cur = r?.currency ?? currency;
  const reason = r ? contributionReason(r) : null, waits = nothingDelivered(r?.delivery) && !reason ? NOTHING_DELIVERED : reason === "MISSING_COST" ? "Unknown until every unit has a cost" : reasonText(reason, r?.unknownRevenueLines) ?? "Not known for this product";

  return (
    <>
      <div className="mx-product-hero">
        <ProductCell productId={p.id} title={p.title} size="xl" src={p.imageUrl} sub={[p.vendor, p.productType].filter(Boolean).join(" · ") || undefined} />
        <Badge tone={p.status === "ACTIVE" ? "success" : "neutral"}>{p.status.toLowerCase()}</Badge>
      </div>

      {canMoney ? (
        <>
          {r ? (
            <section aria-label="Performance in this date range">
              <div className="mx-grid">
                <KpiTile label="Net revenue" state={tileState(r.revenue)} format={fmt(r.revenue, cur)} hint={`${r.unitsSold.toLocaleString("en-US")} units sold${r.unitsRefunded ? `, ${r.unitsRefunded.toLocaleString("en-US")} refunded` : ""}${deliveryText(r.delivery) ? `, ${deliveryText(r.delivery)!.replace(" · ", ", ")}` : ""}`} />
                <KpiTile label="Cost of goods" state={tileState(r.cogs)} format={fmt(r.cogs, cur)} hint={r.cogs.kind === "known" ? undefined : "Some units have no cost"} />
                <KpiTile label="Contribution before ads" state={tileState(r.contribution)} format={(n) => money(n, cur)} hint={r.contribution.kind === "unknown" ? waits : "Ad spend is on the Ad spend tab"} />
                <KpiTile label="Margin before ads" state={marginOf(r) === null ? { kind: "unknown" } : { kind: "number", value: marginOf(r)! }} format={() => marginText(marginOf(r))} hint={marginOf(r) === null ? waits : "Before ads, fees and return loss"} />
                <KpiTile label="Refund rate" state={r.returnRate === null ? { kind: "unknown" } : { kind: "number", value: r.returnRate }} format={returnRateText} hint="Share of units refunded in Shopify" />
              </div>
              <p className="mx-note" data-testid="margin-definition">{MARGIN_DEFINITION}</p>
              <DeliveredNote basis={r.delivery ? "DELIVERED" : null} />
              {notes.length ? <ul className="mx-plain">{notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul> : null}
            </section>
          ) : <p className="mx-note" data-testid="product-no-sales">No orders for this product in the date range, so there is nothing to total yet.</p>}

          {r ? <ProductBreakdown storeId={storeId} productId={productId} row={r} currency={currency} /> : null}

          <Card title="Cost per unit" padded={false} money>
            {variants.length === 0 ? <p className="mx-note" style={{ padding: "var(--mx-space-4)" }}>No cost data for this product&apos;s variants yet. <Link className="mx-card-link" href={SET_COST_HREF}>Add cost</Link></p> : (
              <ul className="mx-evidence" data-testid="product-unit-costs">
                {variants.map((v) => (
                  <li key={v.variantId} data-variant={v.variantId}>
                    <span className="mx-evidence-label">{v.variant.displayName || v.variant.title || v.variant.sku || "Variant"}</span>
                    <span className="mx-evidence-value">
                      {v.unitCost.amount === null ? <><span className="mx-unknown" data-value-state="unknown">Unknown</span> <Link className="mx-card-link" href={SET_COST_HREF}>Add cost</Link></> : <span>{money(v.unitCost.amount, v.unitCost.currency ?? currency)}</span>}
                      {costBreakdown(v.unitCost, currency).length > 1 ? <span className="mx-note"> · {costBreakdown(v.unitCost, currency).map((l) => `${l.label} ${l.text}`).join(" + ")}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}

function ProductStock({ onPlanningSaved, data, storeId, productId, currency, canMoney }: PartProps) {
  const p = data.detail.product;
  return (
    <>
      <LiveStockAds storeId={storeId} productId={productId} variants={p.variants} currency={currency} onPlanningSaved={onPlanningSaved} />

      <Card title="Variants" padded={false}>
        <DataTable caption="Variants" rows={p.variants} rowKey={(v) => v.id} columns={[
          { key: "t", header: "Variant", render: (v) => v.displayName || v.title },
          { key: "s", header: "SKU", render: (v) => v.sku ?? "No SKU" },
          ...(canMoney ? [{ key: "p", header: "Price", align: "end" as const, render: (v: ProductAnalyticsDetail["product"]["variants"][number]) => money(Number(v.price), currency) }] : []),
          { key: "k", header: "In stock", align: "end", render: (v) => (p.tracksInventory ? v.inventoryQuantity.toLocaleString("en-US") : "Not tracked") },
          { key: "a", header: "For sale", render: (v) => (v.availableForSale ? "Yes" : "No") },
        ]} empty={<EmptyState title="No variants" />} />
      </Card>
      {p.collections.length ? <Card title="Collections"><ul className="mx-plain">{p.collections.map((c) => <li key={c.id}>{c.title}</li>)}</ul></Card> : null}
    </>
  );
}
