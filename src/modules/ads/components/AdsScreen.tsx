"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { getPerformanceAnalytics, getUnifiedAdvertisingOverview, getUnifiedDecisions, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { getMetaStatus } from "@/modules/advertising/advertising.api";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodFromSearchParams,
  analyticsPeriodLabel,
  analyticsPeriodRangeKey,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { FunnelSteps } from "@/shared/components/analytics/FunnelSteps";
import { MetricCard } from "@/shared/components/analytics/MetricCard";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { launchFeatures } from "@/shared/config/features";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { getAdvertisingAnalytics, getCampaignAnalytics } from "../ads-analytics.api";
import { AdvertisingNav } from "./AdvertisingNav";

const CAMPAIGN_LIMIT = 8;

type AccountScope = "ALL" | string;

export function AdsScreen() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodFromSearchParams(searchParams, timeZone));
  const [accountScope, setAccountScope] = useState<AccountScope>("ALL");
  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);
  const periodKey = analyticsPeriodRangeKey(period);
  const range = period.range;
  const accountId = accountScope === "ALL" ? undefined : accountScope;
  const accountKey = accountId ?? "all";

  const metaStatus = useApiResource(
    storeId ? `advertising-meta-status:${storeId}` : null,
    () => getMetaStatus(storeId!),
  );
  const canonicalMetaScope = useApiResource(
    storeId ? `advertising-meta-canonical-accounts:${storeId}:${periodKey}` : null,
    () => getUnifiedAdvertisingOverview(storeId!, { ...range, provider: "META" }),
  );
  const canonicalAccountId = accountId
    ? canonicalMetaScope.data?.accounts.find((account) => account.provider === "META" && account.providerEntityId === accountId)?.id
    : undefined;
  const decisionRequest = { ...range, provider: "META" as const, accountId: canonicalAccountId };
  const canLoadDecisions = Boolean(storeId && (!accountId || canonicalAccountId));
  const analytics = useApiResource(
    storeId ? `advertising-analytics:${storeId}:${periodKey}:${accountKey}` : null,
    ({ fresh }) => getAdvertisingAnalytics(storeId!, { ...range, accountId }, { fresh }),
  );
  const report = analytics.data;
  const defaultCurrency = report?.currencies.find((item) => item.currency === store?.currencyCode)?.currency ?? report?.currencies[0]?.currency ?? null;
  const activeCurrency = selectedCurrency && report?.currencies.some((item) => item.currency === selectedCurrency) ? selectedCurrency : defaultCurrency;
  const campaignPreviewAvailable = Boolean(activeCurrency && report?.currencies.length === 1);
  const performance = useApiResource(
    storeId && !accountId ? `advertising-performance:${storeId}:${periodKey}` : null,
    () => getPerformanceAnalytics(storeId!, range),
  );
  const campaigns = useApiResource(
    storeId && campaignPreviewAvailable ? `advertising-campaigns:${storeId}:${periodKey}:${accountKey}:${activeCurrency}` : null,
    () => getCampaignAnalytics(storeId!, { ...range, accountId, page: 1, limit: CAMPAIGN_LIMIT }),
  );
  const intelligence = useApiResource(
    canLoadDecisions ? `advertising-decisions:${storeId}:${unifiedRangeKey(decisionRequest)}` : null,
    ({ fresh }) => getUnifiedDecisions(storeId!, decisionRequest, { fresh }),
  );

  if (!store) return null;

  const metaReady = Boolean(report?.connection.connected && report.connection.configured);
  const tiktokConnected = launchFeatures.tiktok && store.tiktokConnection?.status === "ACTIVE";
  const selectedAccount = accountId ? metaStatus.data?.adAccounts.find((account) => account.metaAccountId === accountId) ?? null : null;
  const selectableMetaAccounts = (metaStatus.data?.adAccounts ?? []).filter((metaAccount) =>
    canonicalMetaScope.data?.accounts.some((account) => account.provider === "META" && account.providerEntityId === metaAccount.metaAccountId),
  );
  const accountScopeLabel = selectedAccount ? selectedAccount.name : accountId ? "Selected Meta account" : "All selected Meta accounts";
  const preferredCurrency = report?.currencies.find((item) => item.currency === activeCurrency) ?? null;
  const campaignItems = campaigns.data?.items ?? [];
  const advertisingDecisions = (intelligence.data?.recommendations ?? []).filter((item) =>
    (item.lifecycleState === "OPEN" || item.lifecycleState === "REVIEWED")
      && ["CAMPAIGN_EFFICIENCY", "ADSET_EFFICIENCY", "AD_EFFICIENCY", "CREATIVE_FATIGUE", "VIDEO_RETENTION", "PAID_COMMERCE_MISMATCH", "INVENTORY_SPEND_CONFLICT", "MAPPING_HEALTH", "ATTRIBUTION_HEALTH", "PAID_MEDIA_EFFICIENCY", "PAID_MEDIA_DELIVERY"].includes(item.category),
  ).slice(0, 4);
  const selectedPeriodLabel = analyticsPeriodLabel(period);
  const trendAvailable = !accountId && activeCurrency === store.currencyCode && performance.data?.currency === store.currencyCode;
  const trendPoints = trendAvailable ? performance.data?.points ?? [] : [];

  function scopedHref(path: string, explicitCanonicalAccountId = canonicalAccountId) {
    const params = new URLSearchParams();
    params.set("provider", "META");
    if (explicitCanonicalAccountId) params.set("accountId", explicitCanonicalAccountId);
    if (range.from && range.to) {
      params.set("from", range.from);
      params.set("to", range.to);
    }
    if (range.days != null) params.set("days", String(range.days));
    return `${path}?${params.toString()}`;
  }

  function changePeriod(next: AnalyticsPeriodSelection) {
    setPeriod(next);
    const params = new URLSearchParams(searchParams.toString());
    params.set("provider", "META");
    params.delete("from");
    params.delete("to");
    params.delete("days");
    if (next.range.from && next.range.to) {
      params.set("from", next.range.from);
      params.set("to", next.range.to);
    }
    if (next.range.days != null) params.set("days", String(next.range.days));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function changeAccount(next: string) {
    setSelectedCurrency(null);
    if (next === "ALL") {
      setAccountScope(next);
      const params = new URLSearchParams(searchParams.toString());
      params.delete("accountId");
      params.set("provider", "META");
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      return;
    }

    const canonical = canonicalMetaScope.data?.accounts.find((account) => account.provider === "META" && account.providerEntityId === next)?.id;
    if (!canonical) return;
    setAccountScope(next);
    const params = new URLSearchParams(searchParams.toString());
    params.set("provider", "META");
    params.set("accountId", canonical);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Advertising"
        title="Meta performance"
        description="See what Meta is spending, what it is returning, where performance changed, and what needs attention."
        actions={<>
          <AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={analytics.loading} onChange={changePeriod} />
          <Link className="secondary-button" href="/app/mappings">Review mappings</Link>
          {launchFeatures.tiktok ? <Link className="secondary-button" href={tiktokConnected ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokConnected ? "TikTok monitor" : "Connect TikTok"}</Link> : null}
          <button className="secondary-button" type="button" disabled={!metaReady || analytics.loading} onClick={() => void Promise.all([analytics.reload(), performance.reload(), campaigns.reload(), intelligence.reload(), metaStatus.reload(), canonicalMetaScope.reload()])}>Refresh</button>
        </>}
      />

      <AdvertisingNav />

      {analytics.loading && !report ? <StatePanel eyebrow="META" title="Loading advertising performance…" /> : null}
      {analytics.error ? <StatePanel tone="error" title="Meta analytics could not be loaded." description={analytics.error} action={<button className="secondary-button" type="button" onClick={() => void analytics.reload()}>Retry</button>} /> : null}
      {report && !metaReady ? <StatePanel eyebrow="META REQUIRED" title="Connect Meta Ads to open Advertising." description="Select an ad account and sync insights from Integrations." action={<Link className="primary-button" href="/app/integrations">Connect Meta Ads</Link>} /> : null}

      {report && metaReady ? (
        <>
          <section className="v3-home-summary">
            <div>
              <span>{selectedPeriodLabel} · {accountScopeLabel}</span>
              <strong>{report.window.current.from} → {report.window.current.to}</strong>
              <small>{formatNumber(report.selectedAdAccounts)} account{report.selectedAdAccounts === 1 ? "" : "s"} in this view · synced {relativeTime(report.lastInsightsSyncedAt)}</small>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selectableMetaAccounts.length > 1 ? (
                <label className="account-scope-select">
                  <span className="sr-only">Meta account scope</span>
                  <select aria-label="Meta account scope" value={accountScope} onChange={(event) => changeAccount(event.target.value)}>
                    <option value="ALL">All selected accounts</option>
                    {selectableMetaAccounts.map((account) => <option key={account.metaAccountId} value={account.metaAccountId}>{account.name} · {account.currency}</option>)}
                  </select>
                </label>
              ) : null}
              {report.currencies.length > 1 ? (
                <div className="currency-switcher" aria-label="Advertising currency">
                  {report.currencies.map((item) => (
                    <button key={item.currency} type="button" className={item.currency === activeCurrency ? "active" : ""} onClick={() => setSelectedCurrency(item.currency)}>
                      {item.currency}
                    </button>
                  ))}
                </div>
              ) : null}
              <Link className="secondary-button" href={scopedHref("/app/ads/campaigns")}>Campaigns</Link>
              <Link className="secondary-button" href={scopedHref("/app/ads/creatives")}>Creatives</Link>
              <Link className="primary-button" href={scopedHref("/app/intelligence")}>Decisions</Link>
            </div>
          </section>

          {preferredCurrency ? (
            <section className="v3-metric-grid v3-grid-6" aria-label="Advertising performance summary">
              <MetricCard label="Spend" value={formatMoney(preferredCurrency.current.spend, preferredCurrency.currency)} change={preferredCurrency.change.spend} inverseChange tone="paid" detail={`${formatNumber(preferredCurrency.current.impressions)} impressions`} />
              <MetricCard label="Meta ROAS" value={formatRatio(preferredCurrency.current.providerRoas)} change={preferredCurrency.change.providerRoas} tone="profit" detail="Meta-attributed purchase value ÷ spend" />
              <MetricCard label="CPA" value={preferredCurrency.current.cpa == null ? "—" : formatMoney(preferredCurrency.current.cpa, preferredCurrency.currency)} change={preferredCurrency.change.cpa} inverseChange tone="warning" detail="Cost per Meta-attributed purchase" />
              <MetricCard label="CTR" value={formatPercent(preferredCurrency.current.ctr)} change={preferredCurrency.change.ctr} tone="info" detail={`${formatNumber(preferredCurrency.current.clicks)} clicks`} />
              <MetricCard label="CPM" value={preferredCurrency.current.cpm == null ? "—" : formatMoney(preferredCurrency.current.cpm, preferredCurrency.currency)} change={preferredCurrency.change.cpm} inverseChange tone="warning" detail="Cost per 1,000 impressions" />
              <MetricCard label="Purchases" value={formatNumber(preferredCurrency.current.purchases)} change={preferredCurrency.change.purchases} tone="commerce" detail={formatMoney(preferredCurrency.current.purchaseValue, preferredCurrency.currency)} />
            </section>
          ) : null}

          <AdvertisingAttention
            currency={activeCurrency}
            storeCurrency={store.currencyCode}
            currencies={report.currencies.length}
            attributionSettings={report.attributionSettings}
            decisions={advertisingDecisions}
            intelligenceError={intelligence.error}
            decisionsHref={scopedHref("/app/intelligence")}
          />

          <div className="v3-dashboard-grid">
            <ChartCard eyebrow="Performance trend" title="Spend and Meta-attributed value" description={accountId ? "Daily cross-channel trend is intentionally hidden while one Meta account is selected because the current daily commerce read is store-scoped. Account KPIs and campaigns above remain fully scoped." : trendAvailable ? `Daily ${store.currencyCode} Meta spend and attributed purchase value for the selected period.` : `Daily trend is available for the Shopify store currency (${store.currencyCode}); ${activeCurrency ?? "this currency"} remains isolated instead of being converted.`} action={<Link className="text-action" href="/app/analytics">Cross-channel analytics →</Link>}>
              {trendAvailable && trendPoints.length ? (
                <SimpleLineChart
                  labels={trendPoints.map((point) => point.date)}
                  series={[
                    { key: "spend", label: "Meta spend", values: trendPoints.map((point) => point.advertising.spend), tone: "paid" },
                    { key: "value", label: "Meta purchase value", values: trendPoints.map((point) => point.advertising.purchaseValue), tone: "commerce" },
                  ]}
                  yLabel={store.currencyCode}
                />
              ) : <div className="v3-chart-empty">{accountId ? "Switch to All selected accounts to view the store-level daily cross-channel trend." : performance.loading ? "Loading daily performance…" : performance.error ? "Daily performance is temporarily unavailable." : "No same-currency daily Meta rows were returned for this period."}</div>}
            </ChartCard>

            <ChartCard eyebrow="Meta funnel" title="Delivery → attributed purchase" description={`Meta-reported activity for ${accountScopeLabel.toLowerCase()} in the selected currency.`} action={<Link className="text-action" href={scopedHref("/app/ads/campaigns")}>Campaign detail →</Link>}>
              {preferredCurrency ? <FunnelSteps steps={[
                { label: "Impressions", value: preferredCurrency.current.impressions },
                { label: "Clicks", value: preferredCurrency.current.clicks, rate: preferredCurrency.current.ctr },
                { label: "Attributed purchases", value: preferredCurrency.current.purchases, rate: preferredCurrency.current.impressions > 0 ? preferredCurrency.current.purchases / preferredCurrency.current.impressions : null },
              ]} /> : <div className="v3-chart-empty">No Meta delivery data arrived in this window.</div>}
            </ChartCard>
          </div>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar"><div><span>Campaigns · {accountScopeLabel} · {activeCurrency ?? "selected currency"}</span><h2>Campaign performance</h2></div><Link className="text-action" href={scopedHref("/app/ads/campaigns")}>Open all campaigns →</Link></div>
            {!activeCurrency ? <StatePanel title="No campaign delivery data is available for this period." description="Meta is connected, but this view has no reporting currency to use for a campaign preview." /> : report.currencies.length > 1 ? <StatePanel eyebrow="CURRENCY-SAFE PREVIEW" title="Select one Meta account to preview campaigns here." description="Stride keeps provider currencies separate and does not scan multiple campaign pages in the browser just to build a currency subset. Open Campaigns for the complete paginated list, or narrow the account scope." action={<Link className="secondary-button" href={scopedHref("/app/ads/campaigns")}>Open campaigns</Link>} /> : campaigns.error ? <StatePanel tone="error" title="Campaign performance could not be loaded." description={campaigns.error} action={<button className="secondary-button" onClick={() => void campaigns.reload()}>Retry campaigns</button>} /> : campaignItems.length ? (
              <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Campaign</th><th>Status</th><th>Spend</th><th>Meta ROAS</th><th>Purchases</th><th>CTR</th><th>CPA</th><th>Change</th><th /></tr></thead><tbody>
                {campaignItems.map((item) => <tr key={item.entity.id}><td><div className="v1-table-primary"><strong>{item.entity.name}</strong><span>{item.entity.objective ? titleCase(item.entity.objective) : "Meta campaign"}</span></div></td><td><StatusBadge status={item.entity.effectiveStatus ?? item.entity.configuredStatus ?? "UNKNOWN"} /></td><td>{formatMoney(item.current.spend, item.currency ?? activeCurrency ?? store.currencyCode)}</td><td>{formatRatio(item.current.providerRoas)}</td><td>{formatNumber(item.current.purchases)}</td><td>{formatPercent(item.current.ctr)}</td><td>{item.current.cpa == null ? "—" : formatMoney(item.current.cpa, item.currency ?? activeCurrency ?? store.currencyCode)}</td><td>{formatChange(item.change.providerRoas)}</td><td><Link className="row-action" href={scopedHref(`/app/ads/campaigns/${item.entity.id}`)}>Inspect →</Link></td></tr>)}
              </tbody></table></div>
            ) : <StatePanel title="No campaigns match this account and period." description={campaigns.loading ? "Loading campaign performance…" : "No campaign rows were returned for the selected Meta account scope and period."} />}
          </section>

          <div className="v3-dashboard-grid">
            <ChartCard eyebrow="Account health" title="What Stride is monitoring" description="Synced Meta hierarchy and settings for the selected account scope." action={<Link className="text-action" href="/app/integrations">Connection details →</Link>}>
              <div className="v3-health-grid">
                <Health label="Campaigns" value={formatNumber(report.entityCounts.campaigns)} detail="synced" tone="good" />
                <Health label="Ads" value={formatNumber(report.entityCounts.ads)} detail="synced" tone="good" />
                <Health label="Accounts" value={formatNumber(report.selectedAdAccounts)} detail={accountId ? "in this view" : "selected"} tone="good" />
                <Health label="Attribution" value={report.attributionSettings[0] ?? "Meta default"} detail={report.attributionSettings.length > 1 ? `${report.attributionSettings.length} settings observed` : "Meta reporting setting"} tone={report.attributionSettings.length > 1 ? "warn" : "good"} />
              </div>
            </ChartCard>

            <ChartCard eyebrow="Source boundaries" title="What these numbers mean" description="Provider metrics and Shopify commerce truth remain intentionally separate.">
              <div className="v3-health-grid">
                <Health label="Spend" value="Meta" detail="provider reported" tone="good" />
                <Health label="Purchases" value="Meta" detail="provider attributed" tone="good" />
                <Health label="Commerce truth" value="Shopify" detail="orders and refunds" tone="good" />
                <Health label="Cross-channel" value="Mapped" detail="only when evidence permits" tone="warn" />
              </div>
            </ChartCard>
          </div>

          {report.currencies.length > 1 ? (
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>{accountScopeLabel}</span><h2>Performance by currency</h2></div><Link className="text-action" href={scopedHref("/app/intelligence")}>Review decisions →</Link></div>
              <div className="table-wrap"><table><thead><tr><th>Currency</th><th>Spend</th><th>Change</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Purchases</th><th>Meta value</th><th>ROAS</th></tr></thead><tbody>
                {report.currencies.map((row) => <tr key={row.currency}><td><strong>{row.currency}</strong></td><td>{formatMoney(row.current.spend, row.currency)}</td><td>{formatChange(row.change.spend)}</td><td>{formatNumber(row.current.impressions)}</td><td>{formatNumber(row.current.clicks)}</td><td>{formatPercent(row.current.ctr)}</td><td>{formatNumber(row.current.purchases)}</td><td>{formatMoney(row.current.purchaseValue, row.currency)}</td><td>{formatRatio(row.current.providerRoas)}</td></tr>)}
              </tbody></table></div>
            </section>
          ) : report.currencies.length === 0 ? <StatePanel eyebrow="META CONNECTED" title="No delivery data has arrived yet." description={`The selected Meta account scope is connected, but Stride has no Insights rows for ${report.window.current.from} → ${report.window.current.to}.`} action={<Link className="secondary-button" href="/app/integrations">Review Meta connection</Link>} /> : null}

          {launchFeatures.tiktok ? <section className="provider-compact-strip"><div><span>TikTok</span><strong>{tiktokConnected ? "Connected as a secondary provider" : "Optional secondary provider"}</strong><small>Shopify + Meta remain the primary V1 intelligence sources.</small></div><Link className="text-action" href={tiktokConnected ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokConnected ? "Open TikTok monitor →" : "Manage integrations →"}</Link></section> : null}

          <p className="data-footnote compact">Meta purchase value and ROAS are Meta-attributed metrics. Shopify orders remain the source of truth for commerce outcomes. Account scope only includes Meta ad accounts selected in Integrations.</p>
        </>
      ) : null}
    </div>
  );
}

