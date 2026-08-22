"use client";

import Link from "next/link";
import { money, type InventoryResponse, type OrdersResponse, type ShopifySummary } from "@/modules/application/shopify-api";
import { useShopifyResource, useShopifySession } from "@/modules/application/ShopifySession";

export default function OverviewPage() {
  const { store } = useShopifySession();
  const summary = useShopifyResource<ShopifySummary>(store ? "/summary?lowStockBelow=5" : null);
  const risks = useShopifyResource<InventoryResponse>(store ? "/inventory?lowStockBelow=5&limit=8" : null);
  const orders = useShopifyResource<OrdersResponse>(store ? "/orders?limit=5&isTest=false" : null);

  if (summary.loading) return <div className="page-state"><span className="page-eyebrow">SHOPIFY</span><h1>Building store overview…</h1></div>;
  if (summary.error || !summary.data) return <div className="page-state error-state"><h1>Shopify overview unavailable</h1><p>{summary.error ?? "No summary returned."}</p><button onClick={() => void summary.reload()}>Retry</button></div>;

  const data = summary.data;
  const currency = store?.currencyCode ?? "USD";

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">OVERVIEW · LIVE SHOPIFY DATA</span>
          <h1>{data.inventory.lowStockLevels + data.inventory.outOfStockLevels > 0 ? `${data.inventory.lowStockLevels + data.inventory.outOfStockLevels} inventory levels need review.` : "Shopify supply looks healthy."}</h1>
          <p>Operational supply and commerce facts only. Paid-demand recommendations appear after Meta is connected and mapped.</p>
        </div>
        <div className="page-actions"><span className="range-chip">Last 30 days</span><Link className="primary" href="/app/integrations">Data health</Link></div>
      </div>

      <section className="metric-grid">
        <div className="metric"><span className="metric-label">Available</span><strong>{data.inventory.available.toLocaleString()}</strong><small>{data.inventory.onHand.toLocaleString()} on hand · {data.inventory.committed.toLocaleString()} committed</small></div>
        <div className="metric"><span className="metric-label">Low / out</span><strong>{data.inventory.lowStockLevels} / {data.inventory.outOfStockLevels}</strong><small>tracked inventory levels · threshold ≤ {data.inventory.lowStockBelow}</small></div>
        <div className="metric"><span className="metric-label">Orders</span><strong>{data.commerce.orders.toLocaleString()}</strong><small>{data.commerce.units.toLocaleString()} units · test orders excluded</small></div>
        <div className="metric"><span className="metric-label">Sales</span><strong>{money(data.commerce.totalSales, currency)}</strong><small>{money(data.commerce.refundedAmount, currency)} refunded</small></div>
      </section>

      <div className="health-strip">
        <span><b>{data.catalog.products}</b> products</span><span><b>{data.catalog.variants}</b> variants</span><span><b>{data.catalog.activeLocations}</b> active locations</span><span><b>{data.catalog.untrackedInventoryItems}</b> untracked items</span><span><b>{data.catalog.draftProducts}</b> draft</span><span><b>{data.catalog.archivedProducts}</b> archived</span>
      </div>

      <div className="panel-grid">
        <section className="panel">
          <div className="panel-head"><div><small>TRACKED INVENTORY ≤ 5</small><strong>Supply watchlist</strong></div><Link className="table-button" href="/app/inventory">View inventory →</Link></div>
          {risks.loading ? <div className="panel-state">Loading inventory…</div> : risks.error ? <div className="panel-state">{risks.error}</div> : risks.data?.items.length ? (
            <div style={{ overflowX: "auto" }}><table className="data-table"><thead><tr><th>State</th><th>Product / variant</th><th>Available</th><th>On hand</th><th>Committed</th><th>Location</th><th /></tr></thead><tbody>
              {risks.data.items.map((row) => <tr key={row.id}><td><span className={`status-pill ${row.available <= 0 ? "status-pause" : "status-reduce"}`}>{row.available <= 0 ? "OUT" : "LOW"}</span></td><td><div className="product-name"><strong>{row.inventoryItem.variant.product.title}</strong><small>{row.inventoryItem.variant.title} · {row.inventoryItem.variant.sku ?? "No SKU"}</small></div></td><td><strong>{row.available}</strong></td><td>{row.onHand}</td><td>{row.committed}</td><td>{row.location.name}</td><td><Link className="table-button" href={`/app/products/${row.inventoryItem.variant.product.id}`}>Inspect ↗</Link></td></tr>)}
            </tbody></table></div>
          ) : <div className="empty-state"><strong>No tracked inventory under the threshold.</strong><p>Untracked inventory is intentionally not treated as out of stock.</p></div>}
        </section>

        <aside className="panel">
          <div className="panel-head"><div><small>RECENT COMMERCE</small><strong>Orders</strong></div><span className="table-meta">SHOPIFY</span></div>
          <div className="activity-list">
            {orders.loading ? <div className="panel-state">Loading orders…</div> : orders.data?.items.length ? orders.data.items.map((order) => <div className="activity-item" key={order.id}><time>{new Date(order.processedAt ?? order.shopifyCreatedAt).toLocaleDateString()}</time><span className="activity-node" /><p><strong>{order.name} · {money(order.currentTotalAmount, order.currencyCode)}</strong><small>{order.currentSubtotalLineItemsQuantity ?? 0} units · {order.displayFinancialStatus ?? "Unknown"}{order.refundCount ? ` · ${order.refundCount} refund` : ""}</small></p></div>) : <div className="empty-state"><strong>No imported orders yet.</strong><p>Run order-history backfill after Shopify is connected.</p></div>}
          </div>
        </aside>
      </div>
    </>
  );
}
