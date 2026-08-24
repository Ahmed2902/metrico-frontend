"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type {
  InventoryResponse,
  OrdersResponse,
  ShopifyStatus,
  ShopifySummary,
} from "@/modules/shopify/shopify.types";
import { MetricCard } from "@/shared/components/ui/MetricCard";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";

export function OverviewScreen() {
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const summary = useShopifyResource<ShopifySummary>(connected ? "/summary?lowStockBelow=5" : null);
  const risks = useShopifyResource<InventoryResponse>(connected ? "/inventory?lowStockBelow=5&limit=8" : null);
  const orders = useShopifyResource<OrdersResponse>(connected ? "/orders?limit=6&isTest=false" : null);
  const status = useShopifyResource<ShopifyStatus>(connected ? "/status" : null);

  if (!store || !connected) {
    return (
      <div className="feature-page">
        <PageHeader eyebrow="Overview" title="Your operating picture starts with Shopify." description="Connect the store first, then Stride can add paid-demand context from Meta and TikTok." />
        <StatePanel
          eyebrow="SHOPIFY REQUIRED"
          title="No live commerce data yet."
          description="Authorize Shopify, sync catalog and inventory, then import order/refund history."
          action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>}
        />
      </div>
    );
  }

  if (summary.loading) {
    return <div className="feature-page"><StatePanel eyebrow="OVERVIEW" title="Building your store picture…" description="Combining normalized catalog, supply, and commerce facts." /></div>;
  }
  if (summary.error || !summary.data) {
    return <div className="feature-page"><StatePanel tone="error" title="Shopify overview is unavailable." description={summary.error ?? "No summary was returned."} action={<button className="secondary-button" onClick={() => void summary.reload()}>Retry</button>} /></div>;
  }

  const data = summary.data;
  const riskCount = data.inventory.lowStockLevels + data.inventory.outOfStockLevels;
  const currency = store.currencyCode;
  const metaState = store.metaConnection?.status ?? "NOT CONNECTED";
  const tiktokState = store.tiktokConnection?.status ?? "NOT CONNECTED";

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Overview · commerce + paid demand"
        title={riskCount > 0 ? `${formatNumber(riskCount)} inventory levels need attention.` : "Your synced operating picture is ready."}
        description="Shopify remains the commerce source of truth. Meta and TikTok can be connected now; recommendation intelligence stays visually reserved until its engine is enabled."
        actions={<><Link className="secondary-button" href="/app/recommendations">Recommendations preview</Link><Link className="secondary-button" href="/app/integrations">Data health</Link></>}
      />

      <section className="metric-card-grid">
        <MetricCard label="Available inventory" value={formatNumber(data.inventory.available)} detail={`${formatNumber(data.inventory.onHand)} on hand · ${formatNumber(data.inventory.committed)} committed`} tone="gold" />
        <MetricCard label="Low / out of stock" value={`${formatNumber(data.inventory.lowStockLevels)} / ${formatNumber(data.inventory.outOfStockLevels)}`} detail={`Tracked levels · threshold ≤ ${data.inventory.lowStockBelow}`} tone={riskCount ? "warn" : "good"} />
        <MetricCard label="Orders · 30d" value={formatNumber(data.commerce.orders)} detail={`${formatNumber(data.commerce.units)} current units · test orders excluded`} />
        <MetricCard label="Sales · 30d" value={formatMoney(data.commerce.totalSales, currency)} detail={`${formatMoney(data.commerce.refundedAmount, currency)} refunded`} tone="good" />
      </section>

      <section className="overview-health-row">
        <div><span>Products</span><strong>{formatNumber(data.catalog.products)}</strong><small>{data.catalog.draftProducts} draft · {data.catalog.archivedProducts} archived</small></div>
        <div><span>Variants</span><strong>{formatNumber(data.catalog.variants)}</strong><small>{data.catalog.trackedInventoryItems} tracked · {data.catalog.untrackedInventoryItems} untracked</small></div>
        <div><span>Incoming</span><strong>{formatNumber(data.inventory.incoming)}</strong><small>{formatNumber(data.inventory.reserved)} reserved</small></div>
        <div><span>Meta / TikTok</span><strong>{metaState} / {tiktokState}</strong><small>Connection state only · no decision API call</small></div>
        <div><span>Shopify freshness</span><strong>{relativeTime(status.data?.connection?.lastSyncedAt)}</strong><small>Reconciled {relativeTime(status.data?.connection?.lastReconciledAt)}</small></div>
      </section>

      <section className="surface-card recommendation-preview-card">
        <div className="surface-card-head">
          <div><span>Decision snapshot</span><h2>What Stride will look at first</h2></div>
          <Link className="text-action" href="/app/recommendations">Open preview →</Link>
        </div>
        <StatePanel
          eyebrow="RECOMMENDATIONS PREVIEW"
          title="The decision surface is staying in place, but the engine is not enabled yet."
          description="No recommendation endpoint is called from the workspace for now. When the intelligence engine is ready, this same area will fill with evidence-backed actions instead of changing the product layout again."
        />
      </section>

      <div className="overview-main-grid">
        <section className="surface-card">
          <div className="surface-card-head">
            <div><span>Supply watchlist</span><h2>Tracked inventory at or below 5</h2></div>
            <Link className="text-action" href="/app/inventory">View all inventory →</Link>
          </div>
          {risks.loading ? <div className="surface-loading">Loading supply risks…</div> : risks.error ? <div className="surface-error">{risks.error}</div> : risks.data?.items.length ? (
            <div className="table-wrap">
              <table className="premium-table">
                <thead><tr><th>State</th><th>Product / variant</th><th>Available</th><th>On hand</th><th>Committed</th><th>Location</th><th /></tr></thead>
                <tbody>{risks.data.items.map((row) => (
                  <tr key={row.id}>
                    <td><StatusBadge status={row.available <= 0 ? "OUT" : "LOW"} tone={row.available <= 0 ? "danger" : "warn"} /></td>
                    <td><div className="table-primary"><strong>{row.inventoryItem.variant.product.title}</strong><span>{row.inventoryItem.variant.title} · {row.inventoryItem.variant.sku ?? "No SKU"}</span></div></td>
                    <td className="numeric-cell"><strong>{row.available}</strong></td>
                    <td className="numeric-cell">{row.onHand}</td>
                    <td className="numeric-cell">{row.committed}</td>
                    <td>{row.location.name}</td>
                    <td><Link className="row-action" href={`/app/products/${row.inventoryItem.variant.product.id}`}>Inspect ↗</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <StatePanel title="No tracked inventory is under the threshold." description="Untracked inventory is intentionally not classified as out of stock." />}
        </section>

        <aside className="surface-card recent-orders-card">
          <div className="surface-card-head"><div><span>Recent commerce</span><h2>Orders</h2></div><Link className="text-action" href="/app/orders">All orders →</Link></div>
          <div className="compact-order-list">
            {orders.loading ? <div className="surface-loading">Loading orders…</div> : orders.data?.items.length ? orders.data.items.map((order) => (
              <Link href={`/app/orders/${order.id}`} key={order.id}>
                <div className="compact-order-top"><strong>{order.name}</strong><span>{formatMoney(order.currentTotalAmount, order.currencyCode)}</span></div>
                <div className="compact-order-meta"><span>{relativeTime(order.processedAt ?? order.shopifyCreatedAt)}</span><span>{order.currentQuantity} units</span>{order.refundCount ? <span>{order.refundCount} refund</span> : null}</div>
              </Link>
            )) : <StatePanel title="No imported orders yet." description="Run Shopify order-history backfill from Integrations." />}
          </div>
        </aside>
      </div>

      <section className="surface-card pipeline-overview-card">
        <div className="surface-card-head"><div><span>Shopify pipeline</span><h2>Commerce ingestion health</h2></div><Link className="text-action" href="/app/integrations">Manage →</Link></div>
        <div className="pipeline-overview-grid">
          <div><span>Connection</span><StatusBadge status={status.data?.connection?.status ?? "UNKNOWN"} /></div>
          <div><span>Catalog sync</span><strong>{relativeTime(status.data?.connection?.lastSyncedAt)}</strong></div>
          <div><span>Order history</span><StatusBadge status={status.data?.orderHistory?.status ?? "NOT RUN"} /></div>
          <div><span>Reconciliation</span><StatusBadge status={status.data?.reconciliation?.status ?? "NOT RUN"} /></div>
          <div><span>Next repair pass</span><strong>{relativeTime(status.data?.connection?.nextReconciliationAt)}</strong></div>
        </div>
      </section>
    </div>
  );
}
