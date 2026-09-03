"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { InventoryResponse, OrdersResponse, ShopifyStatus, ShopifySummary } from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge, SourceLegend } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";

export function OverviewScreen() {
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const summary = useShopifyResource<ShopifySummary>(connected ? "/summary?lowStockBelow=5" : null);
  const inventory = useShopifyResource<InventoryResponse>(connected ? "/inventory?lowStockBelow=5&limit=8" : null);
  const orders = useShopifyResource<OrdersResponse>(connected ? "/orders?limit=6&isTest=false" : null);
  const status = useShopifyResource<ShopifyStatus>(connected ? "/status" : null);

  if (!store || !connected) {
    return (
      <div className="feature-page overview-page v1-overview-page">
        <PageHeader
          eyebrow="Overview · V1 decision workspace"
          title="Connect Shopify to establish business truth."
          description="Stride V1 starts from Shopify commerce history, then adds explicitly labeled Meta paid-media evidence and deterministic recommendations."
        />
        <StatePanel
          eyebrow="SHOPIFY REQUIRED"
          title="Connect the commerce source of truth first."
          description="Products, orders, refunds, costs and history coverage define what Stride is allowed to conclude. Meta evidence is layered on top rather than replacing Shopify facts."
          action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>}
        />
      </div>
    );
  }

  if (summary.loading) {
    return (
      <div className="feature-page overview-page v1-overview-page">
        <PageHeader eyebrow="Overview · V1 decision workspace" title="Reading Shopify business truth…" description="Building the current commerce snapshot without inventing comparison data." />
        <OverviewSkeleton />
      </div>
    );
  }

  if (summary.error || !summary.data) {
    return (
      <div className="feature-page overview-page v1-overview-page">
        <PageHeader eyebrow="Overview · V1 decision workspace" title="Overview" description="Historical commerce and paid-media intelligence." />
        <StatePanel tone="error" title="The Shopify summary is unavailable." description={summary.error ?? "No summary was returned."} action={<button className="secondary-button" onClick={() => void summary.reload()}>Retry</button>} />
      </div>
    );
  }

  const data = summary.data;
  const currency = store.currencyCode;
  const metaActive = store.metaConnection?.status === "ACTIVE";
  const inventoryWarnings = data.inventory.lowStockLevels + data.inventory.outOfStockLevels;
  const totalSales = Number(data.commerce.totalSales || 0);
  const aov = data.commerce.orders ? totalSales / data.commerce.orders : 0;
  const refunds = Number(data.commerce.refundedAmount || 0);
  const refundRate = totalSales > 0 ? (refunds / totalSales) * 100 : 0;

  return (
    <div className="feature-page overview-page v1-overview-page">
      <PageHeader
        eyebrow="Overview · historical decision intelligence"
        title="What changed, why it matters, what to inspect next."
        description="The current screen uses real Shopify state today. Cross-source comparison, deterministic risks and opportunities will switch to backend #41 read models as they land—without changing this information architecture again."
        actions={<><Link className="secondary-button" href="/app/ads">Advertising</Link><Link className="secondary-button" href="/app/intelligence">Intelligence</Link></>}
      />

      <section className="v1-overview-toolbar">
        <div>
          <i className="health-dot good" />
          <div><strong>{store.name}</strong><span>{store.ianaTimezone} · Shopify data through {relativeTime(status.data?.connection?.lastSyncedAt)}</span></div>
        </div>
        <div className="v1-overview-toolbar-meta">
          <span className="v1-range-chip">CURRENT 30D</span>
          <span className="v1-range-chip muted">COMPARISON PENDING BACKEND #41</span>
        </div>
      </section>

      <section className="v1-kpi-grid">
        <V1Kpi source="SHOPIFY" label="Shopify sales" value={formatMoney(data.commerce.totalSales, currency)} detail={`${formatNumber(data.commerce.orders)} orders · current summary window`} />
        <V1Kpi source="SHOPIFY" label="Orders" value={formatNumber(data.commerce.orders)} detail={`${formatNumber(data.commerce.units)} net units`} />
        <V1Kpi source="SHOPIFY" label="AOV" value={formatMoney(aov, currency)} detail="Shopify sales ÷ orders" />
        <V1Kpi source="SHOPIFY" label="Refund rate" value={`${refundRate.toFixed(1)}%`} detail={`${formatMoney(refunds, currency)} refunded`} />
      </section>

      <div className="v1-overview-grid">
        <section className="v1-data-surface v1-attention-surface">
          <div className="v1-data-toolbar">
            <div><span>Needs attention</span><h2>Decision feed status</h2></div>
            <Link className="text-action" href="/app/intelligence">Open feed →</Link>
          </div>
          <div className="v1-evidence-state">
            <div className="v1-evidence-icon">↗</div>
            <div>
              <strong>Deterministic V1 recommendations are waiting for backend #41.</strong>
              <p>Stride will rank observed campaign deterioration, underexposed products, mapping issues, margin traps and data-quality blockers only when the rule engine can persist its evidence and lifecycle.</p>
              <div className="v1-evidence-actions"><SourceBadge source="STRIDE" /><span>No predictive ML · no automatic Meta mutations</span></div>
            </div>
          </div>
          <div className="v1-evidence-row">
            <span>Current safe action</span>
            <strong>{metaActive ? "Inspect Meta delivery while the comparison engine is being built." : "Connect Meta Ads to complete the launch evidence set."}</strong>
            <Link href={metaActive ? "/app/ads/campaigns" : "/app/integrations"}>{metaActive ? "Open campaigns →" : "Connect Meta →"}</Link>
          </div>
        </section>

        <aside className="v1-data-surface v1-provider-surface">
          <div className="v1-data-toolbar"><div><span>Launch evidence</span><h2>Source health</h2></div><Link className="text-action" href="/app/settings/data-quality">Quality →</Link></div>
          <div className="v1-provider-row"><SourceBadge source="SHOPIFY" /><div><strong>Business truth</strong><span>Products, orders, refunds and current inventory diagnostics</span></div><StatusBadge status="ACTIVE" tone="good" /></div>
          <div className="v1-provider-row"><SourceBadge source="META" /><div><strong>Paid-media evidence</strong><span>Campaigns, ad sets, ads, creatives and provider attribution</span></div><StatusBadge status={metaActive ? "ACTIVE" : "NOT CONNECTED"} tone={metaActive ? "good" : "warn"} /></div>
          <div className="v1-provider-row secondary"><span className="v1-secondary-source">TikTok</span><div><strong>Secondary in V1</strong><span>Integration can remain available, but Shopify + Meta define the launch workspace.</span></div></div>
        </aside>
      </div>

      <div className="v1-overview-grid v1-overview-grid-bottom">
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Inventory · diagnostic only</span><h2>Current supply state</h2></div><Link className="text-action" href="/app/inventory">Open inventory →</Link></div>
          <div className="v1-inventory-trust-banner"><strong>Inventory trust has not been configured yet.</strong><span>{formatNumber(inventoryWarnings)} low/out-of-stock levels are shown diagnostically and do not drive spend recommendations until the merchant explicitly marks Shopify stock as trusted.</span><Link href="/app/settings/inventory">Configure trust →</Link></div>
          {inventory.loading ? <div className="surface-loading">Reading inventory…</div> : inventory.error ? <StatePanel tone="error" title="Inventory could not be loaded." description={inventory.error} /> : inventory.data?.items.length ? (
            <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Product</th><th>State</th><th>Available</th><th>Committed</th><th>Location</th></tr></thead><tbody>{inventory.data.items.map((row) => <tr key={row.id}><td><div className="v1-table-primary"><strong>{row.inventoryItem.variant.product.title}</strong><span>{row.inventoryItem.variant.title}</span></div></td><td><StatusBadge status={row.available <= 0 ? "OUT" : "LOW"} tone={row.available <= 0 ? "danger" : "warn"} /></td><td>{row.available}</td><td>{row.committed}</td><td>{row.location.name}</td></tr>)}</tbody></table></div>
          ) : <div className="surface-loading">No low-stock diagnostic rows at the current threshold.</div>}
        </section>

        <aside className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Recent commerce</span><h2>Latest Shopify orders</h2></div><Link className="text-action" href="/app/orders">All orders →</Link></div>
          <div className="v1-recent-orders">
            {orders.loading ? <div className="surface-loading">Loading orders…</div> : orders.data?.items.length ? orders.data.items.map((order) => <Link href={`/app/orders/${order.id}`} key={order.id}><div><strong>{order.name}</strong><span>{relativeTime(order.processedAt ?? order.shopifyCreatedAt)}</span></div><div><strong>{formatMoney(order.currentTotalAmount, order.currencyCode)}</strong><span>{order.currentQuantity} units</span></div></Link>) : <div className="surface-loading">No imported orders yet.</div>}
          </div>
        </aside>
      </div>

      <section className="v1-source-footer"><div><span>Provenance</span><strong>Every metric keeps its source.</strong></div><SourceLegend /></section>
    </div>
  );
}

function V1Kpi({ source, label, value, detail }: { source: "SHOPIFY" | "META" | "STRIDE" | "MAPPED"; label: string; value: string; detail: string }) {
  return <article className="v1-kpi"><div className="v1-kpi-head"><span>{label}</span><SourceBadge source={source} /></div><strong>{value}</strong><small>{detail}</small></article>;
}

function OverviewSkeleton() {
  return <div className="monitor-skeleton overview-skeleton" aria-label="Loading overview"><div className="monitor-skeleton-hero" /><div className="monitor-skeleton-grid"><i /><i /><i /><i /></div><div className="monitor-skeleton-table"><i /><i /><i /><i /></div></div>;
}
