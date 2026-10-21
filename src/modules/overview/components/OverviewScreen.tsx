"use client";

import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { advertisingProviderFromQuery } from "@/modules/ads/components/AdvertisingProviderScope";
import { getUnifiedAdvertisingOverview, getUnifiedDecisions, getUnifiedHome, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import type { UnifiedProvider } from "@/modules/analytics/unified-analytics.types";
import type { IntelligenceRecommendation } from "@/modules/intelligence/intelligence.types";
import { ProductQuickViewDrawer } from "@/modules/products/components/ProductQuickViewDrawer";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodFromSearchParams,
  analyticsPeriodLabel,
  analyticsPeriodRangeKey,
  applyAnalyticsPeriodToParams,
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
import { MerchantSetup } from "./MerchantSetup";
import { CommercePulse } from "./CommercePulse";
import { HomeFreshness, paidFreshnessItems } from "./HomeFreshness";
import { HomePerformanceChart } from "./HomePerformanceChart";
import { HomeStorefrontFunnel } from "./HomeStorefrontFunnel";

const PROVIDER_ORDER: Record<UnifiedProvider, number> = {
  META: 0,
  TIKTOK: 1,
  GOOGLE_ADS: 2,
};

const BUSINESS_PULSE_TITLE = "Know what changed before you decide what to do.";
const BUSINESS_PULSE_COPY = "Shopify truth, paid-media pressure, product economics, and first-party behavior in one operating view.";

export function OverviewScreen() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  const accountId = searchParams.get("accountId") ?? undefined;
  const currency = searchParams.get("currency")?.trim().toUpperCase() || undefined;
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodFromSearchParams(searchParams, timeZone));
  const [quickViewProductId, setQuickViewProductId] = useState<string | null>(null);
  const [hoveredProductId, setHoveredProductId] = useState<string | null>(null);
  const periodKey = analyticsPeriodRangeKey(period);
  const paidRequest = { ...period.range, provider, accountId, currency };
  const unifiedKey = unifiedRangeKey(paidRequest);

  const dashboard = useApiResource(
    storeId ? `analytics-dashboard:${storeId}:${periodKey}` : null,
    ({ fresh }) => getOverviewDashboard(storeId!, { ...period.range, fresh }),
  );
  const unifiedHome = useApiResource(
    storeId ? `unified-home:${storeId}:${unifiedKey}` : null,
    ({ fresh }) => getUnifiedHome(storeId!, paidRequest, { fresh }),
  );
  const decisions = useApiResource(
    storeId ? `unified-decisions:${storeId}:${unifiedKey}` : null,
    ({ fresh }) => getUnifiedDecisions(storeId!, paidRequest, { fresh }),
  );
  const scopeCatalog = useApiResource(
    storeId ? `home-paid-scope:${storeId}:${provider}:${period.range.from ?? "auto"}:${period.range.to ?? "auto"}:${period.range.days ?? 30}` : null,
    () => getUnifiedAdvertisingOverview(storeId!, { ...period.range, provider }),
  );

  if (!store) return null;

  function replaceParams(params: URLSearchParams) {
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function changePeriod(next: AnalyticsPeriodSelection) {
    setPeriod(next);
    replaceParams(applyAnalyticsPeriodToParams(new URLSearchParams(searchParams.toString()), next));
  }

  function changeCurrency(nextCurrency: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextCurrency) params.set("currency", nextCurrency);
    else params.delete("currency");
    replaceParams(params);
  }

  const unified = unifiedHome.data;
  const providerEvidence = [...(unified?.providerEvidence ?? [])]
    .sort((a, b) => PROVIDER_ORDER[a.provider] - PROVIDER_ORDER[b.provider]);
  const scopeCurrencies = uniqueStrings((scopeCatalog.data?.providerEvidence ?? providerEvidence).map((row) => row.currency));
  const selectedPeriodLabel = analyticsPeriodLabel(period);
  const pulseDescription = `${store.name} · ${selectedPeriodLabel}. ${BUSINESS_PULSE_COPY}`;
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
        onChange={changePeriod}
      />
      <button
        className="secondary-button"
        type="button"
        disabled={dashboard.loading || unifiedHome.loading || decisions.loading}
        onClick={() => void Promise.all([dashboard.reload(), unifiedHome.reload(), decisions.reload(), scopeCatalog.reload()])}
      >
        {dashboard.loading || unifiedHome.loading || decisions.loading ? "Refreshing…" : "Refresh"}
      </button>
      {dashboard.data ? <HomeFreshness items={freshnessItems} /> : null}
    </>
  );

  if (dashboard.errorCode === 'SUBSCRIPTION_REQUIRED') {
    return <div className="feature-page stride-home-v2">
      <PageHeader eyebrow="Business pulse" title={BUSINESS_PULSE_TITLE} description={pulseDescription} />
      <StatePanel
        eyebrow="PLAN REQUIRED"
        title="Choose a plan to get started."
        description="Complete plan approval in Shopify to activate your Metrico subscription or eligible trial."
        action={<Link className="primary-button" href="/app/billing">Choose a plan</Link>}
      />
    </div>;
  }

  if (!dashboard.data) {
    if (dashboard.error) {
      return (
        <div className="feature-page stride-home-v2">
          <PageHeader eyebrow="Business pulse" title={BUSINESS_PULSE_TITLE} description={pulseDescription} actions={headerActions} />
          <StatePanel
            tone="error"
            title="Overview could not be loaded."
            description={dashboard.error}
            action={<button className="secondary-button" type="button" onClick={() => void dashboard.reload()}>Retry</button>}
          />
        </div>
      );
    }
    return <OverviewSkeleton storeName={store.name} periodLabel={selectedPeriodLabel} actions={headerActions} />;
  }

  const data = dashboard.data.overview;
  if (!data.availability.shopify.connected) {
    return (
      <div className="feature-page stride-home-v2">
        <PageHeader eyebrow="Business pulse" title={BUSINESS_PULSE_TITLE} description={pulseDescription} actions={headerActions} />
        <MerchantSetup connected={false} synced={false} paidStatus="optional" insightStatus="loading" findings={0} />
        <StatePanel
          eyebrow="SHOPIFY REQUIRED"
          title="Connect Shopify to begin."
          description="Products, orders, refunds, inventory and costs establish Metrico’s commerce source of truth."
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
  const explicitPaidSpend = currency ? paidSpendForSingleCurrency(providerEvidence, currency) : null;
  const compatiblePaidSpend = economics?.evidenceAvailable && economics.compatiblePaidSpend != null
    ? economics.compatiblePaidSpend
    : null;
  const paidSpendValue = currency ? explicitPaidSpend : compatiblePaidSpend;
  const paidCurrency = currency ?? unified?.blendedEconomics.currency ?? data.currency;
  const paidSpendAvailable = paidSpendValue != null;
  const foreignPaidScope = Boolean(currency && currency !== data.currency);
  const merAvailable = Boolean(!foreignPaidScope && economics?.evidenceAvailable && economics.mer != null);
  const contributionAvailable = Boolean(!foreignPaidScope && economics?.evidenceAvailable && economics.contributionAfterAdvertising != null);
  const paidLimitations = unified?.dataQuality.items.filter((item) => item.status !== "HEALTHY") ?? [];
  const firstPaidLimitation = paidLimitations[0]?.message ?? unified?.blendedEconomics.limitations?.[0] ?? null;
  const paidSpendDetail = paidSpendAvailable
    ? currency
      ? `${currency} provider-reported spend in the selected paid-media scope`
      : "Compatible selected-account spend"
    : currency
      ? `No complete ${currency} paid-spend evidence is available in this scope`
      : firstPaidLimitation ?? "Paid-media evidence is incomplete";

  const recommendations = (decisions.data?.recommendations ?? [])
    .filter((item) => item.lifecycleState === "OPEN" || item.lifecycleState === "REVIEWED")
    .sort((a, b) => b.priority - a.priority);
  const scopeExtras = paidScopeExtras(provider, accountId, currency);
  const decisionsHref = scopedRangeHref("/app/intelligence", period.range, scopeExtras);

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
        eyebrow="Business pulse"
        title={BUSINESS_PULSE_TITLE}
        description={pulseDescription}
        actions={headerActions}
      />

      <MerchantSetup
        connected={data.availability.shopify.connected}
        synced={Boolean(shopifySyncedAt)}
        paidStatus={unifiedHome.error ? "blocked" : unifiedHome.loading ? "loading" : !(unified?.accounts.length) ? "optional" : providerEvidence.some((row) => !row.current.evidenceAvailable) ? "blocked" : "ready"}
        insightStatus={decisions.error ? "blocked" : decisions.loading ? "loading" : "ready"}
        findings={recommendations.length}
      />

      <section className="advertising-provider-scope home-paid-scope" aria-label="Overview paid-media currency scope">
        <label>
          <span>Paid currency</span>
          <select aria-label="Overview paid-media currency" value={currency ?? ""} onChange={(event) => changeCurrency(event.target.value)}>
            <option value="">Store-compatible ({data.currency})</option>
            {currencyOptions(scopeCurrencies, currency).map((code) => <option key={code} value={code}>{code}</option>)}
          </select>
        </label>
        <span className="filter-result-count">Shopify commerce stays {data.currency} · Paid scope {currency ?? data.currency} · {provider === "ALL" ? "All providers" : providerLabel(provider)}</span>
        <Link className="text-action" href={scopedRangeHref("/app/ads", period.range, scopeExtras)}>Manage paid scope →</Link>
      </section>

      {foreignPaidScope ? (
        <div className="home-inline-notice" role="status">
          <span>Paid-media scope is {currency}; Shopify commerce remains {data.currency}.</span>
          <span>Metrico shows the {currency} paid evidence but does not invent an FX conversion, so MER and contribution after ads stay unavailable across currencies.</span>
        </div>
      ) : null}

      {dashboard.error ? (
        <div className="home-inline-notice home-inline-notice-warning" role="status">
          <span>Showing the last available commerce snapshot because refresh failed.</span>
          <button className="text-action" type="button" onClick={() => void dashboard.reload()}>Retry</button>
        </div>
      ) : null}

      <section className="v3-metric-grid home-kpis-v2" aria-label="Business performance summary">
        <MetricCard
          label="Shopify net revenue"
          value={formatMoney(current.netOrderValue, data.currency)}
          change={commerceChange.netOrderValue}
          tone="commerce"
          points={revenueTrend}
          detail={`${formatNumber(current.orders)} Shopify orders · ${data.currency}`}
          footer={<KpiDefinition text="Shopify order value after recorded refunds in the selected period. Shopify currency is never silently converted." />}
        />
        <MetricCard
          label="Paid spend"
          value={paidLoading ? "Loading…" : paidSpendAvailable ? formatMoney(paidSpendValue!, paidCurrency) : "Unavailable"}
          change={!currency && paidSpendAvailable ? unified?.blendedEconomics.change.compatiblePaidSpend ?? null : null}
          inverseChange
          tone="paid"
          detail={paidSpendDetail}
          footer={<KpiDefinition text="Paid spend is shown only for a single explicit currency, or as store-currency-compatible selected-account spend. Different currencies are never silently added." />}
        />
        <MetricCard
          label="Contribution after ads"
          value={paidLoading ? "Loading…" : contributionAvailable ? formatMoney(economics!.contributionAfterAdvertising!, data.currency) : "Unavailable"}
          change={contributionAvailable ? unified?.blendedEconomics.change.contributionAfterAdvertising ?? null : null}
          tone="profit"
          detail={foreignPaidScope ? `Requires ${data.currency} paid spend; ${currency} is shown separately` : contributionAvailable ? "Commerce contribution after compatible paid spend" : firstPaidLimitation ?? "Requires compatible paid and cost evidence"}
          footer={<KpiDefinition text="Commerce contribution after known product costs and compatible same-currency paid-media spend. It is not net profit." />}
        />
        <MetricCard
          label="Blended MER"
          value={paidLoading ? "Loading…" : merAvailable ? formatRatio(economics!.mer) : "Unavailable"}
          change={merAvailable ? unified?.blendedEconomics.change.mer ?? null : null}
          tone="info"
          detail={foreignPaidScope ? `Shopify ${data.currency} revenue cannot be divided by ${currency} spend without FX` : merAvailable ? "Shopify net revenue ÷ compatible paid spend" : firstPaidLimitation ?? "Requires complete compatible paid spend"}
          footer={<KpiDefinition text="Shopify net revenue divided by compatible paid-media spend for the same selected period and currency." />}
        />
      </section>

      <div className="home-primary-v2">
        <ChartCard
          className="home-performance-card"
          eyebrow="Performance trend"
          title="Revenue and commerce trend"
          description="Daily Shopify evidence with exact values on hover. Metrico never projects a paid-media period total into days it did not observe."
          action={<Link className="text-action" href={scopedRangeHref("/app/analytics", period.range, scopeExtras)}>Open analytics →</Link>}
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
          title="What deserves attention"
          description={recommendations.length ? `${recommendations.length} current finding${recommendations.length === 1 ? "" : "s"} crossed Metrico thresholds.` : "No current finding crossed a deterministic threshold."}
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
              <div><strong>Nothing urgent right now.</strong><p>No current deterministic finding crossed a Metrico rule threshold.</p></div>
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
          description="Top Shopify products, connected directly to the inventory context Metrico sees elsewhere on Overview."
          action={<Link className="text-action" href={scopedRangeHref("/app/analytics/products", period.range, scopeExtras)}>Product analytics →</Link>}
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
                              <span className="truncate"><ProductIdentity productId={row.product.id} title={row.product.title} /></span>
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
        action={<Link className="text-action" href={scopedRangeHref("/app/ads", period.range, scopeExtras)}>Open Marketing →</Link>}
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
            <div><strong>No paid-media evidence yet.</strong><p>Connect Meta, TikTok or Google Ads to add paid-media context to Overview.</p></div>
          </div>
        )}

        {firstPaidLimitation && !foreignPaidScope ? (
          <div className="home-media-note" role="status">
            <span>Some paid-media metrics are unavailable.</span>
            <p>{firstPaidLimitation} Missing evidence stays unavailable and is never treated as zero.</p>
            <Link className="text-action" href={scopedRangeHref("/app/settings/data-quality", period.range, scopeExtras)}>Review data availability →</Link>
          </div>
        ) : null}
      </ChartCard>

      <CommercePulse />

      <ProductQuickViewDrawer productId={quickViewProductId} range={period.range} onClose={() => setQuickViewProductId(null)} />
    </div>
  );
}

