"use client";

import Link from "next/link";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { getMetaStatus, getTikTokStatus } from "@/modules/advertising/advertising.api";
import type { MetaStatus, TikTokStatus } from "@/modules/advertising/advertising.types";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";
import { getAdAnalytics, getAdvertisingAnalytics, getCampaignAnalytics } from "../ads-analytics.api";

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
        eyebrow="Advertising · Meta historical analytics"
        title="Advertising"
        description="Meta provider reporting with a real historical comparison window. Provider-attributed purchase value and ROAS remain explicitly Meta-sourced and never overwrite Shopify commerce truth."
        actions={<><Link className="secondary-button" href="/app/integrations">Manage Meta connection</Link><button className="secondary-button" type="button" disabled={!metaReady} onClick={() => void Promise.all([analytics.reload(), campaigns.reload(), ads.reload()])}>Refresh</button></>}
      />

      {!metaReady ? (
        <StatePanel eyebrow="META REQUIRED" title="Connect Meta Ads to open the launch advertising workspace." description="Stride V1 only needs the base read permission plus a selected ad account for core historical campaign, ad-set, ad and creative analytics." action={<Link className="primary-button" href="/app/integrations">Connect Meta Ads</Link>} />
      ) : analytics.error ? (
        <StatePanel tone="error" title="Meta historical analytics could not be loaded." description={analytics.error} action={<button className="secondary-button" onClick={() => void analytics.reload()}>Retry</button>} />
      ) : analytics.loading || !report ? (
        <StatePanel eyebrow="META" title="Building historical advertising analytics…" description="Reading selected accounts and comparing the current 30 days with the immediately preceding period." />
      ) : (
        <>
          <section className="v1-advertising-hero">
            <div>
              <SourceBadge source="META" />
              <span>Provider reporting · {report.window.current.from} → {report.window.current.to}</span>
              <strong>{preferredCurrency ? formatMoney(preferredCurrency.current.spend, preferredCurrency.currency) : "No spend in current window"}</strong>
              <p>{preferredCurrency ? `${formatNumber(preferredCurrency.current.impressions)} impressions · ${formatNumber(preferredCurrency.current.clicks)} clicks` : "No same-window provider rows"} · synced {relativeTime(report.lastInsightsSyncedAt)}</p>
            </div>
            <div className="v1-advertising-hero-meta">
              <div><span>Provider ROAS</span><strong>{preferredCurrency ? formatRatio(preferredCurrency.current.providerRoas) : "—"}</strong></div>
              <div><span>Campaigns</span><strong>{formatNumber(campaigns.data?.pagination.total)}</strong></div>
              <div><span>Ads</span><strong>{formatNumber(ads.data?.pagination.total)}</strong></div>
            </div>
          </section>

          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="META" /><strong>{report.selectedAdAccounts} selected ad account{report.selectedAdAccounts === 1 ? "" : "s"}</strong><span>{report.attributionSettings.length ? `Attribution: ${report.attributionSettings.join(", ")}` : "No attribution setting returned in the current window"}</span></div>
            <div className="v1-context-caveat"><span>Comparison</span><strong>{report.window.comparison.from} → {report.window.comparison.to}</strong></div>
          </section>

          {report.currencies.length > 1 ? <StatePanel eyebrow="CURRENCY ISOLATION" title={`${report.currencies.length} Meta account currencies are present.`} description="Stride keeps each currency in a separate row and never sums them into a fake cross-currency spend or ROAS total." /> : null}

          {report.currencies.length ? (
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Historical provider evidence</span><h2>Performance by currency</h2></div><SourceBadge source="META" /></div>
              <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Currency</th><th>Spend</th><th>Spend change</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Purchases</th><th>Provider value</th><th>Provider ROAS</th></tr></thead><tbody>
                {report.currencies.map((row) => <tr key={row.currency}><td><strong>{row.currency}</strong></td><td>{formatMoney(row.current.spend, row.currency)}</td><td>{formatChange(row.change.spend)}</td><td>{formatNumber(row.current.impressions)}</td><td>{formatNumber(row.current.clicks)}</td><td>{formatPercent(row.current.ctr)}</td><td>{formatNumber(row.current.purchases)}</td><td>{formatMoney(row.current.purchaseValue, row.currency)}</td><td>{formatRatio(row.current.providerRoas)}</td></tr>)}
              </tbody></table></div>
            </section>
          ) : <StatePanel title="No Meta insight rows exist in the current or comparison window." description="Sync Meta Insights from Integrations, then refresh this workspace." />}

          <section className="v1-advertising-nav-grid">
            <HierarchyCard href="/app/ads/campaigns" eyebrow="01" title="Campaigns" description="Status, objective, provider budget and historical comparison metrics." />
            <HierarchyCard href="/app/ads/ad-sets" eyebrow="02" title="Ad Sets" description="Optimization, billing, budget and observed delivery at ad-set grain." />
            <HierarchyCard href="/app/ads/ads" eyebrow="03" title="Ads" description="Ad-level historical delivery and current creative context." />
            <HierarchyCard href="/app/ads/creatives" eyebrow="04" title="Creatives" description="Creative previews and historical delivery symptoms without predictive fatigue scores." />
          </section>

          <div className="v1-advertising-grid">
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>V1 truth contract</span><h2>What these numbers mean</h2></div><StatusBadge status="READ ONLY" tone="good" /></div>
              <div className="v1-evidence-list">
                <div><strong>Meta attribution stays Meta attribution.</strong><span>Provider purchase value and ROAS are never relabeled as Shopify revenue.</span></div>
                <div><strong>Comparison is backend-computed.</strong><span>Current and immediately preceding windows use the same stable service semantics.</span></div>
                <div><strong>Money stays currency-safe.</strong><span>Different account currencies are isolated instead of silently summed.</span></div>
                <div><strong>No automatic mutations.</strong><span>This is historical evidence and diagnosis, not an ad-account control plane.</span></div>
              </div>
            </section>

            <aside className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Secondary provider</span><h2>TikTok</h2></div><StatusBadge status={tiktokReady ? "CONNECTED" : "OPTIONAL"} tone={tiktokReady ? "good" : "neutral"} /></div>
              <div className="v1-secondary-provider-card"><p>The TikTok integration remains available for continuity, but Shopify + Meta define primary V1 intelligence and historical comparison semantics.</p><Link href={tiktokReady ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokReady ? "Open existing TikTok monitor →" : "Manage integrations →"}</Link></div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function HierarchyCard({ href, eyebrow, title, description }: { href: string; eyebrow: string; title: string; description: string }) {
  return <Link className="v1-hierarchy-card" href={href}><span>{eyebrow}</span><strong>{title}</strong><p>{description}</p><small>Open →</small></Link>;
}
