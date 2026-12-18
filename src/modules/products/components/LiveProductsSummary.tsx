"use client";

import { useEffect, useState } from "react";
import { Card, EmptyState, ProductImage } from "@/shared/design-system";
import { CoverageBar, MetricCard, RankedList, type Metric } from "@/shared/design-system/kit";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { guardMoney } from "@/shared/lib/money-access";
import { getProductList, type ProductList } from "../products-list.api";

/* The top of Products on real data, the same two cards the sample data shows: net sales from products with how many products have a cost, and the top products.
   The ranking is the server's. A product whose net sales are not known stays Unknown, and the total is only a number when every product's is. */

const metric = (value: number | null, knownValue: number | null): Metric => ({ value, knownValue, state: value === null ? "UNKNOWN" : "MEASURED", previous: null, change: null, goodWhen: "up", series: null, share: null, sources: ["SHOPIFY"], coverage: null });

export function LiveProductsSummary({ storeId, currency, onOpen }: { storeId: string; currency: string; onOpen: (productId: string) => void }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<ProductList | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getProductList(storeId, { from: filters.from, to: filters.to, sort: "REVENUE" })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the top products."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to]);
  if (error) return <EmptyState title="Could not load the top products" description={error} />;
  if (!data) return <p className="mx-note">Loading…</p>;
  const fmt = guardMoney((n: number) => `${data.currency || currency} ${Math.round(n).toLocaleString("en-US")}`);
  const items = data.items;
  const known = items.reduce((t, i) => t + (i.current.netProductRevenue ?? 0), 0);
  const allKnown = items.length > 0 && items.every((i) => i.current.netProductRevenue !== null);
  const withCost = items.filter((i) => i.current.cogs !== null).length;
  return (
    <div className="mx-grid mx-grid-2" data-testid="products-summary-live">
      <div className="mx-stack" style={{ gap: "var(--mx-space-2)" }} data-testid="products-net-sales">
        <MetricCard label="Net sales from products" metric={metric(allKnown ? known : null, items.length ? known : null)} format={fmt} money comparison={false} />
        <CoverageBar coverage={{ known: withCost, total: items.length }} noun="products have a cost" />
      </div>
      <Card title="Top products" money>
        <div data-testid="products-top">
          <RankedList
            ariaLabel="Top products by net sales" format={fmt} topN={5} onSelect={onOpen}
            items={items.map((i) => ({ key: i.product.id, name: i.product.title, label: i.product.title, metric: metric(i.current.netProductRevenue, i.current.netProductRevenue), leading: <ProductImage productId={i.product.id} title={i.product.title} src={i.product.imageUrl} size="sm" /> }))}
          />
        </div>
      </Card>
    </div>
  );
}