function AdvertisingAttention({ currency, storeCurrency, currencies, attributionSettings, decisions, intelligenceError, decisionsHref }: { currency: string | null; storeCurrency: string; currencies: number; attributionSettings: string[]; decisions: Array<{ occurrenceKey: string; title: string; decisionMessage: string; severity: string; decisionAction: string }>; intelligenceError: string | null; decisionsHref: string }) {
  if (!decisions.length && currencies <= 1 && attributionSettings.length <= 1 && !intelligenceError) return null;
  return (
    <section className="v1-data-surface">
      <div className="v1-data-toolbar"><div><span>Needs attention</span><h2>Advertising checks and decisions</h2></div><Link className="text-action" href={decisionsHref}>Open Decisions →</Link></div>
      <div className="v3-attention-list">
        {currency && currency !== storeCurrency ? <div className="v3-attention-row"><span>Currency</span><div><strong>{currency} cannot be blended with {storeCurrency}</strong><small>Stride keeps this provider reporting separate instead of applying an implicit FX conversion.</small></div><StatusBadge status="SEPARATE" tone="warn" /></div> : null}
        {currencies > 1 ? <div className="v3-attention-row"><span>Reporting</span><div><strong>Multiple Meta currencies are active</strong><small>Use the currency switcher to inspect each one independently.</small></div><StatusBadge status={`${currencies} CURRENCIES`} tone="info" /></div> : null}
        {attributionSettings.length > 1 ? <div className="v3-attention-row"><span>Attribution</span><div><strong>Meta is reporting more than one attribution setting</strong><small>Compare campaigns carefully because provider attribution windows are not identical.</small></div><StatusBadge status="REVIEW" tone="warn" /></div> : null}
        {decisions.map((item) => <Link className="v3-attention-row" href={decisionsHref} key={item.occurrenceKey}><span>Decision</span><div><strong>{item.title}</strong><small>{item.decisionMessage}</small></div><StatusBadge status={item.decisionAction} tone={item.severity === "CRITICAL" || item.severity === "HIGH" ? "danger" : item.severity === "MEDIUM" ? "warn" : "neutral"} /></Link>)}
        {intelligenceError ? <div className="v3-attention-row"><span>Decisions</span><div><strong>Decision checks are temporarily unavailable</strong><small>Meta performance remains visible; retry from Decisions for rule-based guidance.</small></div><StatusBadge status="UNAVAILABLE" tone="warn" /></div> : null}
      </div>
    </section>
  );
}

function Health({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: "good" | "warn" }) {
  return <div className={`v3-health-item ${tone}`}><i /><div><strong>{label}</strong><small>{detail}</small></div><span>{value}</span></div>;
}
