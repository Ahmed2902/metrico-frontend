"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getUnifiedDecisions, getUnifiedHome, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import type { UnifiedProvider } from "@/modules/analytics/unified-analytics.types";
import { ProductQuickViewDrawer } from "@/modules/products/components/ProductQuickViewDrawer";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodLabel,
  analyticsPeriodPreset,
  analyticsPeriodRangeKey,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { MetricCard } from "@/shared/components/analytics/MetricCard";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getOverviewDashboard } from "../overview.api";

const PROVIDER_ORDER: Record<UnifiedProvider, number> = {
  META: 0,
  TIKTOK: 1,
  GOOGLE_ADS: 2,
};

export function OverviewScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", timeZone));
  const [quickViewProductId, setQuickViewProductId] = useState<string | null>(null);
  const periodKey = analyticsPeriodRangeKey(period);
  const unifiedKey = unifiedRangeKey(period.range);

  const dashboard = useApiResource(
    storeId ? `analytics-dashboard:${storeId}:${periodKey}` : null,
    ({ fresh }) => getOverviewDashboard(storeId!, { ...period.range, fresh }),
  );
  const unifiedHome = useApiResource(
    storeId ? `unified-home:${storeId}:${unifiedKey}` : null,
    ({ fresh }) => getUnifiedHome(storeId!, period.range, { fresh }),
  );
  const decisions = useApiResource(
    storeId ? `unified-decisions:${storeId}:${unifiedKey}` : null,
    ({ fresh }) => getUnifiedDecisions(storeId!, period.range, { fresh }),
  );

  if (!store) return null;

  const selectedPeriodLabel = analyticsPeriodLabel(period);
  const greeting = greetingForTimeZone(timeZone);
  const headerActions = (
    <>
      <AnalyticsPeriodSelect
        value={period}
        timeZone={timeZone}
        disabled={dashboard.loading || unifiedHome.loading || decisions.loading}
        onChange={setPeriod}
      />
      <button
        className="secondary-button"
        type="button"
        disabled={dashboard.loading || unifiedHome.loading || decisions.loading}
        onClick={() => void Promise.all([dashboard.reload(), unifiedHome.reload(), decisions.reload()])}
      >
        Refresh
      </button>
    </>
  );

  if (!dashboard.data) {
    if (dashboard.error) {
      return (
        <div className="feature-page stride-home-v2">
          <PageHeader eyebrow="Home" title={greeting} description={`${store.name} · ${selectedPeriodLabel}`} actions={headerActions} />
          <StatePanel
            tone="error"
            title="Home could not be loaded."
            description={dashboard.error}
            action={<button className="secondary-button" type="button" onClick={() => void dashboard.reload()}>Retry</button>}
          />
        </div>
      );
    }
    return <OverviewSkeleton greeting={greeting} storeName={store.name} periodLabel={selectedPeriodLabel} actions={headerActions} />;
  }

  const data = dashboard.data.overview;
  if (!data.availability.shopify.connected) {
    return (
      <div className="feature-page stride-home-v2">
        <PageHeader eyebrow="Home" title={greeting} description={`${store.name} · ${selectedPeriodLabel}`} actions={headerActions} />
        <StatePanel
          eyebrow="SHOPIFY REQUIRED"
          title="Connect Shopify to begin."
          description="Products, orders, refunds, inventory and costs establish Stride’s commerce source of truth."
          action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>}
        />
      </div>
    );
  }

  const current = data.commerce.current;
  const commerceChange = data.commerce.change;
  const performance = dashboard.data.sections.performance;
  const topProductsSection = dashboard.data.sections.topProducts;
  const inventorySection = dashboard.data.sections.inventory;
  const points = performance.available ? performance.data.points : [];
  const revenueTrend = points.map((point) => point.commerce.netOrderValue);
  const refundTrend = points.map((point) => point.commerce.refunds);

  const unified = unifiedHome.data;
  const economics = unified?.blendedEconomics.current;
  const paidLoading = unifiedHome.loading && !unified;
  const paidSpendAvailable = Boolean(economics?.evidenceAvailable && economics.compatiblePaidSpend != null);
  const merAvailable = Boolean(economics?.evidenceAvailable && economics.mer != null);
  const contributionAvailable = Boolean(economics?.evidenceAvailable && economics.contributionAfterAdvertising != null);
  const paidCurrency = unified?.blendedEconomics.currency ?? data.currency;
  const paidLimitations = unified?.dataQuality.items.filter((item) => item.status !== "HEALTHY") ?? [];
  const firstPaidLimitation = paidLimitations[0]?.message ?? unified?.blendedEconomics.limitations?.[0] ?? null;
  const providerEvidence = useMemo(
    () => [...(unified?.providerEvidence ?? [])].sort((a, b) => PROVIDER_ORDER[a.provider] - PROVIDER_ORDER[b.provider]),
    [unified?.providerEvidence],
  );

  const recommendations = (decisions.data?.recommendations ?? [])
    .filter((item) => item.lifecycleState === "OPEN" || item.lifecycleState === "REVIEWED")
    .sort((a, b) => b.priority - a.priority);
  const decisionsHref = scopedDecisionsHref(period.range);

  const topProducts = topProductsSection?.available ? topProductsSection.data.slice(0, 5) : [];
  const inventoryItems = inventorySection.available
    ? [...inventorySection.data.items]
      .sort((a, b) => (a.daysCover ?? Number.POSITIVE_INFINITY) - (b.daysCover ?? Number.POSITIVE_INFINITY))
      .slice(0, 5)
    : [];

  return (
    <div className="feature-page stride-home-v2">
      <PageHeader
        eyebrow="Home"
        title={greeting}
        description={`${store.name} · ${selectedPeriodLabel}`}
        actions={headerActions}
      />

      {dashboard.error ? (
        <div className="home-inline-notice home-inline-notice-warning" role="status">
          <span>Showing the last available commerce snapshot because refresh failed.</span>
          <button className="text-action" type="button" onClick={() => void dashboard.reload()}>Retry</button>
        </div>
      ) : null}

      <section className="v3-metric-grid home-kpis-v2" aria-label="Business performance summary">
        <MetricCard
          label="Net revenue"
          value={formatMoney(current.netOrderValue, data.currency)}
          change={commerceChange.netOrderValue}
          tone="commerce"
          points={revenueTrend}
          detail={`${formatNumber(current.orders)} Shopify orders`}
        />
        <MetricCard
          label="Paid spend"
          value={paidLoading ? "Loading…" : paidSpendAvailable ? formatMoney(economics!.compatiblePaidSpend!, paidCurrency) : "Unavailable"}
          change={paidSpendAvailable ? unified?.blendedEconomics.change.compatiblePaidSpend ?? null : null}
          inverseChange
          tone="paid"
          detail={paidSpendAvailable ? "Compatible selected-account spend" : firstPaidLimitation ?? "Paid-media evidence is incomplete"}
        />
        <MetricCard
          label="Contribution after ads"
          value={paidLoading ? "Loading…" : contributionAvailable ? formatMoney(economics!.contributionAfterAdvertising!, paidCurrency) : "Unavailable"}
          change={contributionAvailable ? unified?.blendedEconomics.change.contributionAfterAdvertising ?? null : null}
          tone="profit"
          detail={contributionAvailable ? "Commerce contribution after compatible paid spend" : firstPaidLimitation ?? "Requires compatible paid and cost evidence"}
        />
        <MetricCard
          label="Blended MER"
          value={paidLoading ? "Loading…" : merAvailable ? formatRatio(economics!.mer) : "Unavailable"}
          change={merAvailable ? unified?.blendedEconomics.change.mer ?? null : null}
          tone="info"
          detail={merAvailable ? "Shopify net revenue ÷ compatible paid spend" : firstPaidLimitation ?? "Requires complete compatible paid spend"}
        />
      </section>

      <div className="home-primary-v2">
        <ChartCard
          className="home-performance-card"
          eyebrow="Performance"
          title="Business performance"
          description="The commerce signal that anchors every other Stride decision."
          action={<Link className="text-action" href="/app/analytics">Open analytics →</Link>}
        >
          <div className="home-performance-hero">
            <div>
              <span>Net revenue</span>
              <strong>{formatMoney(current.netOrderValue, data.currency)}</strong>
              <small>{selectedPeriodLabel}</small>
            </div>
            <div className="home-performance-support">
              <div><span>Orders</span><strong>{formatNumber(current.orders)}</strong></div>
              <div><span>Refunds</span><strong>{formatMoney(current.refunds, data.currency)}</strong></div>
            </div>
          </div>
          {performance.available ? (
            <SimpleLineChart
              labels={points.map((point) => point.date)}
              series={[
                { key: "revenue", label: "Net revenue", values: revenueTrend, tone: "commerce" },
                { key: "refunds", label: "Refunds", values: refundTrend, tone: "danger" },
              ]}
              yLabel={data.currency}
            />
          ) : <div className="v3-chart-empty">Performance trend is temporarily unavailable.</div>}
          <p className="home-chart-truth-note">Paid-media period totals are not projected into this time series. Stride only charts daily evidence it actually has.</p>
        </ChartCard>

        <ChartCard
          className="home-decisions-card"
          eyebrow="Decision feed"
          title="Needs attention"
          description={recommendations.length ? `${recommendations.length} current finding${recommendations.length === 1 ? "" : "s"} crossed Stride thresholds.` : "No current finding crossed a deterministic threshold."}
          action={
            <div className="home-card-actions">
              {recommendations.length ? <span className="home-finding-count">{recommendations.length}</span> : null}
              <Link className="text-action" href={decisionsHref}>View all →</Link>
            </div>
          }
        >
          {decisions.error ? (
            <StatePanel
              tone="error"
              title="Findings could not be loaded."
              description={decisions.error}
              action={<button className="secondary-button" type="button" onClick={() => void decisions.reload()}>Retry</button>}
            />
          ) : recommendations.length ? (
            <div className="home-finding-list">
              {recommendations.slice(0, 5).map((item) => (
                <Link className="home-finding-row" data-severity={item.severity} href={decisionsHref} key={item.occurrenceKey}>
                  <span className="home-finding-rail" aria-hidden="true" />
                  <div className="home-finding-copy">
                    <div className="home-finding-meta">
                      <span>{titleCase(item.category)}</span>
                      {item.entityName ? <span>{item.entityName}</span> : null}
                    </div>
                    <strong>{item.title}</strong>
                    <p>{item.decisionMessage ?? item.summary ?? item.suggestedAction}</p>
                  </div>
                  <span className="home-finding-action">Review →</span>
                </Link>
              ))}
            </div>
          ) : decisions.loading ? (
            <div className="home-findings-loading" aria-label="Loading current findings">
              <span /><span /><span />
            </div>
          ) : (
            <div className="home-calm-state">
              <span className="home-calm-mark" aria-hidden="true">✓</span>
              <div><strong>Nothing urgent right now.</strong><p>No current deterministic finding crossed a Stride rule threshold.</p></div>
            </div>
          )}
        </ChartCard>
      </div>

      <div className="home-context-v2">
        <ChartCard
          className="home-products-card"
          eyebrow="Commerce"
          title="Product performance"
          description="Products contributing the most Shopify net revenue in this period."
          action={<Link className="text-action" href="/app/analytics/products">Product analytics →</Link>}
        >
          {topProductsSection?.available ? (
            topProducts.length ? (
              <div className="home-table-wrap">
                <table className="home-compact-table">
                  <thead><tr><th>Product</th><th>Revenue</th><th>Units</th><th>Orders</th></tr></thead>
                  <tbody>
                    {topProducts.map((row) => (
                      <tr key={row.product.id}>
                        <td><button className="home-entity-button" type="button" onClick={() => setQuickViewProductId(row.product.id)}>{row.product.title}</button></td>
                        <td>{formatMoney(row.netRevenue, data.currency)}</td>
                        <td>{formatNumber(row.netUnits)}</td>
                        <td>{formatNumber(row.orderCount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className="v3-chart-empty">No product revenue is available for this period.</div>
          ) : <div className="v3-chart-empty">Product performance is temporarily unavailable.</div>}
        </ChartCard>

        <ChartCard
          className="home-inventory-card"
          eyebrow="Operations"
          title="Inventory pressure"
          description="Products closest to inventory pressure based on observed days of cover."
          action={<Link className="text-action" href="/app/inventory">Open inventory →</Link>}
        >
          {inventorySection.available ? (
            inventoryItems.length ? (
              <div className="home-inventory-list">
                {inventoryItems.map((row) => {
                  const status = inventoryStatus(row.daysCover, row.available, row.unitsPerDay);
                  const pressure = inventoryPressure(row.daysCover);
                  return (
                    <article className="home-inventory-row" key={row.inventoryItemId}>
                      <div className="home-inventory-title-row">
                        <button className="home-entity-button" type="button" onClick={() => setQuickViewProductId(row.product.id)}>{row.product.title}</button>
                        <StatusBadge status={status.label} tone={status.tone} />
                      </div>
                      <div className="home-inventory-track" aria-hidden="true"><i data-tone={status.tone} style={{ width: `${pressure}%` }} /></div>
                      <div className="home-inventory-meta">
                        <span>{row.daysCover == null ? "No observed sales velocity" : `${row.daysCover.toFixed(1)} days cover`}</span>
                        <span>{formatNumber(row.available)} available · {row.unitsPerDay.toFixed(2)}/day</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : <div className="v3-chart-empty">No inventory rows are available yet.</div>
          ) : <div className="v3-chart-empty">Inventory context is unavailable.</div>}
        </ChartCard>
      </div>

      <ChartCard
        className="home-paid-media-card"
        eyebrow="Marketing"
        title="Paid media snapshot"
        description="Provider-reported performance by connected paid-media source. Provider attribution is not treated as unique Shopify revenue."
        action={<Link className="text-action" href="/app/ads?provider=ALL">Open Marketing →</Link>}
      >
        {unifiedHome.error ? (
          <StatePanel
            tone="error"
            title="Paid-media snapshot could not be loaded."
            description={unifiedHome.error}
            action={<button className="secondary-button" type="button" onClick={() => void unifiedHome.reload()}>Retry paid media</button>}
          />
        ) : paidLoading ? (
          <div className="home-media-loading" aria-label="Loading paid-media snapshot"><span /><span /><span /></div>
        ) : providerEvidence.length ? (
          <div className="home-provider-grid">
            {providerEvidence.map((row) => {
              const currency = row.currency ?? paidCurrency;
              return (
                <Link className="home-provider-card" href={`/app/ads?provider=${encodeURIComponent(row.provider)}`} key={`${row.provider}:${row.currency ?? "unknown"}`}>
                  <div className="home-provider-head">
                    <span className={`home-provider-mark home-provider-${row.provider.toLowerCase().replace("_", "-")}`} aria-hidden="true" />
                    <div><strong>{providerLabel(row.provider)}</strong><small>{row.currency ?? "Currency unknown"}</small></div>
                    <span className={row.current.evidenceAvailable ? "home-provider-state is-ready" : "home-provider-state is-unavailable"}>{row.current.evidenceAvailable ? "Ready" : "Unavailable"}</span>
                  </div>
                  <dl className="home-provider-metrics">
                    <div><dt>Spend</dt><dd>{row.current.evidenceAvailable && row.current.spend != null ? formatMoney(row.current.spend, currency) : "—"}</dd></div>
                    <div><dt>Provider ROAS</dt><dd>{row.current.evidenceAvailable ? formatRatio(row.current.providerRoas) : "—"}</dd></div>
                    <div><dt>Clicks</dt><dd>{row.current.evidenceAvailable ? formatNumber(row.current.clicks) : "—"}</dd></div>
                  </dl>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="home-calm-state">
            <span className="home-calm-mark" aria-hidden="true">＋</span>
            <div><strong>No paid-media evidence yet.</strong><p>Connect Meta, TikTok or Google Ads to add paid-media context to Home.</p></div>
          </div>
        )}

        {firstPaidLimitation ? (
          <div className="home-media-note" role="status">
            <span>Some paid-media metrics are unavailable.</span>
            <p>{firstPaidLimitation} Missing evidence stays unavailable and is never treated as zero.</p>
            <Link className="text-action" href="/app/settings/data-quality">Review data availability →</Link>
          </div>
        ) : null}
      </ChartCard>

      <ProductQuickViewDrawer productId={quickViewProductId} range={period.range} onClose={() => setQuickViewProductId(null)} />
    </div>
  );
}

function OverviewSkeleton({
  greeting,
  storeName,
  periodLabel,
  actions,
}: {
  greeting: string;
  storeName: string;
  periodLabel: string;
  actions: React.ReactNode;
}) {
  return (
    <div className="feature-page stride-home-v2 home-is-loading" aria-busy="true">
      <PageHeader eyebrow="Home" title={greeting} description={`${storeName} · ${periodLabel}`} actions={actions} />
      <section className="home-kpi-skeleton-grid" aria-label="Loading business performance">
        {Array.from({ length: 4 }, (_, index) => <div className="home-skeleton-card" key={index}><span /><strong /><small /></div>)}
      </section>
      <div className="home-primary-v2"><div className="home-skeleton-panel home-skeleton-panel-large" /><div className="home-skeleton-panel" /></div>
      <div className="home-context-v2"><div className="home-skeleton-panel" /><div className="home-skeleton-panel" /></div>
      <div className="home-skeleton-panel home-skeleton-media" />
    </div>
  );
}

function greetingForTimeZone(timeZone: string) {
  try {
    const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "2-digit", hourCycle: "h23", timeZone }).format(new Date()));
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  } catch {
    return "Business overview";
  }
}

function scopedDecisionsHref(range: AnalyticsPeriodSelection["range"]) {
  const params = new URLSearchParams({ provider: "ALL" });
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
    if (range.days != null) params.set("days", String(range.days));
  } else if (range.days != null) {
    params.set("days", String(range.days));
  }
  return `/app/intelligence?${params.toString()}`;
}

function providerLabel(provider: UnifiedProvider) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}

function inventoryPressure(daysCover: number | null) {
  if (daysCover == null || !Number.isFinite(daysCover)) return 0;
  return Math.max(0, Math.min(100, ((30 - Math.min(30, Math.max(0, daysCover))) / 30) * 100));
}

function inventoryStatus(daysCover: number | null, available: number, unitsPerDay: number) {
  if (available <= 0) return { label: "Sold out", tone: "danger" as const };
  if (daysCover == null || !Number.isFinite(daysCover) || unitsPerDay <= 0) return { label: "No velocity", tone: "neutral" as const };
  if (daysCover <= 7) return { label: "Stockout risk", tone: "danger" as const };
  if (daysCover <= 14) return { label: "Low cover", tone: "warn" as const };
  return { label: "Healthy", tone: "good" as const };
}
