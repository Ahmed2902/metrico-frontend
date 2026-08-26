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
      <div className="feature-page overview-page">
        <PageHeader
          eyebrow="Operations · overview"
          title="Your operating picture starts with Shopify."
          description="Connect the commerce source of truth first. Meta and TikTok can then add paid-demand context without replacing Shopify facts."
        />
        <StatePanel
          eyebrow="SHOPIFY REQUIRED"
          title="Connect your store to open Operations."
          description="Authorize Shopify and Stride will sync catalog, inventory, locations, orders, and refunds into the workspace."
          action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>}
        />
      </div>
    );
  }

  if (summary.loading) {
    return (
      <div className="feature-page overview-page">
        <PageHeader eyebrow="Operations · overview" title="Building your operating picture." description="Reading current commerce and supply facts from the normalized Shopify snapshot." />
        <OverviewSkeleton />
      </div>
    );
  }

  if (summary.error || !summary.data) {
    return (
      <div className="feature-page overview-page">
        <PageHeader eyebrow="Operations · overview" title="Overview" description="Commerce truth, supply pressure, and connected paid-demand channels." />
        <StatePanel
          tone="error"
          title="The Shopify operating summary is unavailable."
          description={summary.error ?? "No summary was returned."}
          action={<button className="secondary-button" onClick={() => void summary.reload()}>Retry</button>}
        />
      </div>
    );
  }

  const data = summary.data;
  const riskCount = data.inventory.lowStockLevels + data.inventory.outOfStockLevels;
  const currency = store.currencyCode;
  const metaActive = store.metaConnection?.status === "ACTIVE";
  const tiktokActive = store.tiktokConnection?.status === "ACTIVE";
  const paidChannels = Number(metaActive) + Number(tiktokActive);

  return (
    <div className="feature-page overview-page">
      <PageHeader
        eyebrow="Operations · commerce command center"
        title={riskCount > 0 ? `${formatNumber(riskCount)} inventory levels need attention.` : "Your commerce picture is in control."}
        description="A fast operating view of inventory pressure, recent commerce, data freshness, and the paid channels attached to this Shopify store."
        actions={
          <>
            <Link className="secondary-button" href="/app/ads">Advertising</Link>
            <Link className="secondary-button" href="/app/integrations">Data health</Link>
          </>
        }
      />

      <section className="operations-command-band">
        <div className="operations-command-copy">
          <span>STORE PULSE · 30 DAYS</span>
          <strong>{formatMoney(data.commerce.totalSales, currency)} in sales from {formatNumber(data.commerce.orders)} orders.</strong>
          <p>{formatNumber(data.commerce.units)} current units sold · {formatMoney(data.commerce.refundedAmount, currency)} refunded · {formatNumber(paidChannels)} paid channel{paidChannels === 1 ? "" : "s"} connected</p>
        </div>
        <div className="operations-command-freshness">
          <span>Shopify freshness</span>
          <strong>{relativeTime(status.data?.connection?.lastSyncedAt)}</strong>
          <small>Reconciled {relativeTime(status.data?.connection?.lastReconciledAt)}</small>
        </div>
      </section>

      <section className="metric-card-grid overview-metric-grid">
        <MetricCard
          label="Available inventory"
          value={formatNumber(data.inventory.available)}
          detail={`${formatNumber(data.inventory.onHand)} on hand · ${formatNumber(data.inventory.committed)} committed`}
          tone="good"
        />
        <MetricCard
          label="Supply pressure"
          value={formatNumber(riskCount)}
          detail={`${formatNumber(data.inventory.lowStockLevels)} low · ${formatNumber(data.inventory.outOfStockLevels)} out of stock`}
          tone={riskCount ? "warn" : "good"}
        />
        <MetricCard
          label="Orders · 30d"
          value={formatNumber(data.commerce.orders)}
          detail={`${formatNumber(data.commerce.units)} current units · test orders excluded`}
        />
        <MetricCard
          label="Sales · 30d"
          value={formatMoney(data.commerce.totalSales, currency)}
          detail={`${formatMoney(data.commerce.refundedAmount, currency)} refunded`}
          tone="good"
        />
      </section>

      <div className="overview-focus-grid">
        <section className="surface-card supply-focus-card">
          <div className="surface-card-head">
            <div><span>Supply watchlist</span><h2>Inventory that can interrupt demand</h2></div>
            <Link className="text-action" href="/app/inventory">Open inventory →</Link>
          </div>
          {risks.loading ? (
            <div className="surface-loading">Reading supply pressure…</div>
          ) : risks.error ? (
            <StatePanel tone="error" title="Supply watchlist could not be loaded." description={risks.error} />
          ) : risks.data?.items.length ? (
            <div className="table-wrap">
              <table className="premium-table overview-risk-table">
                <thead><tr><th>Product</th><th>State</th><th>Available</th><th>Committed</th><th>Location</th><th /></tr></thead>
                <tbody>{risks.data.items.map((row) => (
                  <tr key={row.id}>
                    <td><div className="table-primary"><strong>{row.inventoryItem.variant.product.title}</strong><span>{row.inventoryItem.variant.title} · {row.inventoryItem.variant.sku ?? "No SKU"}</span></div></td>
                    <td><StatusBadge status={row.available <= 0 ? "OUT" : "LOW"} tone={row.available <= 0 ? "danger" : "warn"} /></td>
                    <td className="numeric-cell"><strong>{row.available}</strong></td>
                    <td className="numeric-cell">{row.committed}</td>
                    <td>{row.location.name}</td>
                    <td><Link className="row-action" href={`/app/products/${row.inventoryItem.variant.product.id}`}>Inspect ↗</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : (
            <div className="overview-clear-state"><i>✓</i><div><strong>No tracked inventory is under the threshold.</strong><span>Supply pressure is clear at the current ≤ 5 unit watch level.</span></div></div>
          )}
        </section>

        <aside className="surface-card channel-pulse-card">
          <div className="surface-card-head">
            <div><span>Paid demand</span><h2>Channel pulse</h2></div>
            <Link className="text-action" href="/app/ads">Monitor →</Link>
          </div>
          <div className="channel-pulse-list">
            <ChannelPulse
              name="Meta Ads"
              description="Campaigns, ad sets, ads, creatives and daily Insights"
              active={metaActive}
              href={metaActive ? "/app/ads/meta" : "/app/integrations"}
            />
            <ChannelPulse
              name="TikTok Ads"
              description="Campaigns, ad groups, ads, creatives and daily reporting"
              active={tiktokActive}
              href={tiktokActive ? "/app/ads/tiktok" : "/app/integrations"}
            />
          </div>
          <div className="channel-pulse-footnote">
            <span>Read-only by default</span>
            <p>Monitoring does not change campaign budgets or statuses. Provider attribution remains provider-specific.</p>
          </div>
        </aside>
      </div>

      <div className="overview-secondary-grid">
        <section className="surface-card recent-orders-card">
          <div className="surface-card-head">
            <div><span>Recent commerce</span><h2>Latest orders</h2></div>
            <Link className="text-action" href="/app/orders">All orders →</Link>
          </div>
          <div className="compact-order-list">
            {orders.loading ? (
              <div className="surface-loading">Loading orders…</div>
            ) : orders.data?.items.length ? orders.data.items.map((order) => (
              <Link href={`/app/orders/${order.id}`} key={order.id}>
                <div className="compact-order-top"><strong>{order.name}</strong><span>{formatMoney(order.currentTotalAmount, order.currencyCode)}</span></div>
                <div className="compact-order-meta"><span>{relativeTime(order.processedAt ?? order.shopifyCreatedAt)}</span><span>{order.currentQuantity} units</span>{order.refundCount ? <span>{order.refundCount} refund</span> : null}</div>
              </Link>
            )) : (
              <StatePanel title="No imported orders yet." description="Order history will appear here after the Shopify history import is available." />
            )}
          </div>
        </section>

        <section className="surface-card data-health-card">
          <div className="surface-card-head">
            <div><span>Commerce pipeline</span><h2>Data health</h2></div>
            <Link className="text-action" href="/app/integrations">Manage →</Link>
          </div>
          <div className="data-health-list">
            <HealthRow label="Shopify connection" value={status.data?.connection?.status ?? "UNKNOWN"} badge />
            <HealthRow label="Catalog sync" value={relativeTime(status.data?.connection?.lastSyncedAt)} />
            <HealthRow label="Order history" value={status.data?.orderHistory?.status ?? "NOT RUN"} badge />
            <HealthRow label="Reconciliation" value={status.data?.reconciliation?.status ?? "NOT RUN"} badge />
            <HealthRow label="Next repair pass" value={relativeTime(status.data?.connection?.nextReconciliationAt)} />
          </div>
        </section>
      </div>

      <section className="overview-catalog-strip">
        <div><span>Products</span><strong>{formatNumber(data.catalog.products)}</strong><small>{data.catalog.draftProducts} draft · {data.catalog.archivedProducts} archived</small></div>
        <div><span>Variants</span><strong>{formatNumber(data.catalog.variants)}</strong><small>{data.catalog.trackedInventoryItems} tracked · {data.catalog.untrackedInventoryItems} untracked</small></div>
        <div><span>Incoming</span><strong>{formatNumber(data.inventory.incoming)}</strong><small>{formatNumber(data.inventory.reserved)} reserved</small></div>
        <div><span>Decision layer</span><strong>Preview only</strong><small>No recommendation API call from Overview</small></div>
        <Link href="/app/recommendations"><span>Recommendations</span><strong>Open preview ↗</strong><small>Reserved UI while the engine is disabled</small></Link>
      </section>
    </div>
  );
}

function ChannelPulse({ name, description, active, href }: { name: string; description: string; active: boolean; href: string }) {
  return (
    <Link className="channel-pulse-row" href={href}>
      <i className={active ? "good" : ""} />
      <div><strong>{name}</strong><span>{description}</span></div>
      <div><StatusBadge status={active ? "ACTIVE" : "NOT CONNECTED"} /><small>{active ? "Open monitor ↗" : "Connect ↗"}</small></div>
    </Link>
  );
}

function HealthRow({ label, value, badge = false }: { label: string; value: string; badge?: boolean }) {
  return <div className="data-health-row"><span>{label}</span>{badge ? <StatusBadge status={value} /> : <strong>{value}</strong>}</div>;
}

function OverviewSkeleton() {
  return (
    <div className="monitor-skeleton overview-skeleton" aria-label="Loading overview">
      <div className="monitor-skeleton-hero" />
      <div className="monitor-skeleton-grid"><i /><i /><i /><i /></div>
      <div className="monitor-skeleton-table"><i /><i /><i /><i /></div>
    </div>
  );
}
