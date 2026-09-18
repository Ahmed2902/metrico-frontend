"use client";

import Link from "next/link";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { launchFeatures } from "@/shared/config/features";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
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
        description="Understand where Meta spend is going, how delivery is changing, and which campaigns, ads and creatives deserve attention."
        actions={<>
          <Link className="secondary-button" href="/app/mappings">Review mappings</Link>
          {launchFeatures.tiktok ? <Link className="secondary-button" href={tiktokConnected ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokConnected ? "TikTok monitor" : "Connect TikTok"}</Link> : null}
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
          <section className="stride-v2-ad-hero">
            <div className="stride-v2-ad-hero-main">
              <span>Meta spend · last 30 days</span>
              <strong>{preferredCurrency ? formatMoney(preferredCurrency.current.spend, preferredCurrency.currency) : "No spend"}</strong>
              <small>{preferredCurrency ? `${formatNumber(preferredCurrency.current.impressions)} impressions · ${formatNumber(preferredCurrency.current.clicks)} clicks` : "No provider rows in this window"} · synced {relativeTime(report.lastInsightsSyncedAt)}</small>
            </div>
            <div className="stride-v2-ad-hero-metric"><span>Provider ROAS</span><strong>{preferredCurrency ? formatRatio(preferredCurrency.current.providerRoas) : "—"}</strong><small>Meta-attributed provider evidence</small></div>
            <div className="stride-v2-ad-hero-metric"><span>Campaigns</span><strong>{formatNumber(report.entityCounts.campaigns)}</strong><small>{formatNumber(report.entityCounts.ads)} ads synced</small></div>
            <div className="stride-v2-ad-hero-metric"><span>Selected accounts</span><strong>{formatNumber(report.selectedAdAccounts)}</strong><small>{report.attributionSettings.length ? report.attributionSettings.join(", ") : "No attribution setting returned"}</small></div>
          </section>

          <section className="v1-context-bar">
            <div className="v1-context-main"><strong>Current window</strong><span>{report.window.current.from} → {report.window.current.to}</span></div>
            <div className="v1-context-caveat"><span>Previous</span><strong>{report.window.comparison.from} → {report.window.comparison.to}</strong></div>
          </section>

          {report.currencies.length > 1 ? <StatePanel eyebrow="CURRENCY ISOLATION" title={`${report.currencies.length} Meta currencies are present.`} description="Each currency stays separate; Stride never creates a cross-currency spend or ROAS total." /> : null}

          {report.currencies.length ? (
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Provider evidence</span><h2>Performance by currency</h2></div><Link className="text-action" href="/app/intelligence">Review decisions →</Link></div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Currency</th><th>Spend</th><th>Spend change</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Purchases</th><th>Provider value</th><th>Provider ROAS</th></tr></thead>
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
            <StatePanel
              eyebrow="META CONNECTED"
              title="No delivery evidence has arrived yet."
              description={`The selected Meta account is connected, but Stride has no Insights rows for ${report.window.current.from} → ${report.window.current.to}. This is expected for a new or currently inactive account.`}
              action={<Link className="secondary-button" href="/app/integrations">Review Meta connection</Link>}
            />
          )}

          {launchFeatures.tiktok ? (
            <section className="provider-compact-strip">
              <div>
                <span>TikTok</span>
                <strong>{tiktokConnected ? "Connected as a secondary provider" : "Optional secondary provider"}</strong>
                <small>Shopify + Meta remain the primary V1 intelligence sources.</small>
              </div>
              <Link className="text-action" href={tiktokConnected ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokConnected ? "Open TikTok monitor →" : "Manage integrations →"}</Link>
            </section>
          ) : null}

          <p className="data-footnote compact">Meta-attributed purchase value and ROAS remain provider evidence. Stride keeps provider truth separate from Shopify order truth and first-party Pixel attribution.</p>
        </>
      ) : null}
    </div>
  );
}
