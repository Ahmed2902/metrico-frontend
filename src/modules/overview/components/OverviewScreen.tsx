"use client";

import Link from "next/link";
import { PerformanceTrendChart } from "@/modules/analytics/components/PerformanceTrendChart";
import { formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { getPixelBehaviorOverview } from "@/modules/pixel/pixel.api";
import { pixelLiveRange } from "@/modules/pixel/pixel-live-range";
import { useSession } from "@/modules/session/SessionProvider";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { ComparisonBars } from "@/shared/components/analytics/ComparisonBars";
import { KpiCard } from "@/shared/components/analytics/KpiCard";
import { RankedBars } from "@/shared/components/analytics/RankedBars";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { getOverviewDashboard } from "../overview.api";

export function OverviewScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const dashboard = useApiResource(
    storeId ? `analytics-dashboard:${storeId}` : null,
    ({ fresh }) => getOverviewDashboard(storeId!, { fresh }),
  );
  const pixelInstalled = store?.pixelInstallation?.status === "ACTIVE";
  const liveRange = pixelLiveRange(store?.ianaTimezone ?? "UTC", 30);
  const pixelBehavior = useApiResource(
    storeId && pixelInstalled ? `overview-pixel:${storeId}:${liveRange.from}:${liveRange.to}` : null,
    () => getPixelBehaviorOverview(storeId!, liveRange),
  );

  if (!store) return null;

  if (dashboard.loading && !dashboard.data) {
    return (
      <div className="feature-page stride-v2-home">
        <PageHeader eyebrow="Workspace" title="Home" description="Loading the signals that matter right now." />
        <StatePanel title="Building your operating picture…" description="Commerce, paid media, inventory and storefront evidence are loading together." />
      </div>
    );
  }

  if (dashboard.error || !dashboard.data) {
    return (
      <div className="feature-page stride-v2-home">
        <PageHeader eyebrow="Workspace" title="Home" description="Your business pulse and the decisions that need attention." />
        <StatePanel tone="error" title="Home could not be loaded." description={dashboard.error ?? "No dashboard was returned."} action={<button className="secondary-button" onClick={() => void dashboard.reload()}>Retry</button>} />
      </div>
    );
  }

  const data = dashboard.data.overview;
  if (!data.availability.shopify.connected) {
    return (
      <div className="feature-page stride-v2-home">
        <PageHeader eyebrow="Workspace" title="Home" description="Connect Shopify first so Stride can establish business truth." />
        <StatePanel eyebrow="SHOPIFY REQUIRED" title="Connect Shopify to begin." description="Products, orders, refunds, inventory and costs establish the commerce source of truth." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} />
      </div>
    );
  }

  const current = data.commerce.current;
  const metaCurrency = data.advertising.find((item) => item.currency === data.currency) ?? data.advertising[0] ?? null;
  const intelligence = dashboard.data.sections.intelligence;
  const inventory = dashboard.data.sections.inventory;
  const performance = dashboard.data.sections.performance;
  const recommendations = intelligence.available ? intelligence.data.recommendations : [];
  const highPriority = intelligence.available ? intelligence.data.highPriorityCount : 0;
  const behaviorReport = pixelBehavior.data;
  const behavior = behaviorReport?.current;
  const pixelUnavailable = pixelInstalled && Boolean(pixelBehavior.error);
  const inventoryItems = inventory.available ? inventory.data.items.slice(0, 7) : [];
  const revenueTrend = performance.available ? performance.data.points.map((point) => point.commerce.netOrderValue) : [];
  const orderTrend = performance.available ? performance.data.points.map((point) => point.commerce.orders) : [];
  const spendTrend = performance.available ? performance.data.points.map((point) => point.advertising.spend) : [];

  return (
    <div className="feature-page stride-v2-home">
      <PageHeader
        eyebrow="Workspace"
        title="Home"
        description="The business pulse, period-over-period movement, and the decisions that deserve attention now."
        actions={<>
          <span className="text-xs opacity-60">Shopify synced {relativeTime(data.availability.shopify.lastStoreSyncedAt)}</span>
          <button className="secondary-button" type="button" disabled={dashboard.loading} onClick={() => void Promise.all([dashboard.reload(), pixelBehavior.reload()])}>Refresh</button>
          <Link className="primary-button" href="/app/intelligence">Review decisions</Link>
        </>}
      />

      <section className="stride-kpi-grid" aria-label="Business performance summary">
        <KpiCard
          label="Net revenue"
          value={formatMoney(current.netOrderValue, data.currency)}
          change={data.commerce.change.netOrderValue}
          detail={`${formatNumber(current.orders)} orders`}
          sparkline={revenueTrend}
          tone="teal"
        />
        <KpiCard
          label="Contribution after ads"
          value={data.profitability.current.contributionAfterAds == null ? "Unavailable" : formatMoney(data.profitability.current.contributionAfterAds, data.currency)}
          change={data.profitability.change.contributionAfterAds}
          detail={`${Math.round(data.profitability.current.costCoverage * 100)}% cost coverage`}
          tone="blue"
        />
        <KpiCard
          label="Orders"
          value={formatNumber(current.orders)}
          change={data.commerce.change.orders}
          detail={`${formatNumber(current.units)} units sold`}
          sparkline={orderTrend}
          tone="purple"
        />
        <KpiCard
          label="Average order value"
          value={current.aov == null ? "—" : formatMoney(current.aov, data.currency)}
          change={data.commerce.change.aov}
          detail="Shopify order value"
          tone="amber"
        />
        <KpiCard
          label="Blended MER"
          value={formatRatio(data.blended.current.mer)}
          change={data.blended.change.mer}
          detail="Shopify value ÷ same-currency Meta spend"
          tone="teal"
        />
        <KpiCard
          label={pixelInstalled ? "Store conversion" : "Meta spend"}
          value={pixelInstalled ? formatPercent(behavior?.linkedPurchaseRate ?? null) : metaCurrency ? formatMoney(metaCurrency.current.spend, metaCurrency.currency) : "No data"}
          change={pixelInstalled ? behaviorReport?.change.linkedPurchaseRate ?? null : metaCurrency?.change.spend ?? null}
          detail={pixelInstalled ? `${formatNumber(behavior?.sessions ?? 0)} observed sessions` : metaCurrency ? `${formatNumber(metaCurrency.current.impressions)} impressions` : "Connect Meta for paid evidence"}
          sparkline={!pixelInstalled ? spendTrend : undefined}
          tone="rose"
        />
      </section>

      {pixelUnavailable ? (
        <StatePanel
          tone="error"
          eyebrow="STOREFRONT EVIDENCE"
          title="Stride Pixel analytics are temporarily unavailable."
          description={pixelBehavior.error ?? "The Pixel installation is active, but its current behavior summary could not be loaded. Stride is not treating missing storefront evidence as healthy data."}
          action={<button className="secondary-button" type="button" onClick={() => void pixelBehavior.reload()}>Retry Pixel analytics</button>}
        />
      ) : null}

      <div className="stride-chart-grid">
        <div>{performance.available ? <PerformanceTrendChart data={performance.data} /> : <StatePanel title="Performance trend is temporarily unavailable." description="Core metrics are still available. Refresh to retry the chart series." action={<button className="secondary-button" onClick={() => void dashboard.reload()}>Retry trend</button>} />}</div>
        <ChartCard
          eyebrow="Period comparison"
          title="What moved"
          description="Current period against the immediately preceding window."
          action={<Link className="text-action" href="/app/analytics">Explore analytics →</Link>}
        >
          <ComparisonBars items={[
            { label: "Net revenue", current: current.netOrderValue, previous: data.commerce.comparison.netOrderValue, currentLabel: formatMoney(current.netOrderValue, data.currency), previousLabel: formatMoney(data.commerce.comparison.netOrderValue, data.currency), tone: "teal" },
            { label: "Orders", current: current.orders, previous: data.commerce.comparison.orders, currentLabel: formatNumber(current.orders), previousLabel: formatNumber(data.commerce.comparison.orders), tone: "blue" },
            { label: "Meta spend", current: metaCurrency?.current.spend ?? 0, previous: metaCurrency?.comparison.spend ?? 0, currentLabel: metaCurrency ? formatMoney(metaCurrency.current.spend, metaCurrency.currency) : "—", previousLabel: metaCurrency ? formatMoney(metaCurrency.comparison.spend, metaCurrency.currency) : "—", tone: "purple" },
            { label: "Refunds", current: current.refunds, previous: data.commerce.comparison.refunds, currentLabel: formatMoney(current.refunds, data.currency), previousLabel: formatMoney(data.commerce.comparison.refunds, data.currency), tone: "rose" },
          ]} />
        </ChartCard>
      </div>

      <div className="stride-v2-home-grid">
        <section className="stride-v2-home-attention">
          <div className="stride-v2-section-head">
            <div><span>{highPriority ? `${highPriority} high-priority finding${highPriority === 1 ? "" : "s"}` : "Priority"}</span><h2>What needs attention</h2></div>
            <Link className="text-action" href="/app/intelligence">Open all decisions →</Link>
          </div>
          {!intelligence.available ? (
            <StatePanel tone="error" title="Decision intelligence is unavailable." description="Commerce analytics are still available; retry from Decisions." />
          ) : recommendations.length ? (
            <div className="stride-v2-attention-list">
              {recommendations.slice(0, 5).map((item) => (
                <Link className="stride-v2-attention-row" href="/app/intelligence" key={`${item.ruleId}:${item.entityId ?? item.title}`}>
                  <span>{titleCase(item.category)}</span>
                  <div>
                    <strong>{item.title}</strong>
                    <small>{item.summary}</small>
                    <small><b>Next:</b> {item.decisionMessage ?? item.suggestedAction}</small>
                  </div>
                  <StatusBadge status={item.decisionAction ?? item.severity} tone={item.severity === "CRITICAL" || item.severity === "HIGH" ? "danger" : item.severity === "MEDIUM" ? "warn" : "neutral"} />
                </Link>
              ))}
            </div>
          ) : (
            <StatePanel title="Nothing urgent right now." description="No current deterministic rule crossed a high-priority threshold." />
          )}
        </section>

        <aside className="stride-v2-home-health">
          <div className="stride-v2-section-head">
            <div><span>Trust</span><h2>Data health</h2></div>
            <Link className="text-action" href="/app/settings/data-quality">Details →</Link>
          </div>
          <div className="stride-v2-health-stack">
            <HealthItem tone={data.availability.shopify.orderHistory.syncReady ? "good" : "warn"} title="Shopify" detail={data.availability.shopify.orderHistory.syncReady ? "Business truth ready" : "Order history needs attention"} meta={relativeTime(data.availability.shopify.lastStoreSyncedAt)} />
            <HealthItem tone={data.availability.meta.connected ? "good" : "warn"} title="Meta Ads" detail={data.availability.meta.connected ? `${data.availability.meta.selectedAdAccounts} selected account${data.availability.meta.selectedAdAccounts === 1 ? "" : "s"}` : "Not connected"} meta={data.availability.meta.connected ? relativeTime(data.availability.meta.lastInsightsSyncedAt) : "—"} />
            <HealthItem tone={pixelInstalled && !pixelUnavailable ? "good" : "warn"} title="Stride Pixel" detail={!pixelInstalled ? "Not active" : pixelUnavailable ? "Analytics unavailable" : `${behavior ? formatNumber(behavior.sessions) : "Loading"} recent sessions`} meta={!pixelInstalled ? "—" : pixelUnavailable ? "Needs retry" : relativeTime(store.pixelInstallation?.lastEventAt)} />
            <HealthItem tone={data.availability.inventoryMode === "TRUSTED" ? "good" : "warn"} title="Inventory" detail={data.availability.inventoryMode === "TRUSTED" ? "Trusted for decisions" : "Visible, not trusted for rules"} meta={titleCase(data.availability.inventoryMode)} />
          </div>
        </aside>
      </div>

      <div className="stride-chart-grid-even stride-chart-grid">
        <ChartCard eyebrow="Supply" title="Inventory pressure" description="Products with the least available cover among the rows Stride can currently evaluate." action={<Link className="text-action" href="/app/inventory">Open inventory →</Link>}>
          {!inventory.available ? <p className="stride-chart-empty">Inventory context is unavailable.</p> : (
            <RankedBars items={inventoryItems
              .slice()
              .sort((a, b) => (a.daysCover ?? Number.MAX_SAFE_INTEGER) - (b.daysCover ?? Number.MAX_SAFE_INTEGER))
              .map((row) => ({
                label: row.product.title,
                value: row.unitsPerDay > 0 ? Math.max(0, 45 - (row.daysCover ?? 45)) : 0,
                displayValue: row.daysCover == null ? "No velocity" : `${row.daysCover.toFixed(1)}d cover`,
                detail: `${formatNumber(row.available)} available · ${row.unitsPerDay.toFixed(2)}/day`,
                tone: row.daysCover != null && row.daysCover < 7 ? "rose" : row.daysCover != null && row.daysCover < 14 ? "amber" : "teal",
              }))} />
          )}
        </ChartCard>

        <ChartCard eyebrow="Paid media" title="Advertising pulse" description="Provider evidence kept separate from Shopify commerce truth." action={<Link className="text-action" href="/app/ads">Open advertising →</Link>}>
          {metaCurrency ? (
            <ComparisonBars items={[
              { label: "Spend", current: metaCurrency.current.spend, previous: metaCurrency.comparison.spend, currentLabel: formatMoney(metaCurrency.current.spend, metaCurrency.currency), previousLabel: formatMoney(metaCurrency.comparison.spend, metaCurrency.currency), tone: "purple" },
              { label: "Purchase value", current: metaCurrency.current.purchaseValue, previous: metaCurrency.comparison.purchaseValue, currentLabel: formatMoney(metaCurrency.current.purchaseValue, metaCurrency.currency), previousLabel: formatMoney(metaCurrency.comparison.purchaseValue, metaCurrency.currency), tone: "teal" },
              { label: "Clicks", current: metaCurrency.current.clicks, previous: metaCurrency.comparison.clicks, currentLabel: formatNumber(metaCurrency.current.clicks), previousLabel: formatNumber(metaCurrency.comparison.clicks), tone: "blue" },
            ]} />
          ) : <p className="stride-chart-empty">No same-currency Meta evidence is available.</p>}
        </ChartCard>
      </div>

      <section className="v1-context-bar" aria-label="Secondary workspace tools">
        <div className="v1-context-main"><strong>{store.name}</strong><span>{data.window.current.from} → {data.window.current.to} · compare {data.window.comparison.from} → {data.window.comparison.to}</span></div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Link className="secondary-button" href="/app/products">Products</Link>
          <Link className="secondary-button" href="/app/collections">Collections</Link>
          <Link className="secondary-button" href="/app/customers">Customers</Link>
          <Link className="secondary-button" href="/app/orders">Orders</Link>
        </div>
      </section>

      {data.profitability.excludedMetaCurrencies.length ? (
        <StatePanel eyebrow="CURRENCY ISOLATION" title="Some Meta currencies are excluded from blended economics." description={`Excluded currencies: ${data.profitability.excludedMetaCurrencies.join(", ")}. Stride does not silently convert or combine them.`} />
      ) : null}
    </div>
  );
}

function HealthItem({ tone, title, detail, meta }: { tone: "good" | "warn"; title: string; detail: string; meta: string }) {
  return <div className={`stride-v2-health-item ${tone}`}><i /><div><strong>{title}</strong><small>{detail}</small></div><span>{meta}</span></div>;
}
