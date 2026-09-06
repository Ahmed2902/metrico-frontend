"use client";

import Link from "next/link";
import { getOverviewAnalytics, getInventoryAnalytics } from "@/modules/analytics/analytics.api";
import { AnalyticsKpi } from "@/modules/analytics/components/AnalyticsKpi";
import { formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { getIntelligenceSnapshot } from "@/modules/intelligence/intelligence.api";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { OrdersResponse } from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge, SourceLegend } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime, titleCase } from "@/shared/lib/format";

export function OverviewScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const overview = useApiResource(
    storeId ? `analytics-overview:${storeId}` : null,
    () => getOverviewAnalytics(storeId!, { days: 30 }),
  );
  const intelligence = useApiResource(
    storeId ? `overview-intelligence:${storeId}` : null,
    () => getIntelligenceSnapshot(storeId!),
  );
  const inventory = useApiResource(
    storeId ? `overview-inventory:${storeId}` : null,
    () => getInventoryAnalytics(storeId!, { days: 30, page: 1, limit: 8 }),
  );
  const shopifyConnected = store?.shopifyConnection?.status === "ACTIVE";
  const orders = useShopifyResource<OrdersResponse>(shopifyConnected ? "/orders?limit=6&isTest=false" : null);

  if (!store) return null;

  if (overview.loading && !overview.data) {
    return (
      <div className="feature-page overview-page v1-overview-page">
        <PageHeader eyebrow="Overview · historical decision intelligence" title="Reading the decision workspace…" description="Loading Shopify commerce, same-currency Meta evidence and the immediately preceding comparison period." />
        <OverviewSkeleton />
      </div>
    );
  }

  if (overview.error || !overview.data) {
    return (
      <div className="feature-page overview-page v1-overview-page">
        <PageHeader eyebrow="Overview · historical decision intelligence" title="Overview" description="Historical commerce and paid-media intelligence." />
        <StatePanel tone="error" title="The analytics overview is unavailable." description={overview.error ?? "No overview was returned."} action={<button className="secondary-button" onClick={() => void overview.reload()}>Retry</button>} />
      </div>
    );
  }

  const data = overview.data;
  if (!data.availability.shopify.connected) {
    return (
      <div className="feature-page overview-page v1-overview-page">
        <PageHeader eyebrow="Overview · V1 decision workspace" title="Connect Shopify to establish business truth." description="Stride starts with Shopify commerce history, then layers explicitly labeled Meta provider evidence and deterministic findings." />
        <StatePanel eyebrow="SHOPIFY REQUIRED" title="Connect the commerce source of truth first." description="Products, orders, refunds and costs define what Stride is allowed to conclude." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} />
      </div>
    );
  }

  const current = data.commerce.current;
  const metaCurrency = data.advertising.find((item) => item.currency === data.currency);
  const recommendations = intelligence.data?.recommendations ?? [];
  const criticalOrHigh = recommendations.filter((item) => item.severity === "CRITICAL" || item.severity === "HIGH").length;

  return (
    <div className="feature-page overview-page v1-overview-page">
      <PageHeader
        eyebrow="Overview · historical decision intelligence"
        title="What changed, why it matters, what to inspect next."
        description="A stable backend read model now compares Shopify outcomes and same-currency Meta evidence against the immediately preceding period. Derived metrics keep their methodology visible."
        actions={<><Link className="secondary-button" href="/app/ads">Advertising</Link><Link className="secondary-button" href="/app/intelligence">Intelligence</Link></>}
      />

      <section className="v1-overview-toolbar">
        <div>
          <i className="health-dot good" />
          <div><strong>{store.name}</strong><span>{store.ianaTimezone} · Shopify synced {relativeTime(data.availability.shopify.lastStoreSyncedAt)}</span></div>
        </div>
        <div className="v1-overview-toolbar-meta">
          <span className="v1-range-chip">{data.window.current.from} → {data.window.current.to}</span>
          <span className="v1-range-chip muted">vs {data.window.comparison.from} → {data.window.comparison.to}</span>
        </div>
      </section>

      <section className="v1-kpi-grid">
        <AnalyticsKpi source="SHOPIFY" label="Net order value" value={formatMoney(current.netOrderValue, data.currency)} change={data.commerce.change.netOrderValue} detail={`${formatNumber(current.orders)} orders · after current-state returns`} />
        <AnalyticsKpi source="SHOPIFY" label="Orders" value={formatNumber(current.orders)} change={data.commerce.change.orders} detail={`${formatNumber(current.units)} units`} />
        <AnalyticsKpi source="STRIDE" label="Blended MER" value={formatRatio(data.blended.current.mer)} change={data.blended.change.mer} detail="Shopify current order value ÷ same-currency Meta spend" />
        <AnalyticsKpi source="STRIDE" label="Contribution after ads" value={data.profitability.current.contributionAfterAds == null ? "Unavailable" : formatMoney(data.profitability.current.contributionAfterAds, data.currency)} change={data.profitability.change.contributionAfterAds} detail={`${formatPercent(data.profitability.current.costCoverage)} unit-cost coverage`} />
      </section>

      <div className="v1-overview-grid">
        <section className="v1-data-surface v1-attention-surface">
          <div className="v1-data-toolbar"><div><span>Decision intelligence</span><h2>What deserves attention</h2></div><Link className="text-action" href="/app/intelligence">Open feed →</Link></div>
          {intelligence.loading ? <div className="surface-loading">Evaluating deterministic rules…</div> : intelligence.error ? <StatePanel tone="error" title="Intelligence is temporarily unavailable." description={intelligence.error} /> : recommendations.length ? (
            <div>
              {recommendations.slice(0, 4).map((item) => (
                <Link className="v1-evidence-row" href="/app/intelligence" key={`${item.ruleId}:${item.entityId ?? item.title}`}>
                  <span>{titleCase(item.category)}</span>
                  <strong>{item.title}</strong>
                  <StatusBadge status={item.severity} tone={item.severity === "CRITICAL" || item.severity === "HIGH" ? "danger" : item.severity === "MEDIUM" ? "warn" : "neutral"} />
                </Link>
              ))}
            </div>
          ) : <div className="v1-evidence-state"><div className="v1-evidence-icon">✓</div><div><strong>No deterministic recommendation rules fired.</strong><p>This is a real empty state for the current evidence window. Data Quality remains visible if coverage limits the analysis.</p></div></div>}
          <div className="v1-evidence-row"><span>Priority</span><strong>{criticalOrHigh ? `${criticalOrHigh} high/critical findings require review.` : "No high/critical findings in the current snapshot."}</strong><Link href="/app/settings/data-quality">Quality →</Link></div>
        </section>

        <aside className="v1-data-surface v1-provider-surface">
          <div className="v1-data-toolbar"><div><span>Evidence readiness</span><h2>Source health</h2></div><Link className="text-action" href="/app/settings/data-quality">Quality →</Link></div>
          <div className="v1-provider-row"><SourceBadge source="SHOPIFY" /><div><strong>Business truth</strong><span>{data.availability.shopify.orderHistory.syncReady ? "Historical order sync available" : "Order history needs attention"} · {data.availability.shopify.orderHistory.authorization === "ALL_ORDERS" ? "all-order authorization" : "recent-order authorization"}</span></div><StatusBadge status={data.availability.shopify.orderHistory.syncReady ? "READY" : "LIMITED"} tone={data.availability.shopify.orderHistory.syncReady ? "good" : "warn"} /></div>
          <div className="v1-provider-row"><SourceBadge source="META" /><div><strong>Paid-media evidence</strong><span>{data.availability.meta.selectedAdAccounts} selected account{data.availability.meta.selectedAdAccounts === 1 ? "" : "s"} · insights {relativeTime(data.availability.meta.lastInsightsSyncedAt)}</span></div><StatusBadge status={data.availability.meta.connected ? "ACTIVE" : "NOT CONNECTED"} tone={data.availability.meta.connected ? "good" : "warn"} /></div>
          <div className="v1-provider-row"><SourceBadge source="MAPPED" /><div><strong>Same-currency Meta</strong><span>{metaCurrency ? `${formatMoney(metaCurrency.current.spend, data.currency)} provider spend in current window` : "No same-currency Meta evidence"}</span></div><StatusBadge status={metaCurrency ? "AVAILABLE" : "NO DATA"} tone={metaCurrency ? "good" : "neutral"} /></div>
          <div className="v1-provider-row"><SourceBadge source="STRIDE" /><div><strong>Inventory mode</strong><span>Inventory evidence is {data.availability.inventoryMode.toLowerCase()} for recommendation rules.</span></div><StatusBadge status={data.availability.inventoryMode} tone={data.availability.inventoryMode === "TRUSTED" ? "good" : data.availability.inventoryMode === "UNRELIABLE" ? "warn" : "neutral"} /></div>
        </aside>
      </div>

      {data.profitability.excludedMetaCurrencies.length ? <StatePanel eyebrow="CURRENCY ISOLATION" title="Some Meta currencies are excluded from blended economics." description={`Excluded currencies: ${data.profitability.excludedMetaCurrencies.join(", ")}. Stride does not silently convert or combine them.`} /> : null}

      <div className="v1-overview-grid v1-overview-grid-bottom">
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Inventory · current state + observed velocity</span><h2>Supply context</h2></div><Link className="text-action" href="/app/inventory">Open inventory →</Link></div>
          <div className="v1-inventory-trust-banner"><strong>Inventory Intelligence: {titleCase(data.availability.inventoryMode)}</strong><span>{data.availability.inventoryMode === "TRUSTED" ? "Days cover may be used by deterministic rules because the merchant marked Shopify inventory reliable." : "Inventory stays visible, but stock-driven recommendations remain disabled unless the merchant marks it trusted."}</span><Link href="/app/settings/inventory">Configure trust →</Link></div>
          {inventory.loading ? <div className="surface-loading">Reading inventory analytics…</div> : inventory.error ? <StatePanel tone="error" title="Inventory analytics could not be loaded." description={inventory.error} /> : inventory.data?.items.length ? (
            <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Product / variant</th><th>Available</th><th>Incoming</th><th>30d units</th><th>Observed velocity</th><th>Days cover</th></tr></thead><tbody>{inventory.data.items.map((row) => <tr key={row.inventoryItemId}><td><div className="v1-table-primary"><strong>{row.product.title}</strong><span>{row.variant.displayName ?? row.variant.title}</span></div></td><td>{formatNumber(row.available)}</td><td>{formatNumber(row.incoming)}</td><td>{formatNumber(row.unitsSoldInWindow)}</td><td>{row.unitsPerDay.toFixed(2)}/day</td><td>{row.daysCover == null ? "Not used" : `${row.daysCover.toFixed(1)}d`}</td></tr>)}</tbody></table></div>
          ) : <div className="surface-loading">No inventory rows are available.</div>}
        </section>

        <aside className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Recent commerce</span><h2>Latest Shopify orders</h2></div><Link className="text-action" href="/app/orders">All orders →</Link></div>
          <div className="v1-recent-orders">
            {orders.loading ? <div className="surface-loading">Loading orders…</div> : orders.error ? <StatePanel tone="error" title="Recent orders could not be loaded." description={orders.error} /> : orders.data?.items.length ? orders.data.items.map((order) => <Link href={`/app/orders/${order.id}`} key={order.id}><div><strong>{order.name}</strong><span>{relativeTime(order.processedAt ?? order.shopifyCreatedAt)}</span></div><div><strong>{formatMoney(order.currentTotalAmount, order.currencyCode)}</strong><span>{order.currentQuantity} units</span></div></Link>) : <div className="surface-loading">No imported orders yet.</div>}
          </div>
        </aside>
      </div>

      <section className="v1-source-footer"><div><span>Provenance</span><strong>Every metric keeps its source and methodology.</strong><small>{data.methodology.profitLabel.replaceAll("_", " ").toLowerCase()}</small></div><SourceLegend /></section>
    </div>
  );
}

function OverviewSkeleton() {
  return <div className="monitor-skeleton overview-skeleton" aria-label="Loading overview"><div className="monitor-skeleton-hero" /><div className="monitor-skeleton-grid"><i /><i /><i /><i /></div><div className="monitor-skeleton-table"><i /><i /><i /><i /></div></div>;
}
