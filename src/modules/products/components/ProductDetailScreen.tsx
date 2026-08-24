"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { ProductDetail, ProductSales } from "@/modules/shopify/shopify.types";
import { MetricCard } from "@/shared/components/ui/MetricCard";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatDate, formatMoney, formatNumber } from "@/shared/lib/format";

export function ProductDetailScreen({ productId }: { productId: string }) {
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const product = useShopifyResource<ProductDetail>(connected ? `/products/${productId}` : null);
  const sales = useShopifyResource<ProductSales>(connected ? `/products/${productId}/sales` : null);

  const optionGroups = useMemo(() => {
    if (!product.data) return [];
    const colorOption = product.data.variants.some((variant) => variant.options.some((option) => option.name.toLowerCase() === "color"));
    if (!colorOption) return [];
    const groups = new Map<string, { variants: number; available: number; onHand: number; incoming: number; committed: number }>();
    for (const variant of product.data.variants) {
      const color = variant.options.find((option) => option.name.toLowerCase() === "color")?.value;
      if (!color) continue;
      const levels = variant.inventoryItem?.currentLevels ?? [];
      const current = groups.get(color) ?? { variants: 0, available: 0, onHand: 0, incoming: 0, committed: 0 };
      current.variants += 1;
      current.available += levels.reduce((sum, level) => sum + level.available, 0);
      current.onHand += levels.reduce((sum, level) => sum + level.onHand, 0);
      current.incoming += levels.reduce((sum, level) => sum + level.incoming, 0);
      current.committed += levels.reduce((sum, level) => sum + level.committed, 0);
      groups.set(color, current);
    }
    return Array.from(groups.entries()).map(([label, value]) => ({ label, ...value }));
  }, [product.data]);

  if (!connected) {
    return <div className="feature-page"><StatePanel title="Connect Shopify to inspect product detail." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }
  if (product.loading) {
    return <div className="feature-page"><StatePanel eyebrow="PRODUCT" title="Loading product operating state…" /></div>;
  }
  if (product.error || !product.data || !store) {
    return <div className="feature-page"><StatePanel tone="error" title="Product could not be loaded." description={product.error ?? "Product not found."} action={<Link className="secondary-button" href="/app/products">Back to products</Link>} /></div>;
  }

  const data = product.data;
  const levels = data.variants.flatMap((variant) => variant.inventoryItem?.currentLevels ?? []);
  const available = levels.reduce((sum, level) => sum + level.available, 0);
  const onHand = levels.reduce((sum, level) => sum + level.onHand, 0);
  const incoming = levels.reduce((sum, level) => sum + level.incoming, 0);
  const committed = levels.reduce((sum, level) => sum + level.committed, 0);
  const currency = sales.data?.currencyCode ?? store.currencyCode;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow={`Product · ${data.status}`}
        title={data.title}
        description={`${data.vendor ?? "No vendor"}${data.productType ? ` · ${data.productType}` : ""} · ${data.variants.length} variants · Shopify product ID preserved`}
        actions={<><Link className="secondary-button" href="/app/products">← Products</Link><button className="secondary-button" type="button" onClick={() => { void product.reload(); void sales.reload(); }}>Refresh</button></>}
      />

      <section className="metric-card-grid">
        <MetricCard label="Available" value={data.tracksInventory ? formatNumber(available) : "Untracked"} detail={`${formatNumber(onHand)} on hand · ${formatNumber(committed)} committed`} tone="gold" />
        <MetricCard label="30d net units" value={sales.data ? formatNumber(sales.data.summary.currentUnits) : "—"} detail={sales.data ? `${sales.data.summary.refundedUnits} refunded · ${sales.data.summary.orderCount} orders` : "Import order history to calculate demand"} />
        <MetricCard label="30d net sales" value={sales.data ? formatMoney(sales.data.summary.netSales, currency) : "—"} detail={sales.data ? `${formatMoney(sales.data.summary.refundedSales, currency)} refunded` : sales.error ?? "No demand history"} tone="good" />
        <MetricCard label="Stride decision" value="Preview" detail="Decision engine is not enabled yet; no recommendation request is sent" />
      </section>

      {optionGroups.length ? (
        <section className="surface-card option-group-card">
          <div className="surface-card-head"><div><span>Product-option aggregation</span><h2>Inventory by color</h2></div><small>Mapping-safe aggregation</small></div>
          <div className="option-group-grid">
            {optionGroups.map((group) => (
              <article key={group.label}>
                <span>{group.label}</span>
                <strong>{formatNumber(group.available)}</strong>
                <small>{group.variants} variants · {group.onHand} on hand · {group.committed} committed</small>
              </article>
            ))}
          </div>
          <p className="data-footnote compact"><strong>Why this matters:</strong> an ad can target “{data.title} / Black” without identifying a size. Stride can preserve that product-option scope and aggregate matching Shopify variants without inventing false variant precision.</p>
        </section>
      ) : null}

      <section className="surface-card table-surface product-variants-card">
        <div className="surface-card-head"><div><span>Shopify variants</span><h2>Variant × location state</h2></div><span className="surface-meta">{data.variants.length} variants</span></div>
        <div className="table-wrap">
          <table className="premium-table">
            <thead><tr><th>Variant</th><th>SKU</th><th>Options</th><th>Price</th><th>Available</th><th>On hand</th><th>Incoming</th><th>Committed</th><th>Reserved</th><th>Locations</th></tr></thead>
            <tbody>{data.variants.map((variant) => {
              const variantLevels = variant.inventoryItem?.currentLevels ?? [];
              const sum = (key: "available" | "onHand" | "incoming" | "committed" | "reserved") => variantLevels.reduce((total, level) => total + level[key], 0);
              return (
                <tr key={variant.id}>
                  <td><div className="table-primary"><strong>{variant.title}</strong><span>{variant.availableForSale ? "Available for sale" : "Not available for sale"}</span></div></td>
                  <td>{variant.sku ?? "—"}</td>
                  <td>{variant.options.map((option) => `${option.name}: ${option.value}`).join(" · ") || "—"}</td>
                  <td><div className="table-primary"><strong>{formatMoney(variant.price, currency)}</strong>{variant.compareAtPrice ? <span>Compare {formatMoney(variant.compareAtPrice, currency)}</span> : null}</div></td>
                  <td className="numeric-cell"><strong>{variant.inventoryItem?.tracked === false ? "—" : sum("available")}</strong></td>
                  <td className="numeric-cell">{variant.inventoryItem?.tracked === false ? "—" : sum("onHand")}</td>
                  <td className="numeric-cell">{variant.inventoryItem?.tracked === false ? "—" : sum("incoming")}</td>
                  <td className="numeric-cell">{variant.inventoryItem?.tracked === false ? "—" : sum("committed")}</td>
                  <td className="numeric-cell">{variant.inventoryItem?.tracked === false ? "—" : sum("reserved")}</td>
                  <td>{variantLevels.length ? variantLevels.map((level) => level.location.name).join(", ") : variant.inventoryItem?.tracked === false ? <StatusBadge status="UNTRACKED" /> : "—"}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      </section>

      <div className="two-column-detail-grid">
        <section className="surface-card demand-card">
          <div className="surface-card-head"><div><span>Demand history</span><h2>Shopify net demand · 30 days</h2></div>{sales.data ? <StatusBadge status="LIVE" tone="good" /> : null}</div>
          {sales.loading ? <div className="surface-loading">Loading demand history…</div> : sales.data ? (
            <>
              <div className="demand-summary-row">
                <div><span>Orders</span><strong>{formatNumber(sales.data.summary.orderCount)}</strong></div>
                <div><span>Ordered units</span><strong>{formatNumber(sales.data.summary.orderedUnits)}</strong></div>
                <div><span>Net units</span><strong>{formatNumber(sales.data.summary.currentUnits)}</strong></div>
                <div><span>Net sales</span><strong>{formatMoney(sales.data.summary.netSales, currency)}</strong></div>
              </div>
              <div className="daily-demand-list">
                {sales.data.daily.length ? sales.data.daily.slice(-12).reverse().map((day) => (
                  <div key={day.date}><span>{formatDate(`${day.date}T00:00:00Z`)}</span><strong>{day.currentUnits} units</strong><small>{formatMoney(day.netSales, currency)}</small></div>
                )) : <StatePanel title="No non-test sales in this window." />}
              </div>
              <p className="data-footnote compact">Demand uses Shopify <b>processedAt</b> for imported history. Test orders are excluded; refund quantities and value are subtracted.</p>
            </>
          ) : <StatePanel title="Demand history is not available yet." description={sales.error ?? "Run order-history backfill from Integrations."} action={<Link className="secondary-button" href="/app/integrations">Open integrations</Link>} />}
        </section>

        <section className="surface-card future-context-card">
          <div className="surface-card-head"><div><span>Paid-demand context</span><h2>Decision preview</h2></div><StatusBadge status="PREVIEW" tone="info" /></div>
          <div className="demand-summary-row">
            <div><span>Meta</span><strong>{store.metaConnection?.status ?? "Not connected"}</strong></div>
            <div><span>TikTok</span><strong>{store.tiktokConnection?.status ?? "Not connected"}</strong></div>
            <div><span>Recommendation</span><strong>Not enabled</strong></div>
            <div><span>Automatic changes</span><strong>Off</strong></div>
          </div>
          <StatePanel
            title="Paid-demand decisions are not calculated yet."
            description="This product view keeps the space reserved for future evidence, but it does not call the recommendation API while that engine is still being implemented."
            action={<Link className="secondary-button" href="/app/integrations">Manage paid providers</Link>}
          />
        </section>
      </div>
    </div>
  );
}
