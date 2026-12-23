"use client";

import { useEffect, useState } from "react";
import { Badge, Button, EmptyState, KpiTile, ProductCell, LoadingState } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { useDemoScenario } from "@/modules/demo-data/scenario";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { getDemoForecast, getDemoLeaderboard } from "../demo-products.api";
import { MARGIN_DEFINITION, marginOf, marginText, rowFromLeaderboard } from "../product-margin.model";
import type { PerformanceRow } from "../product-performance.model";
import { PriceChanges } from "./PriceChanges";
import { LiveStockAds } from "./LiveStockAds";
import { ProductBreakdown } from "./ProductBreakdown";

type Loaded = { row: PerformanceRow | null; title: string; variants: { id: string; title: string; displayName: string | null; sku: string | null }[]; currency: string };

/* A demo product from the server's demo dataset: its margin and the walk from net revenue to contribution, and its stock next to the ads running on it with the decision that
   joins them. Same panels as a real product, read from the demo data. A role that cannot see money gets the stock and no money. */
export function DemoServerProductDrawer({ storeId, productId, currency }: { storeId: string; productId: string; currency: string }) {
  const { filters } = useSharedFilters();
  const [scenario] = useDemoScenario(storeId);
  const canMoney = useCanViewMoney();
  const [state, setState] = useState<{ key: string; data: Loaded | null; error: string | null } | null>(null);
  const [n, setN] = useState(0);
  const key = `${storeId}|${productId}|${scenario}|${filters.from}|${filters.to}|${canMoney}|${n}`;
  useEffect(() => {
    let cancelled = false;
    const range = { from: filters.from, to: filters.to };
    Promise.all([canMoney ? getDemoLeaderboard(storeId, range) : Promise.resolve(null), getDemoForecast(storeId).catch(() => null)])
      .then(([board, inventory]) => {
        if (cancelled) return;
        const item = board?.items.find((i) => i.product.id === productId) ?? null;
        const invRows = inventory?.items.filter((i) => i.product.id === productId) ?? [];
        const title = item?.product.title ?? invRows[0]?.product.title ?? "Product";
        const variants = invRows.map((r) => ({ id: r.variantId, title: r.variant.title ?? "Variant", displayName: r.variant.displayName ?? null, sku: r.variant.sku ?? null }));
        setState({ key, error: null, data: { row: item ? rowFromLeaderboard(item, board?.currency || currency) : null, title, variants, currency: board?.currency || currency } });
      })
      .catch((e: unknown) => { if (!cancelled) setState({ key, data: null, error: e instanceof Error ? e.message : "Could not load this demo product." }); });
    return () => { cancelled = true; };
  }, [key, storeId, productId, filters.from, filters.to, canMoney, currency]);

  const ready = state?.key === key ? state : null, data = ready?.error ? null : ready?.data ?? null;
  // The price changes have their own period and page, so they stay on screen while the rest is read again.
  return (
    <div className="mx-stack" data-testid={data ? "product-drawer-demo-server" : undefined}>
      {!ready ? <LoadingState /> : !data ? <EmptyState title="Could not load this demo product" description={ready.error ?? undefined} action={<Button onClick={() => setN((v) => v + 1)}>Try again</Button>} /> : <DemoTop data={data} storeId={storeId} productId={productId} canMoney={canMoney} />}
      <PriceChanges storeId={storeId} productId={productId} demo />
      {data ? <LiveStockAds storeId={storeId} productId={productId} variants={data.variants} currency={data.currency} demo /> : null}
    </div>
  );
}

function DemoTop({ data, storeId, productId, canMoney }: { data: Loaded; storeId: string; productId: string; canMoney: boolean }) {
  const { row, title, currency: cur } = data;
  const margin = row ? marginOf(row) : null;
  return (
    <>
      <div className="mx-product-hero">
        <ProductCell productId={productId} title={title} size="xl" />
        <Badge tone="neutral">demo data</Badge>
      </div>
      {canMoney && row ? (
        <>
          <section aria-label="Margin"><div className="mx-grid">
            <KpiTile label="Margin before ads" state={margin === null ? { kind: "unknown" } : { kind: "number", value: margin }} format={() => marginText(margin)} hint={margin === null ? "Unknown until every unit has a cost, and something sold" : "Before ads, fees and return loss"} />
          </div><p className="mx-note" data-testid="margin-definition">{MARGIN_DEFINITION}</p></section>
          <ProductBreakdown storeId={storeId} productId={productId} row={row} currency={cur} demo />
        </>
      ) : null}
    </>
  );
}
