"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { money, type ProductDetail, type ProductSales } from "@/modules/application/shopify-api";
import { useShopifyResource, useShopifySession } from "@/modules/application/ShopifySession";

export default function ProductDetailPage() {
  const params = useParams<{ productId: string }>();
  const productId = params.productId;
  const { store } = useShopifySession();
  const product = useShopifyResource<ProductDetail>(store ? `/products/${productId}` : null);
  const sales = useShopifyResource<ProductSales>(store ? `/products/${productId}/sales` : null);

  if (product.loading) return <div className="page-state"><span className="page-eyebrow">PRODUCT</span><h1>Loading product…</h1></div>;
  if (product.error || !product.data) return <div className="page-state error-state"><h1>Product unavailable</h1><p>{product.error ?? "Product not found."}</p><Link href="/app/products">← Products</Link></div>;

  const data = product.data;
  const levels = data.variants.flatMap((variant) => variant.inventoryItem?.currentLevels ?? []);
  const available = levels.reduce((sum, level) => sum + level.available, 0);
  const onHand = levels.reduce((sum, level) => sum + level.onHand, 0);
  const incoming = levels.reduce((sum, level) => sum + level.incoming, 0);
  const committed = levels.reduce((sum, level) => sum + level.committed, 0);
  const locationCount = new Set(levels.map((level) => level.location.id)).size;
  const currency = sales.data?.currencyCode ?? store?.currencyCode ?? null;

  return (
    <>
      <div className="page-head">
        <div><span className="page-eyebrow">PRODUCT · {data.status}</span><h1>{data.title}</h1><p>{data.vendor ?? "No vendor"}{data.productType ? ` · ${data.productType}` : ""} · {data.variants.length} variants · Shopify ID preserved</p></div>
        <div className="page-actions"><Link href="/app/products">← Products</Link><button className="primary" type="button" onClick={() => { void product.reload(); void sales.reload(); }}>Refresh product</button></div>
      </div>

      <section className="metric-grid">
        <div className="metric"><span className="metric-label">Available</span><strong>{available}</strong><small>{onHand} on hand · {committed} committed</small></div>
        <div className="metric"><span className="metric-label">30d units</span><strong>{sales.data?.summary.currentUnits ?? "—"}</strong><small>{sales.data ? `${sales.data.summary.refundedUnits} refunded · ${sales.data.summary.orderCount} orders` : "Demand endpoint pending"}</small></div>
        <div className="metric"><span className="metric-label">30d net sales</span><strong>{sales.data ? money(sales.data.summary.netSales, currency) : "—"}</strong><small>{sales.data ? `${money(sales.data.summary.refundedSales, currency)} refunded` : sales.error ?? "No demand data"}</small></div>
        <div className="metric"><span className="metric-label">Supply network</span><strong>{locationCount}</strong><small>{incoming} incoming · {data.tracksInventory ? "tracked" : "untracked"}</small></div>
      </section>

      <section className="panel product-variants-panel" style={{ overflowX: "auto" }}>
        <div className="panel-head"><div><small>SHOPIFY VARIANTS</small><strong>Variant and location state</strong></div><span className="table-meta">{data.variants.length} variants</span></div>
        <table className="data-table"><thead><tr><th>Variant</th><th>SKU</th><th>Options</th><th>Price</th><th>Available</th><th>On hand</th><th>Incoming</th><th>Committed</th><th>Locations</th></tr></thead><tbody>
          {data.variants.map((variant) => {
            const variantLevels = variant.inventoryItem?.currentLevels ?? [];
            const sum = (key: "available" | "onHand" | "incoming" | "committed") => variantLevels.reduce((total, level) => total + level[key], 0);
            return <tr key={variant.id}><td><div className="product-name"><strong>{variant.title}</strong><small>{variant.availableForSale ? "Available for sale" : "Not available for sale"}</small></div></td><td>{variant.sku ?? "—"}</td><td>{variant.options.map((option) => `${option.name}: ${option.value}`).join(" · ") || "—"}</td><td>{money(variant.price, store?.currencyCode)}{variant.compareAtPrice ? <small className="compare-price">Compare {money(variant.compareAtPrice, store?.currencyCode)}</small> : null}</td><td><strong>{sum("available")}</strong></td><td>{sum("onHand")}</td><td>{sum("incoming")}</td><td>{sum("committed")}</td><td>{variantLevels.length ? variantLevels.map((level) => level.location.name).join(", ") : variant.inventoryItem?.tracked === false ? "Untracked" : "—"}</td></tr>;
          })}
        </tbody></table>
      </section>

      <div className="product-detail-grid">
        <section className="detail-card"><h2>Demand history</h2>{sales.loading ? <div className="panel-state">Loading demand…</div> : sales.data ? <><div className="detail-kpis"><div><span>ORDERS</span><strong>{sales.data.summary.orderCount}</strong></div><div><span>NET UNITS</span><strong>{sales.data.summary.currentUnits}</strong></div><div><span>NET SALES</span><strong>{money(sales.data.summary.netSales, currency)}</strong></div></div><div className="demand-days">{sales.data.daily.length ? sales.data.daily.slice(-10).map((day) => <div key={day.date}><span>{new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span><b>{day.currentUnits} units</b><small>{money(day.netSales, currency)}</small></div>) : <p>No non-test sales in this window.</p>}</div><p className="detail-note">Demand uses Shopify processed time for imported history; test orders are excluded and refunds are subtracted.</p></> : <div className="empty-state"><strong>Demand history unavailable.</strong><p>{sales.error ?? "Run order backfill after Shopify is connected."}</p></div>}</section>
        <section className="detail-card"><h2>Paid-demand context</h2><div className="empty-state"><strong>Meta context is intentionally separate.</strong><p>Once Meta is connected, this surface will add mapped campaign/ad scope, mapping confidence, spend, ROAS and recommendation pressure without changing Shopify’s underlying inventory facts.</p><Link className="table-button" href="/app/integrations">Open integrations →</Link></div></section>
      </div>
    </>
  );
}
