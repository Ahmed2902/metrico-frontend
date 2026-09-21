"use client";

import Link from "next/link";
import { useState } from "react";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { FunnelSteps } from "@/shared/components/analytics/FunnelSteps";
import { MetricCard } from "@/shared/components/analytics/MetricCard";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { launchFeatures } from "@/shared/config/features";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";
import { getAdvertisingAnalytics } from "../ads-analytics.api";
import { AdvertisingNav } from "./AdvertisingNav";

export function AdsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);
  const analytics = useApiResource(
    storeId ? `advertising-analytics:${storeId}` : null,
    ({ fresh }) => getAdvertisingAnalytics(storeId!, { days: 30 }, { fresh }),
  );

  if (!store) return null;

  const report = analytics.data;
  const metaReady = Boolean(report?.connection.connected && report.connection.configured);
  const tiktokConnected = launchFeatures.tiktok && store.tiktokConnection?.status === "ACTIVE";
  const defaultCurrency = report?.currencies.find((item) => item.currency === store.currencyCode)?.currency ?? report?.currencies[0]?.currency ?? null;
  const activeCurrency = selectedCurrency && report?.currencies.some((item) => item.currency === selectedCurrency) ? selectedCurrency : defaultCurrency;
  const preferredCurrency = report?.currencies.find((item) => item.currency === activeCurrency) ?? null;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Advertising"
        title="Meta performance"
        description="See spend, efficiency and attributed purchases without mixing currencies or hiding where the numbers came from."
        actions={<>
          <Link className="secondary-button" href="/app/mappings">Review mappings</Link>
          {launchFeatures.tiktok ? <Link className="secondary-button" href={tiktokConnected ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokConnected ? "TikTok monitor" : "Connect TikTok"}</Link> : null}
          <Link className="secondary-button" href="/app/integrations">Connections</Link>
          <button className="secondary-button" type="button" disabled={!metaReady || analytics.loading} onClick={() => void analytics.reload()}>Refresh</button>
        </>}
      />

      <AdvertisingNav />

      {analytics.loading && !report ? <StatePanel eyebrow="META" title="Loading advertising performance…" /> : null}
      {analytics.error ? <StatePanel tone="error" title="Meta analytics could not be loaded." description={analytics.error} action={<button className="secondary-button" type="button" onClick={() => void analytics.reload()}>Retry</button>} /> : null}
      {report && !metaReady ? <StatePanel eyebrow="META REQUIRED" title="Connect Meta Ads to open Advertising." description="Select an ad account and sync Insights from Integrations." action={<Link className="primary-button" href="/app/integrations">Connect Meta Ads</Link>} /> : null}

      {report && metaReady ? (
        <>
          <section className="v3-home-summary">
            <div>
              <span>Last 30 days</span>
              <strong>{report.window.current.from} → {report.window.current.to}</strong>
              <small>{formatNumber(report.selectedAdAccounts)} selected account{report.selectedAdAccounts === 1 ? "" : "s"} · synced {relativeTime(report.lastInsightsSyncedAt)}</small>
            </div>
            <div className="flex flex-wrap gap-2"><Link className="secondary-button" href="/app/ads/campaigns">Campaigns</Link><Link className="secondary-button" href="/app/ads/creatives">Creatives</Link><Link className="primary-button" href="/app/intelligence">Decisions</Link></div>
          </section>

          {report.currencies.length > 1 ? (
            <section className="v1-context-bar" aria-label="Advertising currency">
              <div className="v1-context-main">
                <strong>Reporting currency</strong>
                <span>Choose one currency at a time. Stride never blends different currencies into a fake spend or ROAS total.</span>
              </div>
              <div className="inventory-filter-row">
                {report.currencies.map((row) => (
                  <button key={row.currency} className={row.currency === activeCurrency ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setSelectedCurrency(row.currency)}>{row.currency}</button>
                ))}
              </div>
            </section>
          ) : null}

          {preferredCurrency ? (
            <section className="v3-metric-grid v3-grid-6" aria-label={`Advertising performance summary in ${preferredCurrency.currency}`}>
              <MetricCard label="Spend" value={formatMoney(preferredCurrency.current.spend, preferredCurrency.currency)} change={preferredCurrency.change.spend} inverseChange tone="paid" detail={`${formatNumber(preferredCurrency.current.impressions)} impressions`} />
              <MetricCard label="Meta ROAS" value={formatRatio(preferredCurrency.current.providerRoas)} change={preferredCurrency.change.providerRoas} tone="profit" detail="Meta-attributed purchase value ÷ spend" />
              <MetricCard label="CPA" value={preferredCurrency.current.cpa == null ? "—" : formatMoney(preferredCurrency.current.cpa, preferredCurrency.currency)} change={preferredCurrency.change.cpa} inverseChange tone="warning" detail="Cost per Meta-attributed purchase" />
              <MetricCard label="CTR" value={formatPercent(preferredCurrency.current.ctr)} change={preferredCurrency.change.ctr} tone="info" detail={`${formatNumber(preferredCurrency.current.clicks)} clicks`} />
              <MetricCard label="CPM" value={preferredCurrency.current.cpm == null ? "—" : formatMoney(preferredCurrency.current.cpm, preferredCurrency.currency)} change={preferredCurrency.change.cpm} inverseChange tone="warning" detail="Cost per 1,000 impressions" />
              <MetricCard label="Attributed purchases" value={formatNumber(preferredCurrency.current.purchases)} change={preferredCurrency.change.purchases} tone="commerce" detail={formatMoney(preferredCurrency.current.purchaseValue, preferredCurrency.currency)} />
            </section>
          ) : null}

          <div className="v3-dashboard-grid">
            <ChartCard eyebrow="Meta funnel" title="Delivery → attributed purchase" description="Meta-reported activity for the selected currency. Purchases can be fractional because Meta may use modeled or attributed action values." action={<Link className="text-action" href="/app/ads/campaigns">Campaign detail →</Link>}>
              {preferredCurrency ? <FunnelSteps steps={[
                { label: "Impressions", value: preferredCurrency.current.impressions },
                { label: "Clicks", value: preferredCurrency.current.clicks, rate: preferredCurrency.current.ctr },
                { label: "Attributed purchases", value: preferredCurrency.current.purchases, rate: preferredCurrency.current.impressions > 0 ? preferredCurrency.current.purchases / preferredCurrency.current.impressions : null },
              ]} /> : <div className="v3-chart-empty">No Meta delivery data arrived in this window.</div>}
            </ChartCard>

            <ChartCard eyebrow="Connected scope" title="What Stride is monitoring" description="Synced Meta structure and settings for the ad accounts selected for analysis." action={<Link className="text-action" href="/app/integrations">Connection details →</Link>}>
              <div className="v3-health-grid">
                <Health label="Campaigns" value={formatNumber(report.entityCounts.campaigns)} detail="synced" tone="good" />
                <Health label="Ads" value={formatNumber(report.entityCounts.ads)} detail="synced" tone="good" />
                <Health label="Accounts" value={formatNumber(report.selectedAdAccounts)} detail="selected" tone="good" />
                <Health label="Attribution" value={report.attributionSettings[0] ?? "Meta default"} detail={report.attributionSettings.length > 1 ? `${report.attributionSettings.length} settings observed` : "Meta reporting setting"} tone="warn" />
              </div>
            </ChartCard>
          </div>

          {report.currencies.length ? (
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>All currencies</span><h2>Performance by currency</h2></div><Link className="text-action" href="/app/intelligence">Review decisions →</Link></div>
              <div className="table-wrap"><table><thead><tr><th>Currency</th><th>Spend</th><th>Change</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Purchases</th><th>Meta value</th><th>ROAS</th></tr></thead><tbody>
                {report.currencies.map((row) => <tr key={row.currency}><td><strong>{row.currency}</strong></td><td>{formatMoney(row.current.spend, row.currency)}</td><td>{formatChange(row.change.spend)}</td><td>{formatNumber(row.current.impressions)}</td><td>{formatNumber(row.current.clicks)}</td><td>{formatPercent(row.current.ctr)}</td><td>{formatNumber(row.current.purchases)}</td><td>{formatMoney(row.current.purchaseValue, row.currency)}</td><td>{formatRatio(row.current.providerRoas)}</td></tr>)}
              </tbody></table></div>
            </section>
          ) : <StatePanel eyebrow="META CONNECTED" title="No delivery data has arrived yet." description={`The selected Meta account is connected, but Stride has no Insights rows for ${report.window.current.from} → ${report.window.current.to}.`} action={<Link className="secondary-button" href="/app/integrations">Review Meta connection</Link>} />}

          {launchFeatures.tiktok ? <section className="provider-compact-strip"><div><span>TikTok</span><strong>{tiktokConnected ? "Connected as a secondary provider" : "Optional secondary provider"}</strong><small>Shopify + Meta remain the primary V1 intelligence sources.</small></div><Link className="text-action" href={tiktokConnected ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokConnected ? "Open TikTok monitor →" : "Manage integrations →"}</Link></section> : null}

          <p className="data-footnote compact">Meta-attributed purchase value and ROAS are Meta-reported attribution. Shopify orders and first-party Pixel observations remain separate sources.</p>
        </>
      ) : null}
    </div>
  );
}

function Health({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: "good" | "warn" }) {
  return <div className={`v3-health-item ${tone}`}><i /><div><strong>{label}</strong><small>{detail}</small></div><span>{value}</span></div>;
}
