"use client";

import Link from "next/link";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { ComparisonBars } from "@/shared/components/analytics/ComparisonBars";
import { KpiCard } from "@/shared/components/analytics/KpiCard";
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
        description="See the direction of spend, efficiency, traffic quality and provider-attributed outcomes before drilling into campaigns and creatives."
        actions={<>
          <span className="text-xs opacity-60">Synced {relativeTime(report?.lastInsightsSyncedAt)}</span>
          <Link className="secondary-button" href="/app/mappings">Mappings</Link>
          {launchFeatures.tiktok ? <Link className="secondary-button" href={tiktokConnected ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokConnected ? "TikTok" : "Connect TikTok"}</Link> : null}
          <Link className="secondary-button" href="/app/integrations">Connection</Link>
          <button className="secondary-button" type="button" disabled={!metaReady || analytics.loading} onClick={() => void analytics.reload()}>Refresh</button>
        </>}
      />

      <AdvertisingNav />

      {analytics.loading && !report ? (
        <StatePanel eyebrow="META" title="Loading advertising performance…" />
      ) : analytics.error ? (
        <StatePanel tone="error" title="Meta analytics could not be loaded." description={analytics.error} action={<button className="secondary-button" type="button" onClick={() => void analytics.reload()}>Retry</button>} />
      ) : report && !metaReady ? (
        <StatePanel eyebrow="META REQUIRED" title="Connect Meta Ads to open Advertising." description="Select an ad account and sync Insights from Integrations." action={<Link className="primary-button" href="/app/integrations">Connect Meta Ads</Link>} />
      ) : report ? (
        <>
          {preferredCurrency ? (
            <section className="stride-kpi-grid" aria-label="Advertising KPI summary">
              <KpiCard label="Spend" value={formatMoney(preferredCurrency.current.spend, preferredCurrency.currency)} change={preferredCurrency.change.spend} detail={`${formatNumber(preferredCurrency.current.impressions)} impressions`} tone="purple" />
              <KpiCard label="Provider ROAS" value={formatRatio(preferredCurrency.current.providerRoas)} change={preferredCurrency.change.providerRoas} detail="Meta-attributed return" tone="teal" />
              <KpiCard label="CPA" value={preferredCurrency.current.cpa == null ? "—" : formatMoney(preferredCurrency.current.cpa, preferredCurrency.currency)} change={preferredCurrency.change.cpa} inverseChange detail="Cost per attributed purchase" tone="rose" />
              <KpiCard label="CTR" value={formatPercent(preferredCurrency.current.ctr)} change={preferredCurrency.change.ctr} detail={`${formatNumber(preferredCurrency.current.clicks)} clicks`} tone="blue" />
              <KpiCard label="CPM" value={preferredCurrency.current.cpm == null ? "—" : formatMoney(preferredCurrency.current.cpm, preferredCurrency.currency)} change={preferredCurrency.change.cpm} inverseChange detail="Cost per 1,000 impressions" tone="amber" />
              <KpiCard label="Attributed value" value={formatMoney(preferredCurrency.current.purchaseValue, preferredCurrency.currency)} change={preferredCurrency.change.purchaseValue} detail={`${formatNumber(preferredCurrency.current.purchases)} provider-attributed purchases`} tone="teal" />
            </section>
          ) : null}

          <section className="v1-context-bar">
            <div className="v1-context-main"><strong>{report.window.current.from} → {report.window.current.to}</strong><span>Current 30-day provider window</span></div>
            <div className="v1-context-caveat"><span>Compare</span><strong>{report.window.comparison.from} → {report.window.comparison.to}</strong></div>
          </section>

          {report.currencies.length > 1 ? <StatePanel eyebrow="CURRENCY ISOLATION" title={`${report.currencies.length} Meta currencies are present.`} description="Each currency stays separate; Stride never creates a cross-currency spend or ROAS total." /> : null}

          {preferredCurrency ? (
            <div className="stride-chart-grid-even stride-chart-grid">
              <ChartCard eyebrow="Efficiency" title="Current vs previous" description="The fastest way to see whether additional spend is producing proportional outcomes." action={<Link className="text-action" href="/app/intelligence">Review decisions →</Link>}>
                <ComparisonBars items={[
                  { label: "Spend", current: preferredCurrency.current.spend, previous: preferredCurrency.comparison.spend, currentLabel: formatMoney(preferredCurrency.current.spend, preferredCurrency.currency), previousLabel: formatMoney(preferredCurrency.comparison.spend, preferredCurrency.currency), tone: "purple" },
                  { label: "Purchase value", current: preferredCurrency.current.purchaseValue, previous: preferredCurrency.comparison.purchaseValue, currentLabel: formatMoney(preferredCurrency.current.purchaseValue, preferredCurrency.currency), previousLabel: formatMoney(preferredCurrency.comparison.purchaseValue, preferredCurrency.currency), tone: "teal" },
                  { label: "Clicks", current: preferredCurrency.current.clicks, previous: preferredCurrency.comparison.clicks, currentLabel: formatNumber(preferredCurrency.current.clicks), previousLabel: formatNumber(preferredCurrency.comparison.clicks), tone: "blue" },
                  { label: "Purchases", current: preferredCurrency.current.purchases, previous: preferredCurrency.comparison.purchases, currentLabel: formatNumber(preferredCurrency.current.purchases), previousLabel: formatNumber(preferredCurrency.comparison.purchases), tone: "amber" },
                ]} />
              </ChartCard>

              <ChartCard eyebrow="Account structure" title="Synced delivery surface" description="The entities available for investigation in the current Meta connection.">
                <div className="grid grid-cols-2 gap-3">
                  <EntityStat label="Campaigns" value={report.entityCounts.campaigns} />
                  <EntityStat label="Ad sets" value={report.entityCounts.adSets} />
                  <EntityStat label="Ads" value={report.entityCounts.ads} />
                  <EntityStat label="Creatives" value={report.entityCounts.creatives} />
                </div>
                <div className="mt-4 rounded-xl bg-[var(--v3-surface-subtle)] p-3 text-sm">
                  <strong className="block">{formatNumber(report.selectedAdAccounts)} selected account{report.selectedAdAccounts === 1 ? "" : "s"}</strong>
                  <span className="mt-1 block text-xs opacity-60">{report.attributionSettings.length ? report.attributionSettings.join(", ") : "No provider attribution setting returned"}</span>
                </div>
              </ChartCard>
            </div>
          ) : null}

          {report.currencies.length ? (
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Provider evidence</span><h2>Performance by currency</h2></div><Link className="text-action" href="/app/ads/campaigns">Open campaigns →</Link></div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Currency</th><th>Spend</th><th>Change</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Purchases</th><th>Provider value</th><th>Provider ROAS</th></tr></thead>
                  <tbody>
                    {report.currencies.map((row) => (
                      <tr key={row.currency}>
                        <td><strong>{row.currency}</strong></td>
                        <td>{formatMoney(row.current.spend, row.currency)}</td>
                        <td>{formatChange(row.change.spend)}</td>
                        <td>{formatNumber(row.current.impressions)}</td>
                        <td>{formatNumber(row.current.clicks)}</td>
                        <td>{formatPercent(row.current.ctr)}</td>
                        <td>{formatNumber(row.current.purchases)}</td>
                        <td>{formatMoney(row.current.purchaseValue, row.currency)}</td>
                        <td>{formatRatio(row.current.providerRoas)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <StatePanel eyebrow="META CONNECTED" title="No delivery evidence has arrived yet." description={`The selected Meta account is connected, but Stride has no Insights rows for ${report.window.current.from} → ${report.window.current.to}. This is expected for a new or currently inactive account.`} action={<Link className="secondary-button" href="/app/integrations">Review Meta connection</Link>} />
          )}

          {launchFeatures.tiktok ? (
            <section className="provider-compact-strip">
              <div><span>TikTok</span><strong>{tiktokConnected ? "Connected as a secondary provider" : "Optional secondary provider"}</strong><small>Shopify + Meta remain the primary V1 intelligence sources.</small></div>
              <Link className="text-action" href={tiktokConnected ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokConnected ? "Open TikTok monitor →" : "Manage integrations →"}</Link>
            </section>
          ) : null}

          <p className="data-footnote compact">Meta-attributed purchase value and ROAS remain provider evidence. Stride keeps provider truth separate from Shopify order truth and first-party Pixel attribution.</p>
        </>
      ) : null}
    </div>
  );
}

function EntityStat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl border border-[var(--v3-border)] bg-[var(--v3-surface-subtle)] p-3"><span className="text-xs opacity-60">{label}</span><strong className="mt-1 block text-2xl tracking-tight">{formatNumber(value)}</strong></div>;
}