function OverviewSkeleton({
  storeName,
  periodLabel,
  actions,
}: {
  storeName: string;
  periodLabel: string;
  actions: ReactNode;
}) {
  return (
    <div className="feature-page stride-home-v2 home-is-loading" aria-busy="true">
      <PageHeader eyebrow="Business pulse" title={BUSINESS_PULSE_TITLE} description={`${storeName} · ${periodLabel}. ${BUSINESS_PULSE_COPY}`} actions={actions} />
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

function paidScopeExtras(provider: UnifiedProvider | "ALL", accountId?: string, currency?: string) {
  const extras: Record<string, string> = {};
  if (provider !== "ALL") extras.provider = provider;
  if (accountId) extras.accountId = accountId;
  if (currency) extras.currency = currency;
  return extras;
}

function providerLabel(provider: UnifiedProvider | "ALL") {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  if (provider === "ALL") return "All providers";
  return "Meta";
}

function uniqueStrings(values: Array<string | null | undefined>) {
  return [...new Set(values.filter((value): value is string => Boolean(value)))].sort();
}

function currencyOptions(values: string[], selected?: string) {
  return selected && !values.includes(selected) ? [selected, ...values] : values;
}

function paidSpendForSingleCurrency(rows: Array<{ currency: string | null; current: { evidenceAvailable: boolean; spend: number | null } }>, currency: string) {
  const scoped = rows.filter((row) => row.currency === currency);
  if (!scoped.length || scoped.some((row) => !row.current.evidenceAvailable || row.current.spend == null)) return null;
  return scoped.reduce((sum, row) => sum + (row.current.spend ?? 0), 0);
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
