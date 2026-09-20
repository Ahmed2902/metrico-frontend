"use client";

import Link from "next/link";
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
  const analytics = useApiResource(
    storeId ? `advertising-analytics:${storeId}` : null,
    ({ fresh }) => getAdvertisingAnalytics(storeId!, { days: 30 }, { fresh }),
  );

  if (!store) return null;

  const report = analytics.data;
  const metaReady = Boolean(report?.connection.connected && report.connection.configured);
  const tiktokConnected = launchFeatures.tiktok && store.tiktokConnection?.status === "ACTIVE";
  const preferredCurrency = report?.currencies.find((item) => item.currency === store.currencyCode) ?? report?.currencies[0] ?? null;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Paid media"
        title="Advertising"
        description="Meta performance with immediate period comparisons, provider attribution context and drill-down into campaigns, ads and creatives."
        actions={<>
          <Link className="secondary-button" href="/app/mappings">Review mappings</Link>
          {launchFeatures.tiktok ? <Link className="secondary-button" href={tiktokConnected ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokConnected ? "TikTok monitor" : "Connect TikTok"}</Link> : null}
          <Link className="secondary-button" href="/app/integrations">Connection</Link>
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
              <span>Meta provider evidence · 30 days</span>
              <strong>{report.window.current.from} → {report.window.current.to}</strong>
              <small>{formatNumber(report.selectedAdAccounts)} selected account{report.selectedAdAccounts === 1 ? "" : "s"} · synced {relativeTime(report.lastInsightsSyncedAt)}</small>
            </div>
            <div className="flex flex-wrap gap-2"><Link className="secondary-button" href="/app/ads/campaigns">Campaigns</Link><Link className="secondary-button" href="/app/ads/creatives">Creatives</Link><Link className="primary-button" href="/app/intelligence">Decisions</Link></div>
          </section>

          {preferredCurrency ? (
            <section className="v3-metric-grid v3-grid-6" aria-label="Advertising performance summary">
              <MetricCard label="Spend" value={formatMoney(preferredCurrency.current.spend, preferredCurrency.currency)} change={preferredCurrency.change.spend} inverseChange tone="paid" detail={`${formatNumber(preferredCurrency.current.impressions)} impressions`} />
              <MetricCard label="Provider ROAS" value={formatRatio(preferredCurrency.current.providerRoas)} change={preferredCurrency.change.providerRoas} tone="profit" detail="Meta-attributed purchase value ÷ spend" />
              <MetricCard label="CPA" value={preferredCurrency.current.cpa == null ? "—" : formatMoney(preferredCurrency.current.cpa, preferredCurrency.currency)} change={preferredCurrency.change.cpa} inverseChange tone="warning" detail="Cost per Meta-attributed purchase" />
              <MetricCard label="CTR" value={formatPercent(preferredCurrency.current.ctr)} change={preferredCurrency.change.ctr} tone="info" detail={`${formatNumber(preferredCurrency.current.clicks)} clicks`} />
              <MetricCard label="CPM" value={preferredCurrency.current.cpm == null ? "—" : formatMoney(preferredCurrency.current.cpm, preferredCurrency.currency)} change={preferredCurrency.change.cpm} inverseChange tone="warning" detail="Cost per 1,000 impressions" />
              <MetricCard label="Purchases" value={formatNumber(preferredCurrency.current.purchases)} change={preferredCurrency.change.purchases} tone="commerce" detail={formatMoney(preferredCurrency.current.purchaseValue, preferredCurrency.currency)} />
            </section>
          ) : null}

          {report.currencies.length > 1 ? <StatePanel eyebrow="CURRENCY ISOLATION" title={`${report.currencies.length} Meta currencies are present.`} description="Each currency stays separate; Stride never creates a cross-currency spend or ROAS total." /> : null}

          <div className="v3-dashboard-grid">
            <ChartCard eyebrow="Provider funnel" title="Delivery → attributed purchase" description="Meta-reported activity. Purchases can be fractional because provider attribution uses modeled/attributed action values." action={<Link className="text-action" href="/app/ads/campaigns">Campaign detail →</Link>}>
              {preferredCurrency ? <FunnelSteps steps={[
                { label: "Impressions", value: preferredCurrency.current.impressions },
                { label: "Clicks", value: preferredCurrency.current.clicks, rate: preferredCurrency.current.ctr },
                { label: "Attributed purchases", value: Math.round(preferredCurrency.current.purchases), rate: preferredCurrency.current.impressions > 0 ? preferredCurrency.current.purchases / preferredCurrency.current.impressions : null },
              ]} /> : <div className="v3-chart-empty">No provider delivery evidence arrived in this window.</div>}
            </ChartCard>

            <ChartCard eyebrow="Account structure" title="What Stride is monitoring" description="Synced Meta hierarchy and provider settings for the selected account scope." action={<Link className="text-action" href="/app/integrations">Connection details →</Link>}>
              <div className="v3-health-grid">
                <Health label="Campaigns" value={formatNumber(report.entityCounts.campaigns)} detail="synced entities" tone="good" />
                <Health label="Ads" value={formatNumber(report.entityCounts.ads)} detail="synced entities" tone="good" />
                <Health label="Accounts" value={formatNumber(report.selectedAdAccounts)} detail="selected for analysis" tone="good" />
                <Health label="Attribution" value={report.attributionSettings[0] ?? "Provider default"} detail={report.attributionSettings.length > 1 ? `${report.attributionSettings.length} settings observed` : "Meta reporting setting"} tone="warn" />
              </div>
            </ChartCard>
          </div>

          {report.currencies.length ? (
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Provider evidence</span><h2>Performance by currency</h2></div><Link className="text-action" href="/app/intelligence">Review decisions →</Link></div>
              <div className="table-wrap"><table><thead><tr><th>Currency</th><th>Spend</th><th>Change</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Purchases</th><th>Provider value</th><th>ROAS</th></tr></thead><tbody>
                {report.currencies.map((row) => <tr key={row.currency}><td><strong>{row.currency}</strong></td><td>{formatMoney(row.current.spend, row.currency)}</td><td>{formatChange(row.change.spend)}</td><td>{formatNumber(row.current.impressions)}</td><td>{formatNumber(row.current.clicks)}</td><td>{formatPercent(row.current.ctr)}</td><td>{formatNumber(row.current.purchases)}</td><td>{formatMoney(row.current.purchaseValue, row.currency)}</td><td>{formatRatio(row.current.providerRoas)}</td></tr>)}
              </tbody></table></div>
            </section>
          ) : <StatePanel eyebrow="META CONNECTED" title="No delivery evidence has arrived yet." description={`The selected Meta account is connected, but Stride has no Insights rows for ${report.window.current.from} → ${report.window.current.to}.`} action={<Link className="secondary-button" href="/app/integrations">Review Meta connection</Link>} />}

          {launchFeatures.tiktok ? <section className="provider-compact-strip"><div><span>TikTok</span><strong>{tiktokConnected ? "Connected as a secondary provider" : "Optional secondary provider"}</strong><small>Shopify + Meta remain the primary V1 intelligence sources.</small></div><Link className="text-action" href={tiktokConnected ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokConnected ? "Open TikTok monitor →" : "Manage integrations →"}</Link></section> : null}

          <p className="data-footnote compact">Meta-attributed purchase value and ROAS remain provider evidence. Stride keeps provider truth separate from Shopify order truth and first-party Pixel attribution.</p>
        </>
      ) : null}
    </div>
  );
}

function Health({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: "good" | "warn" }) {
  return <div className={`v3-health-item ${tone}`}><i /><div><strong>{label}</strong><small>{detail}</small></div><span>{value}</span></div>;
}
