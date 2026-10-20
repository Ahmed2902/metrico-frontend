"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { getAdvertisingDaily, type AdvertisingDailyResponse } from "@/modules/ads/advertising-daily.api";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "@/modules/ads/components/AdvertisingProviderScope";
import { getCustomerAnalytics, getUnifiedAdvertisingOverview, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import type { CustomerAnalytics } from "@/modules/analytics/analytics.types";
import type { UnifiedEvidenceRow, UnifiedOverview } from "@/modules/analytics/unified-analytics.types";
import { getOverviewDashboard, type OverviewDashboardResponse } from "@/modules/overview/overview.api";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodFromSearchParams,
  analyticsPeriodRangeKey,
  applyAnalyticsPeriodToParams,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";

export type ProviderNeutralAnalyticsView = "overview" | "acquisition";

type PaidEvidenceRow = UnifiedEvidenceRow & { provider: string; currency: string | null };

const tabs = [
  { href: "/app/analytics", label: "Performance", view: "overview" as const },
  { href: "/app/analytics/products", label: "Products" },
  { href: "/app/analytics/acquisition", label: "Acquisition", view: "acquisition" as const },
  { href: "/app/analytics/inventory", label: "Inventory" },
  { href: "/app/analytics/sales", label: "Sales changes" },
  { href: "/app/analytics/refunds", label: "Refunds" },
  { href: "/app/analytics/discounts", label: "Discounts" },
];

export function ProviderNeutralAnalyticsScreen({ view }: { view: ProviderNeutralAnalyticsView }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  const requestedCurrency = searchParams.get("currency")?.trim().toUpperCase() || undefined;
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodFromSearchParams(searchParams, timeZone));
  const periodKey = analyticsPeriodRangeKey(period);

  const dashboard = useApiResource(
    storeId ? `provider-neutral-dashboard:${storeId}:${periodKey}` : null,
    ({ fresh }) => getOverviewDashboard(storeId!, { ...period.range, fresh }),
  );

  // Discovery stays unfiltered so switching currencies never loses the other available options.
  // The paid read below is separately scoped to the selected currency.
  const scopeCatalog = useApiResource(
    storeId ? `provider-neutral-paid-scope:${storeId}:${provider}:${periodKey}` : null,
    () => getUnifiedAdvertisingOverview(storeId!, { ...period.range, provider }),
  );
  const currencies = uniqueCurrencies(scopeCatalog.data?.providerEvidence.map((row) => row.currency) ?? []);
  const activeCurrency = requestedCurrency
    ?? (store?.currencyCode && currencies.includes(store.currencyCode) ? store.currencyCode : currencies[0]);
  const paidRequest = { ...period.range, provider, currency: activeCurrency };
  const paidReady = Boolean(requestedCurrency || scopeCatalog.data);

  const paid = useApiResource(
    storeId && paidReady ? `provider-neutral-paid:${storeId}:${unifiedRangeKey(paidRequest)}` : null,
    ({ fresh }) => getUnifiedAdvertisingOverview(storeId!, paidRequest, { fresh }),
  );
  const customers = useApiResource(
    storeId && view === "acquisition" ? `provider-neutral-customers:${storeId}:${periodKey}` : null,
    () => getCustomerAnalytics(storeId!, period.range),
  );
  const daily = useApiResource(
    storeId && activeCurrency
      ? `provider-neutral-paid-daily:${storeId}:${provider}:${activeCurrency}:${periodKey}`
      : null,
    () => getAdvertisingDaily(storeId!, { ...period.range, provider, currency: activeCurrency }),
  );

  if (!store) return null;

  const connected = store.shopifyConnection?.status === "ACTIVE";
  if (!connected) {
    return <div className="feature-page analytics-page"><PageHeader eyebrow="Analytics" title="Connect Shopify to open analytics." description="Shopify establishes the commerce source of truth before paid-media and storefront evidence are layered on top." /><StatePanel title="Shopify is required for commerce analytics." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  function changePeriod(next: AnalyticsPeriodSelection) {
    setPeriod(next);
    const params = applyAnalyticsPeriodToParams(new URLSearchParams(searchParams.toString()), next);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function changeCurrency(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set("currency", value);
    else params.delete("currency");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  async function refresh() {
    await Promise.all([
      dashboard.reload(),
      scopeCatalog.reload(),
      paid.reload(),
      daily.reload(),
      view === "acquisition" ? customers.reload() : Promise.resolve(),
    ]);
  }

  const loading =
    (dashboard.loading && !dashboard.data)
    || (scopeCatalog.loading && !scopeCatalog.data)
    || (paidReady && paid.loading && !paid.data);
  const error = dashboard.error || scopeCatalog.error || paid.error;

  return (
    <div className="feature-page analytics-page provider-neutral-analytics-page">
      <PageHeader
        eyebrow={`Analytics · ${period.label}`}
        title={view === "overview" ? "Performance analytics" : "Acquisition analytics"}
        description={view === "overview"
          ? "Shopify commerce truth and provider-neutral paid-media evidence in one period-over-period operating view."
          : "Compare paid-demand evidence across connected providers without collapsing provider attribution into Shopify customer truth."}
        actions={<><AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={loading} onChange={changePeriod} /><button className="secondary-button" type="button" disabled={loading} onClick={() => void refresh()}>{loading ? "Refreshing…" : "Refresh analytics"}</button></>}
      />

      <nav className="analytics-tabs" aria-label="Analytics sections">
        {tabs.map((tab) => <Link key={tab.href} className={tab.view === view ? "active" : ""} href={tabHref(tab.href, searchParams)}>{tab.label}</Link>)}
      </nav>

      <AdvertisingProviderScope provider={provider} />

      <section className="analytics-paid-scope" aria-label="Paid-media analytics scope">
        <div><span>Paid-media scope</span><strong>{providerLabel(provider)}</strong><small>Provider outcomes remain provider-attributed. No cross-currency summing is performed.</small></div>
        <label><span>Currency</span><select aria-label="Analytics paid-media currency" value={activeCurrency ?? ""} onChange={(event) => changeCurrency(event.target.value)}><option value="">No paid currency</option>{currencyOptions(currencies, requestedCurrency).map((code) => <option value={code} key={code}>{code}</option>)}</select></label>
      </section>

      {loading ? <StatePanel eyebrow="ANALYTICS" title="Building the selected operating view…" /> : null}
      {error ? <StatePanel tone="error" title="Analytics could not be loaded." description={error} action={<button className="secondary-button" onClick={() => void refresh()}>Retry</button>} /> : null}

      {!loading && !error && dashboard.data && paid.data ? (
        view === "overview"
          ? <PerformanceView dashboard={dashboard.data} paid={paid.data} daily={daily.data} currency={activeCurrency} />
          : <AcquisitionView dashboard={dashboard.data} paid={paid.data} daily={daily.data} customers={customers.data} customerLoading={customers.loading} customerError={customers.error} currency={activeCurrency} />
      ) : null}
    </div>
  );
}

function PerformanceView({ dashboard, paid, daily, currency }: { dashboard: OverviewDashboardResponse; paid: UnifiedOverview; daily: AdvertisingDailyResponse | null; currency?: string }) {
  const commerce = dashboard.overview.commerce.current;
  const storeCurrency = dashboard.overview.currency;
  const economics = paid.blendedEconomics.current;
  const performance = dashboard.sections.performance.available ? dashboard.sections.performance.data : null;
  const evidence = evidenceForCurrency(paid, currency);
  const paidSpend = paidSpendForEvidence(evidence, currency);
  const foreignPaidScope = Boolean(currency && currency !== storeCurrency);
  const refundRate = commerce.orderValue > 0 ? commerce.refunds / commerce.orderValue * 100 : 0;
  const providerEvidenceCount = providerCount(evidence);

  return <>
    <section className="analytics-kpi-grid">
      <AnalyticsKpi label="Shopify net order value" value={formatMoney(commerce.netOrderValue, storeCurrency)} detail={`${refundRate.toFixed(1)}% refund pressure · ${formatNumber(commerce.orders)} orders`} />
      <AnalyticsKpi
        label="Paid spend"
        value={paidSpend == null || !currency ? "Unavailable" : formatMoney(paidSpend, currency)}
        detail={paidSpend == null
          ? `No complete ${currency ?? "selected-currency"} paid-spend evidence is available in this scope`
          : `${providerEvidenceCount} provider${providerEvidenceCount === 1 ? "" : "s"} with ${currency} evidence`}
      />
      <AnalyticsKpi
        label="Blended MER"
        value={!foreignPaidScope && economics.mer != null ? `${economics.mer.toFixed(2)}×` : "Unavailable"}
        detail={foreignPaidScope
          ? `Paid scope is ${currency}; Shopify commerce remains ${storeCurrency}. MER is unavailable without FX conversion.`
          : "Shopify net revenue ÷ complete same-currency paid spend"}
      />
      <AnalyticsKpi
        label="Contribution after ads"
        value={!foreignPaidScope && economics.contributionAfterAdvertising != null ? formatMoney(economics.contributionAfterAdvertising, storeCurrency) : "Unavailable"}
        detail={foreignPaidScope
          ? `Paid scope is ${currency}; Shopify commerce remains ${storeCurrency}. Contribution after ads is unavailable without FX conversion.`
          : economics.evidenceAvailable ? "Commerce contribution less compatible paid spend" : "Unavailable while required paid evidence is incomplete"}
      />
    </section>

    <div className="analytics-grid">
      <AnalyticsTrendPanel eyebrow="Commerce trend" title="Daily Shopify order value" note="Merchant-local Shopify order date" labels={performance?.points.map((point) => point.date) ?? []} values={performance?.points.map((point) => point.commerce.netOrderValue) ?? []} seriesLabel="Net order value" tone="commerce" yLabel={storeCurrency} empty="Daily commerce series is unavailable for this range." />
      <AnalyticsTrendPanel eyebrow="Paid-media trend" title="Daily paid-media spend" note={currency ? `${currency} · ${providerLabel(paid.filters.provider)}` : "Choose a paid-media currency"} labels={daily?.points.map((point) => point.date) ?? []} values={daily?.points.map((point) => point.spend) ?? []} seriesLabel="Paid spend" tone="paid" yLabel={currency} empty="No compatible daily paid-media facts exist for this provider/currency scope." />
    </div>

    <div className="analytics-grid">
      <section className="analytics-panel"><div className="analytics-panel-head"><div><span>Customer mix</span><h2>Who generated Shopify orders</h2></div><small>Commerce truth</small></div><BarList items={[{ label: "New customer orders", value: commerce.newOrders }, { label: "Returning customer orders", value: commerce.returningOrders }, { label: "Unclassified orders", value: commerce.unknownCustomerOrders }]} /></section>
      <section className="analytics-panel"><div className="analytics-panel-head"><div><span>Paid demand</span><h2>Provider snapshots</h2></div><Link className="text-action" href="/app/analytics/acquisition">Deep dive →</Link></div><ProviderSnapshots rows={evidence} /></section>
    </div>

    <div className="analytics-note">Provider attribution stays provider-reported. Shopify remains the commerce source of truth, and Metrico does not add unlike attribution models or currencies into one fake revenue total.</div>
  </>;
}

function AcquisitionView({ dashboard, paid, daily, customers, customerLoading, customerError, currency }: { dashboard: OverviewDashboardResponse; paid: UnifiedOverview; daily: AdvertisingDailyResponse | null; customers: CustomerAnalytics | null; customerLoading: boolean; customerError: string | null; currency?: string }) {
  const evidence = evidenceForCurrency(paid, currency);
  const paidSpend = paidSpendForEvidence(evidence, currency);
  const newOrders = customers?.segments.new.current.orders ?? dashboard.overview.commerce.current.newOrders;
  const returningOrders = customers?.segments.returning.current.orders ?? dashboard.overview.commerce.current.returningOrders;
  const unknownOrders = customers?.segments.unknown.current.orders ?? dashboard.overview.commerce.current.unknownCustomerOrders;
  const providerEvidenceCount = providerCount(evidence);

  return <>
    <section className="analytics-kpi-grid">
      <AnalyticsKpi label="Paid spend" value={paidSpend == null || !currency ? "Unavailable" : formatMoney(paidSpend, currency)} detail={paidSpend == null ? `No complete ${currency ?? "selected-currency"} paid-spend evidence is available in this scope` : `${providerEvidenceCount} provider${providerEvidenceCount === 1 ? "" : "s"} in selected currency`} />
      <AnalyticsKpi label="Providers with delivery" value={formatNumber(providerEvidenceCount)} detail={currency ? `${currency} provider-native reporting` : "No paid currency selected"} />
      <AnalyticsKpi label="New customer orders" value={formatNumber(newOrders)} detail="Shopify customer classification" />
      <AnalyticsKpi label="Classification coverage" value={customers ? `${(customers.coverage.current * 100).toFixed(1)}%` : "Unavailable"} detail="Share of Shopify orders classified new/returning" />
    </section>

    <div className="analytics-grid">
      <AnalyticsTrendPanel eyebrow="Paid demand" title="Daily paid-media clicks" note={currency ? `${currency} · ${providerLabel(paid.filters.provider)}` : "Choose a paid-media currency"} labels={daily?.points.map((point) => point.date) ?? []} values={daily?.points.map((point) => point.clicks) ?? []} seriesLabel="Clicks" tone="paid" empty="No daily paid-media delivery exists for this provider/currency scope." />
      <section className="analytics-panel"><div className="analytics-panel-head"><div><span>Customer acquisition</span><h2>New vs returning Shopify orders</h2></div><small>{customers ? `${(customers.coverage.current * 100).toFixed(0)}% classified` : "Classification coverage"}</small></div>{customerLoading && !customers ? <div className="surface-loading">Loading Shopify customer classification…</div> : customerError ? <div className="analytics-note">Customer classification is unavailable: {customerError}</div> : <BarList items={[{ label: "New", value: newOrders }, { label: "Returning", value: returningOrders }, { label: "Unknown", value: unknownOrders }]} />}</section>
    </div>

    <section className="analytics-panel provider-comparison-panel"><div className="analytics-panel-head"><div><span>Channel comparison</span><h2>Provider outcomes stay separate</h2></div><Link className="text-action" href="/app/ads">Open Marketing →</Link></div><ProviderSnapshots rows={evidence} /><div className="analytics-note">ROAS and conversions are shown inside their originating provider card. They are not added together when attribution models differ.</div></section>
  </>;
}

function ProviderSnapshots({ rows }: { rows: PaidEvidenceRow[] }) {
  if (!rows.length) return <div className="surface-loading">No provider evidence is available in this selected currency and period.</div>;
  return <div className="provider-snapshot-grid">{rows.map((row, index) => <article className={`analytics-channel-card provider-card-${providerClass(row.provider)}`} key={`${row.provider}:${row.currency ?? "unknown"}:${index}`}><div className="analytics-channel-card-head"><strong>{providerLabel(row.provider)}</strong><StatusBadge status={row.current.evidenceAvailable ? "LIVE" : "UNAVAILABLE"} tone={row.current.evidenceAvailable ? "good" : "neutral"} /></div><div className="analytics-channel-metrics"><div><span>Spend · {row.currency ?? "currency n/a"}</span><strong>{row.current.spend == null || !row.currency ? "Unavailable" : formatMoney(row.current.spend, row.currency)}</strong></div><div><span>ROAS</span><strong>{row.current.providerRoas == null ? "Unavailable" : `${row.current.providerRoas.toFixed(2)}×`}</strong></div><div><span>Impressions</span><strong>{row.current.impressions == null ? "Unavailable" : formatNumber(row.current.impressions)}</strong></div><div><span>Clicks</span><strong>{row.current.clicks == null ? "Unavailable" : formatNumber(row.current.clicks)}</strong></div></div></article>)}</div>;
}

function AnalyticsKpi({ label, value, detail }: { label: string; value: string; detail: string }) { return <div className="analytics-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>; }

function AnalyticsTrendPanel({ eyebrow, title, note, labels, values, seriesLabel, tone, yLabel, empty }: { eyebrow: string; title: string; note: string; labels: string[]; values: number[]; seriesLabel: string; tone: "commerce" | "paid"; yLabel?: string; empty: string }) {
  return <section className="analytics-panel"><div className="analytics-panel-head"><div><span>{eyebrow}</span><h2>{title}</h2></div><small>{note}</small></div>{labels.length && values.length ? <div className="analytics-chart-wrap"><SimpleLineChart height={280} labels={labels} series={[{ key: "series", label: seriesLabel, values, tone }]} yLabel={yLabel} /></div> : <div className="surface-loading">{empty}</div>}</section>;
}

function BarList({ items }: { items: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return <div className="analytics-bar-list">{items.map((item) => <div className="analytics-bar-row" key={item.label}><div className="analytics-bar-top"><span>{item.label}</span><strong>{formatNumber(item.value)}</strong></div><div className="analytics-bar-track"><i style={{ width: `${Math.max(item.value ? 3 : 0, item.value / max * 100)}%` }} /></div></div>)}</div>;
}

function evidenceForCurrency(paid: UnifiedOverview, currency?: string): PaidEvidenceRow[] {
  return paid.providerEvidence.filter((row) => !currency || row.currency === currency);
}

function paidSpendForEvidence(rows: PaidEvidenceRow[], currency?: string) {
  if (!currency || rows.length === 0) return null;
  if (rows.some((row) => row.currency !== currency || !row.current.evidenceAvailable || row.current.spend == null)) return null;
  return rows.reduce((sum, row) => sum + (row.current.spend ?? 0), 0);
}

function providerCount(rows: Array<{ provider: string }>) { return new Set(rows.filter((row) => row.provider !== "ALL").map((row) => row.provider)).size; }
function uniqueCurrencies(values: Array<string | null>) { return [...new Set(values.filter((value): value is string => Boolean(value)))]; }
function currencyOptions(values: string[], selected?: string) { return selected && !values.includes(selected) ? [selected, ...values] : values; }
function providerLabel(provider: string) { if (provider === "ALL") return "All providers"; if (provider === "GOOGLE_ADS") return "Google Ads"; if (provider === "TIKTOK") return "TikTok"; if (provider === "META") return "Meta"; return provider; }
function providerClass(provider: string) { return provider === "GOOGLE_ADS" ? "google" : provider.toLowerCase(); }
function tabHref(path: string, searchParams: ReturnType<typeof useSearchParams>) { const query = searchParams.toString(); return query ? `${path}?${query}` : path; }
