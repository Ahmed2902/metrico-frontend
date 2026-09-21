"use client";

import Link from "next/link";
import { getProductAnalyticsDetail } from "@/modules/analytics/analytics.api";
import { AnalyticsKpi } from "@/modules/analytics/components/AnalyticsKpi";
import { formatChange, formatPercent } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { getShopifyProductSales } from "@/modules/shopify/shopify.api";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDate, formatMoney, formatNumber } from "@/shared/lib/format";

export function ProductDetailScreen({ productId }: { productId: string }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const product = useApiResource(
    storeId ? `product-analytics-detail:${storeId}:${productId}` : null,
    () => getProductAnalyticsDetail(storeId!, productId, { days: 30 }),
  );
  const sales = useApiResource(
    storeId ? `product-shopify-sales:${storeId}:${productId}` : null,
    () => getShopifyProductSales(storeId!, productId, 30),
  );

  if (!store) return null;

  if (product.loading && !product.data) {
    return <div className="feature-page"><StatePanel eyebrow="PRODUCT" title="Loading product performance…" /></div>;
  }
  if (product.error || !product.data) {
    return <div className="feature-page"><StatePanel tone="error" title="Product analytics could not be loaded." description={product.error ?? "Product not found."} action={<Link className="secondary-button" href="/app/products">Back to products</Link>} /></div>;
  }

  const data = product.data;
  const item = data.product;
  const variantSales = new Map((sales.data?.variants ?? []).filter((row) => row.variantId).map((row) => [row.variantId!, row]));

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow={`Product · ${item.status}`}
        title={item.title}
        description={`${item.vendor ?? "No vendor"}${item.productType ? ` · ${item.productType}` : ""} · ${item.variants.length} variant${item.variants.length === 1 ? "" : "s"}`}
        actions={<><Link className="secondary-button" href="/app/products">← Products</Link><Link className="secondary-button" href={`/app/intelligence/product-ads/${productId}`}>Product × Ads</Link><button className="secondary-button" type="button" onClick={() => void Promise.all([product.reload(), sales.reload()])}>Refresh</button></>}
      />

      <section className="v1-context-bar">
        <div className="v1-context-main"><SourceBadge source="SHOPIFY" /><strong>{data.window.current.from} → {data.window.current.to}</strong><span>Last 30 days</span></div>
        <div className="v1-context-caveat"><span>Compared with</span><strong>{data.window.comparison.from} → {data.window.comparison.to}</strong></div>
      </section>

      <section className="v1-kpi-grid">
        <AnalyticsKpi source="SHOPIFY" label="Net product revenue" value={formatMoney(data.current.netProductRevenue, data.currency)} change={data.change.netProductRevenue} detail={`${formatMoney(data.current.refunds, data.currency)} refunded`} />
        <AnalyticsKpi source="SHOPIFY" label="Net units" value={formatNumber(data.current.netUnits)} change={data.change.netUnits} detail={`${formatNumber(data.current.orderCount)} orders`} />
        <AnalyticsKpi source="SHOPIFY" label="Contribution before ads" value={data.current.contributionBeforeAds == null ? "Unavailable" : formatMoney(data.current.contributionBeforeAds, data.currency)} change={data.change.contributionBeforeAds} detail={`${formatPercent(data.current.costCoverage)} unit-cost coverage`} />
        <AnalyticsKpi source="SHOPIFY" label="Current inventory" value={item.tracksInventory ? formatNumber(item.totalInventory) : "Untracked"} detail="Current Shopify quantity" />
      </section>

      <div className="v1-overview-grid">
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Daily sales</span><h2>Current-period demand</h2></div><SourceBadge source="SHOPIFY" /></div>
          {data.daily.length ? (
            <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Date</th><th>Orders</th><th>Sold units</th><th>Refunded units</th><th>Net units</th><th>Net product revenue</th></tr></thead><tbody>
              {data.daily.slice().reverse().map((day) => <tr key={day.date}><td>{formatDate(`${day.date}T00:00:00Z`)}</td><td>{formatNumber(day.orderCount)}</td><td>{formatNumber(day.soldUnits)}</td><td>{formatNumber(day.refundedUnits)}</td><td>{formatNumber(day.netUnits)}</td><td>{formatMoney(day.netProductRevenue, data.currency)}</td></tr>)}
            </tbody></table></div>
          ) : <StatePanel title="No non-test product demand in the current window." />}
        </section>

        <aside className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Product context</span><h2>Shopify state</h2></div><StatusBadge status={item.status} /></div>
          <div className="provider-detail-row">
            <div><span>Handle</span><strong>{item.handle ?? "—"}</strong></div>
            <div><span>Inventory</span><strong>{item.tracksInventory ? "Tracked" : "Untracked"}</strong></div>
            <div><span>Collections</span><strong>{formatNumber(item.collections.length)}</strong></div>
            <div><span>Tags</span><strong>{formatNumber(item.tags.length)}</strong></div>
          </div>
          {item.collections.length ? <div className="scope-row"><span>Collections</span><div>{item.collections.map((collection) => <code key={collection.id}>{collection.title}</code>)}</div></div> : null}
          {item.tags.length ? <div className="scope-row"><span>Tags</span><div>{item.tags.slice(0, 16).map((tag) => <code key={tag}>{tag}</code>)}</div></div> : null}
        </aside>
      </div>

      <section className="surface-card table-surface product-variants-card">
        <div className="surface-card-head"><div><span>Variants</span><h2>Sales and inventory by variant</h2></div><span className="surface-meta">{item.variants.length} variant{item.variants.length === 1 ? "" : "s"}</span></div>
        {sales.error ? <StatePanel tone="error" title="Variant sales could not be loaded." description={sales.error} action={<button className="secondary-button" type="button" onClick={() => void sales.reload()}>Retry sales</button>} /> : null}
        <div className="table-wrap">
          <table className="premium-table">
            <thead><tr><th>Variant</th><th>SKU</th><th>Net sales</th><th>Units sold</th><th>Price</th><th>Inventory</th><th>Availability</th></tr></thead>
            <tbody>{item.variants.map((variant) => {
              const sold = variantSales.get(variant.id) ?? (sales.data?.variants ?? []).find((row) => row.variantTitle === variant.title || (row.sku && row.sku === variant.sku));
              return (
                <tr key={variant.id}>
                  <td><div className="table-primary"><strong>{variant.displayName ?? variant.title}</strong><span>{variant.sku ?? "No SKU"}</span></div></td>
                  <td>{variant.sku ?? "—"}</td>
                  <td>{sold ? formatMoney(sold.netSales, sales.data?.currencyCode ?? data.currency) : sales.loading ? "Loading…" : "—"}</td>
                  <td>{sold ? formatNumber(sold.currentUnits) : sales.loading ? "…" : "—"}</td>
                  <td>{formatMoney(variant.price, data.currency)}</td>
                  <td>{item.tracksInventory ? formatNumber(variant.inventoryQuantity) : "Untracked"}</td>
                  <td><StatusBadge status={variant.availableForSale ? "AVAILABLE" : "NOT AVAILABLE"} tone={variant.availableForSale ? "good" : "neutral"} /></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      </section>

      <section className="v1-source-footer"><div><span>Historical change</span><strong>{formatChange(data.change.netProductRevenue)} net product revenue vs comparison.</strong><small>Refund-linked product value and time-matched costs are handled by Stride&apos;s commerce model.</small></div><SourceBadge source="SHOPIFY" /></section>
    </div>
  );
}
