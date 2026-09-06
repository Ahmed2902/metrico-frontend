"use client";

import Link from "next/link";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { getMetaStatus, getTikTokStatus } from "@/modules/advertising/advertising.api";
import type { MetaStatus, TikTokStatus } from "@/modules/advertising/advertising.types";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";
import { getAdAnalytics, getAdvertisingAnalytics, getCampaignAnalytics } from "../ads-analytics.api";
import { AdvertisingNav } from "./AdvertisingNav";

export function AdsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const metaStatus = useApiResource<MetaStatus>(storeId ? `meta-status:${storeId}` : null, () => getMetaStatus(storeId!));
  const tiktokStatus = useApiResource<TikTokStatus>(storeId ? `tiktok-status:${storeId}` : null, () => getTikTokStatus(storeId!));
  const metaReady = Boolean(metaStatus.data?.connected && metaStatus.data.configured);
  const analytics = useApiResource(
    storeId && metaReady ? `advertising-analytics:${storeId}` : null,
    () => getAdvertisingAnalytics(storeId!, { days: 30 }),
  );
  const campaigns = useApiResource(
    storeId && metaReady ? `advertising-campaign-count:${storeId}` : null,
    () => getCampaignAnalytics(storeId!, { days: 30, page: 1, limit: 1 }),
  );
  const ads = useApiResource(
    storeId && metaReady ? `advertising-ad-count:${storeId}` : null,
    () => getAdAnalytics(storeId!, { days: 30, page: 1, limit: 1 }),
  );

  if (!store) return null;

  const tiktokReady = Boolean(tiktokStatus.data?.status === "ACTIVE" && tiktokStatus.data.selectedAdvertiserIds.length);
  const report = analytics.data;
  const preferredCurrency = report?.currencies.find((item) => item.currency === store.currencyCode) ?? report?.currencies[0] ?? null;

  return (
    <div className="feature-page v1-advertising-overview">
      <PageHeader
        eyebrow="Advertising"
        title="Advertising"
        description="Meta spend, attributed outcomes and creative delivery for the last 30 days."
        actions={<><Link className="secondary-button" href="/app/integrations">Manage connection</Link><button className="secondary-button" type="button" disabled={!metaReady} onClick={() => void Promise.all([analytics.reload(), campaigns.reload(), ads.reload()])}>Refresh</button></>}
      />

      <AdvertisingNav />

      {metaStatus.loading && !metaStatus.data ? (
        <StatePanel eyebrow="META" title="Checking Meta connection…" />
      ) : metaStatus.error ? (
        <StatePanel tone="error" title="Meta connection status could not be loaded." description={metaStatus.error} action={<button className="secondary-button" type="button" onClick={() => void metaStatus.reload()}>Retry connection status</button>} />
      ) : !metaReady ? (
        <StatePanel eyebrow="META REQUIRED" title="Connect Meta Ads to open Advertising." description="Select an ad account and sync Insights from Integrations." action={<Link className="primary-button" href="/app/integrations">Connect Meta Ads</Link>} />
      ) : analytics.error ? (
        <StatePanel tone="error" title="Meta analytics could not be loaded." description={analytics.error} action={<button className="secondary-button" onClick={() => void analytics.reload()}>Retry</button>} />
      ) : analytics.loading || !report ? (
        <StatePanel eyebrow="META" title="Loading advertising performance…" />
      ) : (
        <>
          <section className="v1-advertising-hero">
            <div>
              <SourceBadge source="META" />
              <span>{report.window.current.from} → {report.window.current.to}</span>
              <strong>{preferredCurrency ? formatMoney(preferredCurrency.current.spend, preferredCurrency.currency) : "No spend"}</strong>
              <p>{preferredCurrency ? `${formatNumber(preferredCurrency.current.impressions)} impressions · ${formatNumber(preferredCurrency.current.clicks)} clicks` : "No provider rows in this window"} · synced {relativeTime(report.lastInsightsSyncedAt)}</p>
            </div>
            <div className="v1-advertising-hero-meta">
              <div><span>Provider ROAS</span><strong>{preferredCurrency ? formatRatio(preferredCurrency.current.providerRoas) : "—"}</strong></div>
              <div><span>Campaigns</span><strong>{formatNumber(campaigns.data?.pagination.total)}</strong></div>
              <div><span>Ads</span><strong>{formatNumber(ads.data?.pagination.total)}</strong></div>
            </div>
          </section>

          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="META" /><strong>{report.selectedAdAccounts} selected account{report.selectedAdAccounts === 1 ? "" : "s"}</strong><span>{report.attributionSettings.length ? report.attributionSettings.join(", ") : "No attribution setting returned"}</span></div>
            <div className="v1-context-caveat"><span>Previous</span><strong>{report.window.comparison.from} → {report.window.comparison.to}</strong></div>
          </section>

          {report.currencies.length > 1 ? <StatePanel eyebrow="CURRENCY ISOLATION" title={`${report.currencies.length} Meta currencies are present.`} description="Each currency stays separate; Stride never creates a cross-currency spend or ROAS total." /> : null}

          {report.currencies.length ? (
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Meta</span><h2>Performance by currency</h2></div><SourceBadge source="META" /></div>
              <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Currency</th><th>Spend</th><th>Spend change</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Purchases</th><th>Provider value</th><th>Provider ROAS</th></tr></thead><tbody>
                {report.currencies.map((row) => <tr key={row.currency}><td><strong>{row.currency}</strong></td><td>{formatMoney(row.current.spend, row.currency)}</td><td>{formatChange(row.change.spend)}</td><td>{formatNumber(row.current.impressions)}</td><td>{formatNumber(row.current.clicks)}</td><td>{formatPercent(row.current.ctr)}</td><td>{formatNumber(row.current.purchases)}</td><td>{formatMoney(row.current.purchaseValue, row.currency)}</td><td>{formatRatio(row.current.providerRoas)}</td></tr>)}
              </tbody></table></div>
            </section>
          ) : <StatePanel title="No Meta Insights in this window." description="Sync Meta Insights from Integrations, then refresh." />}

          <section className="provider-compact-strip">
            <div>
              <span>TikTok</span>
              <strong>{tiktokReady ? "Connected as a secondary provider" : "Optional secondary provider"}</strong>
              <small>Shopify + Meta remain the primary launch intelligence sources.</small>
            </div>
            <Link className="text-action" href={tiktokReady ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokReady ? "Open TikTok →" : "Manage integrations →"}</Link>
          </section>

          <p className="data-footnote compact">Meta-attributed purchase value and ROAS remain provider evidence. Optional exact-tracking writes are merchant-initiated, previewed first, and limited to tracking parameters.</p>
        </>
      )}
    </div>
  );
}
