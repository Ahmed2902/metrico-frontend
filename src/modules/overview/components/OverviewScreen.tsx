"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { getUnifiedDecisions, getUnifiedHome, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import type { UnifiedProvider } from "@/modules/analytics/unified-analytics.types";
import type { IntelligenceRecommendation } from "@/modules/intelligence/intelligence.types";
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
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getOverviewDashboard } from "../overview.api";
import { HomeFreshness, paidFreshnessItems } from "./HomeFreshness";
import { HomePerformanceChart } from "./HomePerformanceChart";
import { HomeStorefrontFunnel } from "./HomeStorefrontFunnel";

const PROVIDER_ORDER: Record<UnifiedProvider, number> = {
  META: 0,
  TIKTOK: 1,
  GOOGLE_ADS: 2,
};

export function OverviewScreen() {
  const { store, user } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", timeZone));
  const [quickViewProductId, setQuickViewProductId] = useState<string | null>(null);
  const [hoveredProductId, setHoveredProductId] = useState<string | null>(null);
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

  const unified = unifiedHome.data;
  const providerEvidence = [...(unified?.providerEvidence ?? [])]
    .sort((a, b) => PROVIDER_ORDER[a.provider] - PROVIDER_ORDER[b.provider]);
  const selectedPeriodLabel = analyticsPeriodLabel(period);
  const firstName = user?.name?.trim().split(/\s+/)[0] || null;
  const greeting = greetingForTimeZone(timeZone, firstName);
  const shopifySyncedAt = dashboard.data?.overview.availability.shopify.lastStoreSyncedAt
    ?? dashboard.data?.overview.availability.shopify.lastSyncedAt
    ?? null;
  const freshnessItems = [
    { label: "Shopify", syncedAt: shopifySyncedAt },
    ...paidFreshnessItems(providerEvidence),
  ];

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
        {dashboard.loading || unifiedHome.loading || decisions.loading ? "Refreshing…" : "Refresh"}
      </button>
      {dashboard.data ? <HomeFreshness items={freshnessItems} /> : null}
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

  const economics = unified?.blendedEconomics.current;
  const paidLoading = unifiedHome.loading && !unified;
  const paidSpendAvailable = Boolean(economics?.evidenceAvailable && economics.compatiblePaidSpend != null);
  const merAvailable = Boolean(economics?.evidenceAvailable && economics.mer != null);
  const contributionAvailable = Boolean(economics?.evidenceAvailable && economics.contributionAfterAdvertising != null);
  const paidCurrency = unified?.blendedEconomics.currency ?? data.currency;
  const paidLimitations = unified?.dataQuality.items.filter((item) => item.status !== "HEALTHY") ?? [];
  const firstPaidLimitation = paidLimitations[0]?.message ?? unified?.blendedEconomics.limitations?.[0] ?? null;

  const recommendations = (decisions.data?.recommendations ?? [])
    .filter((item) => item.lifecycleState === "OPEN" || item.lifecycleState === "REVIEWED")
    .sort((a, b) => b.priority - a.priority);
  const decisionsHref = scopedDecisionsHref(period.range);

  const topProducts = topProductsSection?.available ? topProductsSection.data.slice(0, 5) : [];
  const allInventoryItems = inventorySection.available ? inventorySection.data.items : [];
  const inventoryItems = inventorySection.available
    ? [...allInventoryItems]
      .sort((a, b) => (a.daysCover ?? Number.POSITIVE_INFINITY) - (b.daysCover ?? Number.POSITIVE_INFINITY))
      .slice(0, 5)
    : [];
  const inventoryByProduct = new Map<string, (typeof allInventoryItems)[number]>();
  for (const row of allInventoryItems) {
    const previous = inventoryByProduct.get(row.product.id);
    if (!previous || (row.daysCover ?? Number.POSITIVE_INFINITY) < (previous.daysCover ?? Number.POSITIVE_INFINITY)) {
      inventoryByProduct.set(row.product.id, row);
    }
  }

  return (
    <div className="feature-page stride-home-v2">
      <span
        aria-hidden="true"
        className="pointer-events-none fixed right-0 top-[29vh] z-30 h-36 w-[3px] rounded-l-full bg-[var(--ui-info)] opacity-45"
        style={{ boxShadow: "0 0 26px color-mix(in srgb, var(--ui-info) 48%, transparent)" }}
      />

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
          footer={<KpiDefinition text="Shopify order value after recorded refunds in the selected period." />}
        />
        <MetricCard
          label="Paid spend"
          value={paidLoading ? "Loading…" : paidSpendAvailable ? formatMoney(economics!.compatiblePaidSpend!, paidCurrency) : "Unavailable"}
          change={paidSpendAvailable ? unified?.blendedEconomics.change.compatiblePaidSpend ?? null : null}
          inverseChange
          tone="paid"
          detail={paidSpendAvailable ? "Compatible selected-account spend" : firstPaidLimitation ?? "Paid-media evidence is incomplete"}
          footer={<KpiDefinition text="Paid spend is included only when selected-account currency and evidence are compatible." />}
        />
        <MetricCard
          label="Contribution after ads"
          value={paidLoading ? "Loading…" : contributionAvailable ? formatMoney(economics!.contributionAfterAdvertising!, paidCurrency) : "Unavailable"}
          change={contributionAvailable ? unified?.blendedEconomics.change.contributionAfterAdvertising ?? null : null}
          tone="profit"
          detail={contributionAvailable ? "Commerce contribution after compatible paid spend" : firstPaidLimitation ?? "Requires compatible paid and cost evidence"}
          footer={<KpiDefinition text="Commerce contribution after known product costs and compatible paid-media spend. It is not net profit." />}
        />
        <MetricCard
          label="Blended MER"
          value={paidLoading ? "Loading…" : merAvailable ? formatRatio(economics!.mer) : "Unavailable"}
          change={merAvailable ? unified?.blendedEconomics.change.mer ?? null : null}
          tone="info"
          detail={merAvailable ? "Shopify net revenue ÷ compatible paid spend" : firstPaidLimitation ?? "Requires complete compatible paid spend"}
          footer={<KpiDefinition text="Shopify net revenue divided by compatible paid-media spend for the same selected period." />}
        />
      </section>

      <div className="home-primary-v2">
        <ChartCard
          className="home-performance-card"
          eyebrow="Performance"
          title="Business performance"
          description="Daily Shopify evidence, with exact values on hover. No paid-media total is projected into days Stride did not observe."
          action={<Link className="text-action" href={scopedAnalyticsHref(period.range)}>Open analytics →</Link>}
        >
          {performance.available ? (
            <HomePerformanceChart
              points={points}
              currency={data.currency}
              revenueChange={commerceChange.netOrderValue}
              ordersChange={commerceChange.orders}
              refundsChange={commerceChange.refunds}
            />
          ) : <div className="v3-chart-empty">Performance trend is temporarily unavailable.</div>}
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
              {recommendations.slice(0, 4).map((item) => (
                <Link className="home-finding-row" data-severity={item.severity} href={decisionsHref} key={item.occurrenceKey}>
                  <span className="home-finding-rail" aria-hidden="true" />
                  <div className="home-finding-copy">
                    <div className="home-finding-meta">
                      <span>{titleCase(item.category)}</span>
                      {item.entityName ? <span>{item.entityName}</span> : null}
                    </div>
                    <strong>{item.title}</strong>
                    <div className="mt-2 grid gap-1.5">
                      <FindingDetail label="Evidence" value={findingEvidence(item)} />
                      <FindingDetail label="Next" value={item.suggestedAction} />
                    </div>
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

      <HomeStorefrontFunnel range={period.range} />

      <div className="home-context-v2">
        <ChartCard
          className="home-products-card"
          eyebrow="Commerce"
          title="Products driving revenue"
          description="Top Shopify products, connected directly to the inventory context Stride sees elsewhere on Home."
          action={<Link className="text-action" href={scopedProductAnalyticsHref(period.range)}>Product analytics →</Link>}
        >
          {topProductsSection?.available ? (
            topProducts.length ? (
              <div className="home-table-wrap">
                <table className="home-compact-table">
                  <thead><tr><th>Product</th><th>Revenue</th><th>Units</th><th>Inventory</th></tr></thead>
                  <tbody>
                    {topProducts.map((row) => {
                      const inventory = inventoryByProduct.get(row.product.id);
                      const state = inventory ? inventoryStatus(inventory.daysCover, inventory.available, inventory.unitsPerDay) : null;
                      const highlighted = hoveredProductId === row.product.id;
                      return (
                        <tr
                          key={row.product.id}
                          className="transition-colors duration-150"
                          style={{ background: highlighted ? "var(--ui-accent-soft)" : undefined }}
                          onMouseEnter={() => setHoveredProductId(row.product.id)}
                          onMouseLeave={() => setHoveredProductId(null)}
                          onFocus={() => setHoveredProductId(row.product.id)}
                          onBlur={() => setHoveredProductId(null)}
                        >
                          <td>
                            <button className="home-entity-button inline-flex items-center gap-2.5" type="button" onClick={() => setQuickViewProductId(row.product.id)}>
                              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-soft)] text-[10px] font-bold text-[var(--ui-text-muted)]" aria-hidden="true">{row.product.title.slice(0, 1).toUpperCase()}</span>
                              <span className="truncate">{row.product.title}</span>
                            </button>
                          </td>
                          <td>{formatMoney(row.netRevenue, data.currency)}</td>
                          <td>{formatNumber(row.netUnits)}</td>
                          <td>{state ? <StatusBadge status={state.label} tone={state.tone} /> : <span className="text-[10px] text-[var(--ui-text-faint)]">No stock context</span>}</td>
                        </tr>
                      );
                    })}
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
          description="The products closest to a stock constraint, ordered by observed days of cover."
          action={<Link className="text-action" href="/app/inventory">Open inventory →</Link>}
        >
          {inventorySection.available ? (
            inventoryItems.length ? (
              <div className="home-inventory-list">
                {inventoryItems.map((row) => {
                  const status = inventoryStatus(row.daysCover, row.available, row.unitsPerDay);
                  const pressure = inventoryPressure(row.daysCover);
                  const highlighted = hoveredProductId === row.product.id;
                  return (
                    <article
                      className="home-inventory-row transition-colors duration-150"
                      key={row.inventoryItemId}
                      style={{ background: highlighted ? "var(--ui-accent-soft)" : undefined }}
                      onMouseEnter={() => setHoveredProductId(row.product.id)}
                      onMouseLeave={() => setHoveredProductId(null)}
                      onFocus={() => setHoveredProductId(row.product.id)}
                      onBlur={() => setHoveredProductId(null)}
                    >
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
        title="Paid media"
        description="Provider-reported performance by connected source. These values stay separate from unique Shopify revenue."
        action={<Link className="text-action" href={scopedAdsHref("ALL", period.range)}>Open Marketing →</Link>}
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
              const latestSync = row.current.latestSyncedAt ?? null;
              return (
                <Link className="home-provider-card group/provider" href={scopedAdsHref(row.provider, period.range, row.currency)} key={`${row.provider}:${row.currency ?? "unknown"}`}>
                  <div className="home-provider-head">
                    <span className={`home-provider-mark home-provider-${row.provider.toLowerCase().replace("_", "-")}`} aria-hidden="true" />
                    <div>
                      <strong>{providerLabel(row.provider)}</strong>
                      <small>{row.accountIds.length} account{row.accountIds.length === 1 ? "" : "s"} · {row.currency ?? "Currency unknown"}</small>
                    </div>
                    <span className={row.current.evidenceAvailable ? "home-provider-state is-ready" : "home-provider-state is-unavailable"}>{row.current.evidenceAvailable ? "Ready" : "Unavailable"}</span>
                  </div>
                  <dl className="home-provider-metrics">
                    <div><dt>Spend</dt><dd>{row.current.evidenceAvailable && row.current.spend != null ? (row.currency ? formatMoney(row.current.spend, row.currency) : formatNumber(row.current.spend)) : "—"}</dd></div>
                    <div><dt>Provider ROAS</dt><dd>{row.current.evidenceAvailable ? formatRatio(row.current.providerRoas) : "—"}</dd></div>
                    <div><dt>Clicks</dt><dd>{row.current.evidenceAvailable ? formatNumber(row.current.clicks) : "—"}</dd></div>
                  </dl>
                  <div className="mt-3 flex items-center justify-between border-t border-[var(--ui-border)] pt-2 text-[10px] text-[var(--ui-text-faint)]">
                    <span>{latestSync ? `Synced ${relativeTime(latestSync)}` : "Sync time unavailable"}</span>
                    <span className="font-semibold text-[var(--ui-text-muted)] transition-transform group-hover/provider:translate-x-0.5">Inspect →</span>
                  </div>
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
  actions: ReactNode;
}) {
  return (
    <div className="feature-page stride-home-v2 home-is-loading" aria-busy="true">
      <PageHeader eyebrow="Home" title={greeting} description={`${storeName} · ${periodLabel}`} actions={actions} />
      <section className="home-kpi-skeleton-grid" aria-label="Loading business performance">
        {Array.from({ length: 4 }, (_, index) => <div className="home-skeleton-card" key={index}><span /><strong /><small /></div>)}
      </section>
      <div className="home-primary-v2"><div className="home-skeleton-panel home-skeleton-panel-large" /><div className="home-skeleton-panel" /></div>
      <div className="home-skeleton-panel home-skeleton-media" />
      <div className="home-context-v2"><div className="home-skeleton-panel" /><div className="home-skeleton-panel" /></div>
      <div className="home-skeleton-panel home-skeleton-media" />
    </div>
  );
}

function KpiDefinition({ text }: { text: string }) {
  return <span className="cursor-help text-[9.5px] text-[var(--ui-text-faint)]" title={text}>ⓘ Definition</span>;
}

function FindingDetail({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[52px_minmax(0,1fr)] gap-2 text-[10px] leading-[1.35]">
      <span className="font-bold uppercase tracking-[.06em] text-[var(--ui-text-faint)]">{label}</span>
      <p className="m-0 text-[var(--ui-text-muted)]">{value}</p>
    </div>
  );
}

function findingEvidence(item: IntelligenceRecommendation) {
  const message = item.decisionMessage?.trim();
  if (message) return message;
  const summary = item.summary?.trim();
  if (summary) return summary;
  return `Observed during ${item.observationStart} → ${item.observationEnd}.`;
}

function greetingForTimeZone(timeZone: string, firstName: string | null) {
  let base = "Business overview";
  try {
    const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "2-digit", hourCycle: "h23", timeZone }).format(new Date()));
    if (hour < 12) base = "Good morning";
    else if (hour < 18) base = "Good afternoon";
    else base = "Good evening";
  } catch {
    base = "Business overview";
  }
  return firstName ? `${base}, ${firstName}` : base;
}

function scopedDecisionsHref(range: AnalyticsPeriodSelection["range"]) {
  return scopedRangeHref("/app/intelligence", range, { provider: "ALL" });
}

function scopedAnalyticsHref(range: AnalyticsPeriodSelection["range"]) {
  return scopedRangeHref("/app/analytics", range);
}

function scopedProductAnalyticsHref(range: AnalyticsPeriodSelection["range"]) {
  return scopedRangeHref("/app/analytics/products", range);
}

function scopedAdsHref(provider: UnifiedProvider | "ALL", range: AnalyticsPeriodSelection["range"], currency?: string | null) {
  return scopedRangeHref("/app/ads", range, currency ? { provider, currency } : { provider });
}

function scopedRangeHref(path: string, range: AnalyticsPeriodSelection["range"], extras: Record<string, string> = {}) {
  const params = new URLSearchParams(extras);
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
    if (range.days != null) params.set("days", String(range.days));
  } else if (range.days != null) {
    params.set("days", String(range.days));
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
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

function relativeTime(value: string) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "unknown";
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (Math.abs(seconds) < 60) return formatter.format(seconds, "second");
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  return formatter.format(Math.round(hours / 24), "day");
}