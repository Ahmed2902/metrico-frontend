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
          eyebrow="Intelligence · overview"
          title="Connect Shopify to open the Stride workspace."
          description="Shopify is the commerce source of truth. Paid-demand channels add campaign and creative context after the store is connected."
        />
        <StatePanel
          eyebrow="SHOPIFY REQUIRED"
          title="Connect your store to start building the intelligence layer."
          description="Stride will sync catalog, inventory, locations, orders, and refunds before paid-demand context is added."
          action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>}
        />
      </div>
    );
  }

  if (summary.loading) {
    return (
      <div className="feature-page overview-page">
        <PageHeader eyebrow="Intelligence · overview" title="Building your operating picture." description="Reading the latest commerce and supply facts from Shopify." />
        <OverviewSkeleton />
      </div>
    );
  }

  if (summary.error || !summary.data) {
    return (
      <div className="feature-page overview-page">
        <PageHeader eyebrow="Intelligence · overview" title="Overview" description="Commerce truth, supply pressure, and paid-demand readiness." />
        <StatePanel
          tone="error"
          title="The operating summary is unavailable."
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
        eyebrow="Intelligence · command center"
        title={riskCount > 0 ? `${formatNumber(riskCount)} things need your attention.` : "Your commerce picture is under control."}
        description="One dense operating view for commerce, supply pressure, paid-demand readiness, and the decisions Stride will eventually automate."
        actions={
          <>
            <Link className="secondary-button" href="/app/ads">Advertising</Link>
            <Link className="secondary-button" href="/app/recommendations">Recommendations</Link>
          </>
        }
      />

      <section className="stride-dashboard-toolbar">
        <div>
          <i className="stride-live-dot" />
          <div>
            <strong>{store.name}</strong>
            <span>Shopify synced {relativeTime(status.data?.connection?.lastSyncedAt)} · {paidChannels} paid channel{paidChannels === 1 ? "" : "s"} connected</span>
          </div>
        </div>
        <div className="stride-toolbar-actions">
          <span className="stride-toolbar-chip">30 DAYS</span>
          <span className="stride-toolbar-chip">{currency}</span>
          <Link className="secondary-button" href="/app/integrations">Data health</Link>
        </div>
      </section>

      <section className="stride-kpi-grid" aria-label="Key commerce metrics">
        <Kpi label="Sales" value={formatMoney(data.commerce.totalSales, currency)} detail={`${formatNumber(data.commerce.orders)} orders · 30d`} tone="good" />
        <Kpi label="Orders" value={formatNumber(data.commerce.orders)} detail={`${formatNumber(data.commerce.units)} current units`} />
        <Kpi label="Available inventory" value={formatNumber(data.inventory.available)} detail={`${formatNumber(data.inventory.onHand)} on hand · ${formatNumber(data.inventory.committed)} committed`} tone="good" />
        <Kpi label="Supply pressure" value={formatNumber(riskCount)} detail={`${data.inventory.lowStockLevels} low · ${data.inventory.outOfStockLevels} out`} tone={riskCount ? "warn" : "good"} />
      </section>

      <div className="stride-dashboard-grid">
        <div className="stride-stack">
          <section className="stride-panel">
            <div className="stride-panel-head">
              <div>
                <span>Attention queue</span>
                <h2>What deserves attention now</h2>
              </div>
              <Link className="text-action" href="/app/recommendations">Open intelligence →</Link>
            </div>
            <div className="stride-decision-list">
              {riskCount > 0 ? (
                <Link className="stride-decision-row" href="/app/inventory">
                  <div className="stride-decision-icon warn">!</div>
                  <div className="stride-decision-copy">
                    <strong>{formatNumber(riskCount)} inventory levels are constraining demand readiness</strong>
                    <span>{formatNumber(data.inventory.outOfStockLevels)} out of stock and {formatNumber(data.inventory.lowStockLevels)} below the watch threshold.</span>
                  </div>
                  <div className="stride-decision-meta"><StatusBadge status="REVIEW" tone="warn" /><span>Supply</span></div>
                </Link>
              ) : (
                <div className="stride-decision-row">
                  <div className="stride-decision-icon good">✓</div>
                  <div className="stride-decision-copy">
                    <strong>No current supply warning at the active threshold</strong>
                    <span>Tracked inventory is currently clear of the low-stock watch level.</span>
                  </div>
                  <div className="stride-decision-meta"><StatusBadge status="CLEAR" tone="good" /><span>Supply</span></div>
                </div>
              )}

              <Link className="stride-decision-row" href={metaActive ? "/app/ads/meta" : "/app/integrations"}>
                <div className={`stride-decision-icon ${metaActive ? "good" : "warn"}`}>{metaActive ? "M" : "+"}</div>
                <div className="stride-decision-copy">
                  <strong>{metaActive ? "Meta Ads is feeding paid-demand context" : "Connect Meta Ads for campaign and creative context"}</strong>
                  <span>{metaActive ? "Campaigns, ad sets, ads, creatives, and daily insights are available to monitor." : "Stride cannot connect spend to product and inventory outcomes until the channel is attached."}</span>
                </div>
                <div className="stride-decision-meta"><StatusBadge status={metaActive ? "LIVE" : "CONNECT"} tone={metaActive ? "good" : "warn"} /><span>Meta</span></div>
              </Link>

              <Link className="stride-decision-row" href={tiktokActive ? "/app/ads/tiktok" : "/app/integrations"}>
                <div className={`stride-decision-icon ${tiktokActive ? "good" : "warn"}`}>{tiktokActive ? "T" : "+"}</div>
                <div className="stride-decision-copy">
                  <strong>{tiktokActive ? "TikTok Ads is feeding paid-demand context" : "Connect TikTok Ads to complete paid-demand coverage"}</strong>
                  <span>{tiktokActive ? "Campaign, ad group, ad, creative, and reporting entities are available." : "Attach the account before Stride can compare channel demand against Shopify truth."}</span>
                </div>
                <div className="stride-decision-meta"><StatusBadge status={tiktokActive ? "LIVE" : "CONNECT"} tone={tiktokActive ? "good" : "warn"} /><span>TikTok</span></div>
              </Link>
            </div>
          </section>

          <section className="stride-panel">
            <div className="stride-panel-head">
              <div>
                <span>Supply intelligence</span>
                <h2>Inventory that can interrupt demand</h2>
              </div>
              <Link className="text-action" href="/app/inventory">All inventory →</Link>
            </div>
            {risks.loading ? (
              <div className="surface-loading">Reading supply pressure…</div>
            ) : risks.error ? (
              <StatePanel tone="error" title="Supply watchlist could not be loaded." description={risks.error} />
            ) : risks.data?.items.length ? (
              <div className="stride-table-wrap">
                <table className="stride-table">
                  <thead><tr><th>Product</th><th>State</th><th>Available</th><th>Committed</th><th>Location</th><th /></tr></thead>
                  <tbody>{risks.data.items.map((row) => (
                    <tr key={row.id}>
                      <td><div className="primary"><strong>{row.inventoryItem.variant.product.title}</strong><span>{row.inventoryItem.variant.title} · {row.inventoryItem.variant.sku ?? "No SKU"}</span></div></td>
                      <td><StatusBadge status={row.available <= 0 ? "OUT" : "LOW"} tone={row.available <= 0 ? "danger" : "warn"} /></td>
                      <td className="num"><strong>{row.available}</strong></td>
                      <td className="num">{row.committed}</td>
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
        </div>

        <aside className="stride-stack">
          <section className="stride-panel">
            <div className="stride-panel-head">
              <div><span>Paid demand</span><h2>Channel status</h2></div>
              <Link className="text-action" href="/app/ads">Open →</Link>
            </div>
            <div className="stride-channel-list">
              <ChannelRow name="Meta Ads" description="Campaigns · creatives · daily insights" active={metaActive} href={metaActive ? "/app/ads/meta" : "/app/integrations"} />
              <ChannelRow name="TikTok Ads" description="Campaigns · creatives · reporting" active={tiktokActive} href={tiktokActive ? "/app/ads/tiktok" : "/app/integrations"} />
              <ChannelRow name="Google Ads" description="Planned paid-demand integration" active={false} href="/app/integrations" status="PLANNED" />
            </div>
          </section>

          <section className="stride-panel">
            <div className="stride-panel-head">
              <div><span>Recent commerce</span><h2>Latest orders</h2></div>
              <Link className="text-action" href="/app/orders">All →</Link>
            </div>
            <div className="stride-order-list">
              {orders.loading ? (
                <div className="surface-loading">Loading orders…</div>
              ) : orders.data?.items.length ? orders.data.items.map((order) => (
                <Link className="stride-order-row" href={`/app/orders/${order.id}`} key={order.id}>
                  <div><strong>{order.name}</strong><strong>{formatMoney(order.currentTotalAmount, order.currencyCode)}</strong></div>
                  <div><span>{relativeTime(order.processedAt ?? order.shopifyCreatedAt)}</span><small>{order.currentQuantity} units{order.refundCount ? ` · ${order.refundCount} refund` : ""}</small></div>
                </Link>
              )) : (
                <div className="surface-loading">No imported orders yet.</div>
              )}
            </div>
          </section>

          <section className="stride-panel">
            <div className="stride-panel-head">
              <div><span>Pipeline</span><h2>Data health</h2></div>
              <Link className="text-action" href="/app/integrations">Manage →</Link>
            </div>
            <div className="stride-health-list">
              <HealthRow label="Shopify" value={status.data?.connection?.status ?? "UNKNOWN"} />
              <HealthRow label="Catalog sync" value={relativeTime(status.data?.connection?.lastSyncedAt)} />
              <HealthRow label="Order history" value={status.data?.orderHistory?.status ?? "NOT RUN"} />
              <HealthRow label="Reconciliation" value={status.data?.reconciliation?.status ?? "NOT RUN"} />
            </div>
          </section>
        </aside>
      </div>

      <section className="stride-catalog-bar">
        <div><span>Products</span><strong>{formatNumber(data.catalog.products)}</strong><small>{data.catalog.draftProducts} draft · {data.catalog.archivedProducts} archived</small></div>
        <div><span>Variants</span><strong>{formatNumber(data.catalog.variants)}</strong><small>{data.catalog.trackedInventoryItems} tracked inventory</small></div>
        <div><span>Incoming</span><strong>{formatNumber(data.inventory.incoming)}</strong><small>{formatNumber(data.inventory.reserved)} reserved</small></div>
        <div><span>Refunded · 30d</span><strong>{formatMoney(data.commerce.refundedAmount, currency)}</strong><small>Shopify commerce truth</small></div>
        <Link href="/app/recommendations"><span>Decision layer</span><strong>Open preview ↗</strong><small>Recommendation engine remains read-only/preview</small></Link>
      </section>
    </div>
  );
}

function Kpi({ label, value, detail, tone }: { label: string; value: string; detail: string; tone?: "good" | "warn" }) {
  return (
    <div className="stride-kpi">
      <div className="stride-kpi-top"><span>{label}</span><i className={tone ?? ""} /></div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

function ChannelRow({ name, description, active, href, status }: { name: string; description: string; active: boolean; href: string; status?: string }) {
  return (
    <Link className="stride-channel-row" href={href}>
      <i className={active ? "good" : ""} />
      <div><strong>{name}</strong><span>{description}</span></div>
      <StatusBadge status={status ?? (active ? "LIVE" : "NOT CONNECTED")} tone={active ? "good" : undefined} />
    </Link>
  );
}

function HealthRow({ label, value }: { label: string; value: string }) {
  return <div className="stride-health-row"><span>{label}</span><strong>{value}</strong></div>;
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
