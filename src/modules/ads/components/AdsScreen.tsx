"use client";

import Link from "next/link";
import { useMemo } from "react";
import type {
  MetaAd,
  MetaCampaign,
  MetaInsight,
  MetaStatus,
  Paged,
  TikTokAd,
  TikTokCampaign,
  TikTokInsight,
  TikTokStatus,
} from "@/modules/advertising/advertising.types";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";
import { useStorePagedResource } from "@/shared/hooks/useStorePagedResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { dateWindow, summarizeMeta, summarizeTikTok, type PaidSummary } from "../paid-monitoring";

export function AdsScreen() {
  const { store } = useSession();
  const window = useMemo(() => dateWindow(14), []);
  const metaStatus = useStoreResource<MetaStatus>(store ? "/integrations/meta/status" : null);
  const tiktokStatus = useStoreResource<TikTokStatus>(store ? "/integrations/tiktok/status" : null);
  const metaReady = Boolean(metaStatus.data?.connected && metaStatus.data.configured);
  const tiktokReady = Boolean(
    tiktokStatus.data?.status === "ACTIVE" && tiktokStatus.data.selectedAdvertiserIds.length,
  );

  const metaCampaigns = useStoreResource<Paged<MetaCampaign>>(
    metaReady ? "/integrations/meta/campaigns?page=1&limit=1" : null,
  );
  const metaAds = useStoreResource<Paged<MetaAd>>(
    metaReady ? "/integrations/meta/ads?page=1&limit=1" : null,
  );
  const metaInsights = useStorePagedResource<MetaInsight>(
    metaReady ? `/integrations/meta/insights?from=${window.from}&to=${window.to}` : null,
    50,
  );

  const tiktokCampaigns = useStoreResource<Paged<TikTokCampaign>>(
    tiktokReady ? "/integrations/tiktok/campaigns?page=1&limit=1" : null,
  );
  const tiktokAds = useStoreResource<Paged<TikTokAd>>(
    tiktokReady ? "/integrations/tiktok/ads?page=1&limit=1" : null,
  );
  const tiktokInsights = useStorePagedResource<TikTokInsight>(
    tiktokReady ? `/integrations/tiktok/insights?from=${window.from}&to=${window.to}` : null,
    50,
  );

  if (!store) return null;

  const metaSummary = summarizeMeta(metaInsights.data?.items ?? []);
  const tiktokSummary = summarizeTikTok(tiktokInsights.data?.items ?? []);
  const connectedProviders = Number(metaReady) + Number(tiktokReady);
  const totalAds = (metaAds.data?.total ?? 0) + (tiktokAds.data?.total ?? 0);
  const totalCampaigns = (metaCampaigns.data?.total ?? 0) + (tiktokCampaigns.data?.total ?? 0);
  const totalImpressions = metaSummary.impressions + tiktokSummary.impressions;
  const totalClicks = metaSummary.clicks + tiktokSummary.clicks;
  const reportingLoading = metaInsights.loading || tiktokInsights.loading;
  const reportingError = metaInsights.error ?? tiktokInsights.error;

  return (
    <div className="feature-page paid-command-page">
      <PageHeader
        eyebrow="Paid demand · command center"
        title="Advertising monitor"
        description="See Meta and TikTok delivery beside the commerce system they support. Stride keeps each provider's money and attribution separate instead of manufacturing one blended answer."
        actions={<Link className="secondary-button" href="/app/integrations">Manage providers</Link>}
      />

      {!metaReady && !tiktokReady ? (
        <StatePanel
          eyebrow="PAID DATA REQUIRED"
          title="Connect a paid channel to open advertising monitoring."
          description="Authorize Meta Ads or TikTok Ads, choose the advertiser assets for this Shopify store, then sync hierarchy and daily reporting."
          action={<Link className="primary-button" href="/app/integrations">Connect a provider</Link>}
        />
      ) : (
        <>
          <section className="paid-command-summary">
            <div className="paid-command-summary-copy">
              <span>14-day paid delivery</span>
              <strong>{reportingLoading ? "Reading provider delivery…" : `${formatNumber(totalImpressions)} impressions across ${connectedProviders} channel${connectedProviders === 1 ? "" : "s"}.`}</strong>
              <p>{formatNumber(totalClicks)} provider-reported clicks · {formatNumber(totalCampaigns)} synced campaigns · {formatNumber(totalAds)} current ads</p>
            </div>
            <div className="paid-command-summary-status">
              <div><i className={metaReady ? "good" : ""} /><span>Meta Ads</span><strong>{metaReady ? "Monitoring" : "Not connected"}</strong></div>
              <div><i className={tiktokReady ? "good" : ""} /><span>TikTok Ads</span><strong>{tiktokReady ? "Monitoring" : "Not connected"}</strong></div>
            </div>
          </section>

          {reportingError ? (
            <StatePanel
              tone="error"
              eyebrow="PAID REPORTING"
              title="One provider reporting window could not be loaded."
              description={reportingError}
            />
          ) : null}

          <section className="paid-command-grid">
            <ProviderOverviewCard
              provider="meta"
              ready={metaReady}
              status={metaStatus.data?.status ?? "DISCONNECTED"}
              lastSyncedAt={metaStatus.data?.connection?.lastSyncedAt}
              summary={metaSummary}
              complete={metaInsights.data?.complete === true}
              loading={metaInsights.loading || metaCampaigns.loading || metaAds.loading}
              campaigns={metaCampaigns.data?.total ?? 0}
              ads={metaAds.data?.total ?? 0}
              href="/app/ads/meta"
            />
            <ProviderOverviewCard
              provider="tiktok"
              ready={tiktokReady}
              status={tiktokStatus.data?.status ?? "DISCONNECTED"}
              lastSyncedAt={tiktokStatus.data?.lastSyncedAt}
              summary={tiktokSummary}
              complete={tiktokInsights.data?.complete === true}
              loading={tiktokInsights.loading || tiktokCampaigns.loading || tiktokAds.loading}
              campaigns={tiktokCampaigns.data?.total ?? 0}
              ads={tiktokAds.data?.total ?? 0}
              href="/app/ads/tiktok"
            />
          </section>

          <section className="surface-card paid-command-principles">
            <div className="surface-card-head">
              <div><span>Operating model</span><h2>What this monitoring layer is for</h2></div>
            </div>
            <div className="paid-principle-grid">
              <div><span>01</span><strong>Watch provider delivery</strong><p>Campaign, ad-set/ad-group, ad, creative, spend, clicks, conversion signal, and ROAS stay visible at their real provider level.</p></div>
              <div><span>02</span><strong>Keep attribution explicit</strong><p>Meta and TikTok values are never silently mixed. Different currencies and incomplete reporting windows are called out instead of averaged away.</p></div>
              <div><span>03</span><strong>Join only with evidence</strong><p>Shopify product mapping remains a separate confidence signal. A paid ad is not treated as a product fact until mapping evidence supports it.</p></div>
              <div><span>04</span><strong>Monitor, do not mutate</strong><p>This workspace is read-only. Budgets, bids, statuses, and creatives still change at the provider unless a future merchant-controlled workflow explicitly adds writes.</p></div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function ProviderOverviewCard({
  provider,
  ready,
  status,
  lastSyncedAt,
  summary,
  complete,
  loading,
  campaigns,
  ads,
  href,
}: {
  provider: "meta" | "tiktok";
  ready: boolean;
  status: string;
  lastSyncedAt?: string | null;
  summary: PaidSummary;
  complete: boolean;
  loading: boolean;
  campaigns: number;
  ads: number;
  href: string;
}) {
  const name = provider === "meta" ? "Meta Ads" : "TikTok Ads";
  const spend = loading
    ? "Loading…"
    : !complete
      ? "Partial"
      : summary.currencyConflict
        ? "Multiple currencies"
        : summary.currency
          ? formatMoney(summary.spend, summary.currency)
          : summary.spend > 0
            ? summary.spend.toLocaleString()
            : "—";

  return (
    <article className={`paid-provider-overview ${provider}${ready ? " ready" : ""}`}>
      <div className="paid-provider-overview-head">
        <div className={`paid-provider-mark ${provider}`}>{provider === "meta" ? "M" : "T"}</div>
        <div><span>Paid channel</span><h2>{name}</h2></div>
        <StatusBadge status={status} />
      </div>

      {ready ? (
        <>
          <div className="paid-provider-big-metric">
            <span>Spend · 14d</span>
            <strong>{spend}</strong>
            <small>{complete ? `Synced ${relativeTime(lastSyncedAt)}` : "Full-window money aggregate withheld until reporting is complete"}</small>
          </div>
          <div className="paid-provider-stat-grid">
            <div><span>ROAS</span><strong>{complete && summary.roas != null ? `${summary.roas.toFixed(2)}×` : "—"}</strong></div>
            <div><span>Campaigns</span><strong>{formatNumber(campaigns)}</strong></div>
            <div><span>Ads</span><strong>{formatNumber(ads)}</strong></div>
            <div><span>Clicks</span><strong>{formatNumber(summary.clicks)}</strong></div>
          </div>
          <Link className="paid-provider-open" href={href}>Open {name} monitor <span aria-hidden="true">↗</span></Link>
        </>
      ) : (
        <div className="paid-provider-empty">
          <strong>{name} is not configured.</strong>
          <p>Connect the provider and choose the advertising assets that belong to this store.</p>
          <Link href="/app/integrations">Open integrations →</Link>
        </div>
      )}
    </article>
  );
}
