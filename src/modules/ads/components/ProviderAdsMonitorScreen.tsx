"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type {
  MetaAd,
  MetaAdSet,
  MetaCampaign,
  MetaInsight,
  MetaStatus,
  TikTokAd,
  TikTokAdGroup,
  TikTokCampaign,
  TikTokInsight,
  TikTokStatus,
} from "@/modules/advertising/advertising.types";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { useStorePagedResource } from "@/shared/hooks/useStorePagedResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import {
  aggregateMeta,
  aggregateTikTok,
  dateWindow,
  isActiveStatus,
  summarizeMeta,
  summarizeTikTok,
  type PaidSummary,
} from "../paid-monitoring";

type Provider = "meta" | "tiktok";
type Level = "campaigns" | "groups" | "ads";

const ranges = [7, 14, 30] as const;

export function ProviderAdsMonitorScreen({ provider }: { provider: Provider }) {
  const { store } = useSession();
  const [days, setDays] = useState<(typeof ranges)[number]>(14);
  const [level, setLevel] = useState<Level>("campaigns");
  const window = useMemo(() => dateWindow(days), [days]);

  const metaStatus = useStoreResource<MetaStatus>(
    provider === "meta" && store ? "/integrations/meta/status" : null,
  );
  const tiktokStatus = useStoreResource<TikTokStatus>(
    provider === "tiktok" && store ? "/integrations/tiktok/status" : null,
  );

  const metaReady = Boolean(metaStatus.data?.connected && metaStatus.data.configured);
  const tiktokReady = Boolean(
    tiktokStatus.data?.status === "ACTIVE" && tiktokStatus.data.selectedAdvertiserIds.length,
  );
  const ready = provider === "meta" ? metaReady : tiktokReady;

  const metaCampaigns = useStorePagedResource<MetaCampaign>(
    provider === "meta" && ready ? "/integrations/meta/campaigns" : null,
    20,
  );
  const metaAdSets = useStorePagedResource<MetaAdSet>(
    provider === "meta" && ready ? "/integrations/meta/adsets" : null,
    20,
  );
  const metaAds = useStorePagedResource<MetaAd>(
    provider === "meta" && ready ? "/integrations/meta/ads" : null,
    20,
  );
  const metaInsights = useStorePagedResource<MetaInsight>(
    provider === "meta" && ready
      ? `/integrations/meta/insights?from=${window.from}&to=${window.to}`
      : null,
    50,
  );

  const tiktokCampaigns = useStorePagedResource<TikTokCampaign>(
    provider === "tiktok" && ready ? "/integrations/tiktok/campaigns" : null,
    20,
  );
  const tiktokAdGroups = useStorePagedResource<TikTokAdGroup>(
    provider === "tiktok" && ready ? "/integrations/tiktok/adgroups" : null,
    20,
  );
  const tiktokAds = useStorePagedResource<TikTokAd>(
    provider === "tiktok" && ready ? "/integrations/tiktok/ads" : null,
    20,
  );
  const tiktokInsights = useStorePagedResource<TikTokInsight>(
    provider === "tiktok" && ready
      ? `/integrations/tiktok/insights?from=${window.from}&to=${window.to}`
      : null,
    50,
  );

  if (!store) return null;

  const providerName = provider === "meta" ? "Meta Ads" : "TikTok Ads";
  const statusLoading = provider === "meta" ? metaStatus.loading : tiktokStatus.loading;
  const providerStatus =
    provider === "meta" ? metaStatus.data?.status ?? "DISCONNECTED" : tiktokStatus.data?.status ?? "DISCONNECTED";
  const lastSyncedAt =
    provider === "meta" ? metaStatus.data?.connection?.lastSyncedAt : tiktokStatus.data?.lastSyncedAt;

  if (statusLoading) {
    return (
      <div className="feature-page paid-monitor-page">
        <PageHeader
          eyebrow="Paid demand · monitoring"
          title={providerName}
          description="Reading the provider connection and selected advertising assets."
        />
        <MonitorSkeleton />
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="feature-page paid-monitor-page">
        <PageHeader
          eyebrow="Paid demand · monitoring"
          title={providerName}
          description={`Monitor ${providerName} hierarchy and daily attributed performance without changing campaigns from Stride.`}
          actions={<Link className="secondary-button" href="/app/ads">Paid overview</Link>}
        />
        <StatePanel
          eyebrow="PROVIDER SETUP"
          title={`${providerName} is not ready for monitoring.`}
          description={
            provider === "meta"
              ? "Authorize Meta Ads and select at least one ad account. Stride only needs read access for the core monitoring workflow."
              : "Authorize TikTok Ads and select at least one advertiser before opening the monitoring workspace."
          }
          action={<Link className="primary-button" href="/app/integrations">Open integrations</Link>}
        />
      </div>
    );
  }

  const insightState = provider === "meta" ? metaInsights : tiktokInsights;
  const summary =
    provider === "meta"
      ? summarizeMeta(metaInsights.data?.items ?? [])
      : summarizeTikTok(tiktokInsights.data?.items ?? []);
  const reportingComplete = insightState.data?.complete === true;
  const campaigns = provider === "meta" ? metaCampaigns.data?.items ?? [] : tiktokCampaigns.data?.items ?? [];
  const groups = provider === "meta" ? metaAdSets.data?.items ?? [] : tiktokAdGroups.data?.items ?? [];
  const ads = provider === "meta" ? metaAds.data?.items ?? [] : tiktokAds.data?.items ?? [];
  const hierarchyLoading =
    provider === "meta"
      ? metaCampaigns.loading || metaAdSets.loading || metaAds.loading
      : tiktokCampaigns.loading || tiktokAdGroups.loading || tiktokAds.loading;
  const hierarchyError =
    provider === "meta"
      ? metaCampaigns.error ?? metaAdSets.error ?? metaAds.error
      : tiktokCampaigns.error ?? tiktokAdGroups.error ?? tiktokAds.error;
  const currentLevelLoading = hierarchyLoading || insightState.loading;

  const campaignMetrics =
    provider === "meta"
      ? aggregateMeta(metaInsights.data?.items ?? [], "campaign")
      : aggregateTikTok(tiktokInsights.data?.items ?? [], "campaign");
  const groupMetrics =
    provider === "meta"
      ? aggregateMeta(metaInsights.data?.items ?? [], "adSet")
      : aggregateTikTok(tiktokInsights.data?.items ?? [], "adGroup");
  const adMetrics =
    provider === "meta"
      ? aggregateMeta(metaInsights.data?.items ?? [], "ad")
      : aggregateTikTok(tiktokInsights.data?.items ?? [], "ad");

  const activeCampaigns = campaigns.filter((item) =>
    isActiveStatus(
      provider === "meta"
        ? (item as MetaCampaign).effectiveStatus
        : (item as TikTokCampaign).operationStatus,
    ),
  ).length;
  const activeAds = ads.filter((item) =>
    isActiveStatus(provider === "meta" ? (item as MetaAd).effectiveStatus : (item as TikTokAd).operationStatus),
  ).length;

  const spendValue = reportingComplete ? moneyValue(summary) : "Partial";
  const spendDetail = reportingComplete
    ? summary.currencyConflict
      ? "Multiple account currencies — not blended"
      : `${days}-day provider-attributed spend`
    : `${formatNumber(insightState.data?.items.length)} of ${formatNumber(insightState.data?.total)} daily rows loaded`;

  async function refreshAll() {
    if (provider === "meta") {
      await Promise.all([
        metaStatus.reload(),
        metaCampaigns.reload(),
        metaAdSets.reload(),
        metaAds.reload(),
        metaInsights.reload(),
      ]);
    } else {
      await Promise.all([
        tiktokStatus.reload(),
        tiktokCampaigns.reload(),
        tiktokAdGroups.reload(),
        tiktokAds.reload(),
        tiktokInsights.reload(),
      ]);
    }
  }

  return (
    <div className="feature-page paid-monitor-page">
      <PageHeader
        eyebrow={`Paid demand · ${providerName}`}
        title={`${providerName} monitor`}
        description={`Follow campaign structure, delivery, spend, conversion signal, and creative state from one read-only operating view. Provider attribution stays explicit; Shopify commerce truth stays separate.`}
        actions={
          <>
            <Link className="secondary-button" href="/app/ads">All paid demand</Link>
            <button className="secondary-button" type="button" onClick={() => void refreshAll()}>
              Refresh view
            </button>
          </>
        }
      />

      <section className="paid-monitor-hero">
        <div className="paid-monitor-provider">
          <div className={`paid-provider-mark ${provider}`}>{provider === "meta" ? "M" : "T"}</div>
          <div>
            <span>Provider connection</span>
            <strong>{providerName}</strong>
            <small>Last provider sync · {relativeTime(lastSyncedAt)}</small>
          </div>
        </div>
        <div className="paid-monitor-hero-meta">
          <StatusBadge status={providerStatus} />
          <div className="range-switch" aria-label="Reporting range">
            {ranges.map((range) => (
              <button
                className={days === range ? "active" : ""}
                type="button"
                key={range}
                onClick={() => setDays(range)}
              >
                {range}d
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="metric-card-grid paid-monitor-metrics">
        <MetricBlock label="Spend" value={spendValue} detail={spendDetail} />
        <MetricBlock
          label="ROAS"
          value={reportingComplete && summary.roas != null ? `${summary.roas.toFixed(2)}×` : "—"}
          detail={reportingComplete ? "Provider conversion value ÷ provider spend" : "Withheld until reporting is complete"}
        />
        <MetricBlock
          label="Delivery"
          value={reportingComplete ? formatNumber(summary.impressions) : "Partial"}
          detail={`${formatNumber(summary.clicks)} clicks${summary.ctr != null ? ` · ${summary.ctr.toFixed(2)}% CTR` : ""}`}
        />
        <MetricBlock
          label="Active structure"
          value={`${formatNumber(activeCampaigns)} / ${formatNumber(activeAds)}`}
          detail="Active campaigns / active ads in the synced hierarchy"
        />
      </section>

      {!reportingComplete && !insightState.loading ? (
        <div className="reporting-warning">
          <span>Partial reporting window</span>
          <strong>Stride is not presenting incomplete spend or ROAS as a full-period result.</strong>
          <p>Load the remaining provider insight pages or reduce the reporting range. Delivery rows stay visible while money aggregates remain protected.</p>
        </div>
      ) : null}

      {insightState.error ? (
        <StatePanel
          tone="error"
          eyebrow="REPORTING"
          title={`${providerName} performance could not be loaded.`}
          description={insightState.error}
          action={<button className="secondary-button" onClick={() => void insightState.reload()}>Retry reporting</button>}
        />
      ) : null}

      <section className="surface-card paid-monitor-surface">
        <div className="paid-monitor-toolbar">
          <div>
            <span>Hierarchy monitor</span>
            <h2>Inspect the provider at the level you manage it.</h2>
          </div>
          <div className="monitor-level-switch" role="tablist" aria-label={`${providerName} hierarchy level`}>
            <LevelButton active={level === "campaigns"} onClick={() => setLevel("campaigns")}>Campaigns</LevelButton>
            <LevelButton active={level === "groups"} onClick={() => setLevel("groups")}>
              {provider === "meta" ? "Ad sets" : "Ad groups"}
            </LevelButton>
            <LevelButton active={level === "ads"} onClick={() => setLevel("ads")}>Ads</LevelButton>
          </div>
        </div>

        <div className="paid-monitor-context-strip">
          <div><span>Campaigns</span><strong>{formatNumber(campaigns.length)}</strong><small>{formatNumber(activeCampaigns)} active</small></div>
          <div><span>{provider === "meta" ? "Ad sets" : "Ad groups"}</span><strong>{formatNumber(groups.length)}</strong><small>Current synced structure</small></div>
          <div><span>Ads</span><strong>{formatNumber(ads.length)}</strong><small>{formatNumber(activeAds)} active</small></div>
          <div><span>Insight rows</span><strong>{formatNumber(insightState.data?.items.length)}</strong><small>{reportingComplete ? `${days}-day window complete` : `${formatNumber(insightState.data?.total)} available`}</small></div>
        </div>

        {hierarchyError ? (
          <StatePanel tone="error" title={`${providerName} hierarchy could not be loaded.`} description={hierarchyError} />
        ) : currentLevelLoading ? (
          <div className="monitor-table-loading"><span /><span /><span /><span /></div>
        ) : level === "campaigns" ? (
          provider === "meta" ? (
            <MetaCampaignTable items={metaCampaigns.data?.items ?? []} metrics={campaignMetrics} complete={reportingComplete} />
          ) : (
            <TikTokCampaignTable items={tiktokCampaigns.data?.items ?? []} metrics={campaignMetrics} complete={reportingComplete} />
          )
        ) : level === "groups" ? (
          provider === "meta" ? (
            <MetaAdSetTable items={metaAdSets.data?.items ?? []} metrics={groupMetrics} complete={reportingComplete} />
          ) : (
            <TikTokAdGroupTable items={tiktokAdGroups.data?.items ?? []} metrics={groupMetrics} complete={reportingComplete} campaigns={tiktokCampaigns.data?.items ?? []} />
          )
        ) : provider === "meta" ? (
          <MetaAdTable items={metaAds.data?.items ?? []} metrics={adMetrics} complete={reportingComplete} />
        ) : (
          <TikTokAdTable items={tiktokAds.data?.items ?? []} metrics={adMetrics} complete={reportingComplete} campaigns={tiktokCampaigns.data?.items ?? []} />
        )}
      </section>

      <div className="provider-readonly-note">
        <span>Read-only monitoring</span>
        <strong>Stride does not change budgets, bids, campaign state, or creative state from this screen.</strong>
        <p>The provider remains the execution surface. Stride keeps monitoring and evidence separate from mutations until a merchant explicitly chooses otherwise in a future workflow.</p>
      </div>
    </div>
  );
}

function MetricBlock({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="metric-card paid-metric-card">
      <span className="metric-card-label">{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

function LevelButton({ active, onClick, children }: { active: boolean; onClick(): void; children: React.ReactNode }) {
  return <button className={active ? "active" : ""} role="tab" aria-selected={active} type="button" onClick={onClick}>{children}</button>;
}

function moneyValue(metric: PaidSummary) {
  if (metric.currencyConflict) return "Multiple currencies";
  if (!metric.currency) return metric.spend > 0 ? metric.spend.toLocaleString() : "—";
  return formatMoney(metric.spend, metric.currency);
}

function minorMoney(value: string | null | undefined, currency: string | null | undefined) {
  if (value == null) return "—";
  const numeric = Number(value);
  return Number.isFinite(numeric) ? formatMoney(numeric / 100, currency) : "—";
}

function majorMoney(value: string | null | undefined, currency: string | null | undefined) {
  if (value == null) return "—";
  const numeric = Number(value);
  return Number.isFinite(numeric) ? formatMoney(numeric, currency) : "—";
}

function MetricCells({ metric, complete }: { metric?: PaidSummary; complete: boolean }) {
  if (!metric) {
    return <><td className="numeric-cell">—</td><td className="numeric-cell">—</td><td className="numeric-cell">—</td><td className="numeric-cell">—</td></>;
  }
  return (
    <>
      <td className="numeric-cell">{complete ? moneyValue(metric) : "Partial"}</td>
      <td className="numeric-cell">{formatNumber(metric.clicks)}</td>
      <td className="numeric-cell">{formatNumber(metric.conversions)}</td>
      <td className="numeric-cell">{complete && metric.roas != null ? `${metric.roas.toFixed(2)}×` : "—"}</td>
    </>
  );
}

function EmptyHierarchy({ label }: { label: string }) {
  return <StatePanel title={`No ${label} are available in the current provider snapshot.`} description="Run a provider hierarchy sync from Integrations, then return to this monitor." />;
}

function MetaCampaignTable({ items, metrics, complete }: { items: MetaCampaign[]; metrics: Map<string, PaidSummary>; complete: boolean }) {
  if (!items.length) return <EmptyHierarchy label="Meta campaigns" />;
  return (
    <div className="table-wrap">
      <table className="premium-table paid-monitor-table">
        <thead><tr><th>Campaign</th><th>Status</th><th>Objective</th><th>Budget</th><th>Spend</th><th>Clicks</th><th>Purchases</th><th>ROAS</th></tr></thead>
        <tbody>{items.map((campaign) => {
          const budget = campaign.dailyBudgetMinor ?? campaign.lifetimeBudgetMinor;
          return <tr key={campaign.metaCampaignId}>
            <td><div className="table-primary"><strong>{campaign.name}</strong><span>{campaign.adAccount.name} · {campaign.metaCampaignId}</span></div></td>
            <td><StatusBadge status={campaign.effectiveStatus ?? campaign.configuredStatus ?? "UNKNOWN"} /></td>
            <td>{titleCase(campaign.objective)}</td>
            <td className="numeric-cell">{minorMoney(budget, campaign.adAccount.currency)}</td>
            <MetricCells metric={metrics.get(campaign.metaCampaignId)} complete={complete} />
          </tr>;
        })}</tbody>
      </table>
    </div>
  );
}

function MetaAdSetTable({ items, metrics, complete }: { items: MetaAdSet[]; metrics: Map<string, PaidSummary>; complete: boolean }) {
  if (!items.length) return <EmptyHierarchy label="Meta ad sets" />;
  return (
    <div className="table-wrap">
      <table className="premium-table paid-monitor-table">
        <thead><tr><th>Ad set</th><th>Status</th><th>Campaign</th><th>Optimization</th><th>Budget</th><th>Spend</th><th>Clicks</th><th>Purchases</th><th>ROAS</th></tr></thead>
        <tbody>{items.map((group) => <tr key={group.metaAdSetId}>
          <td><div className="table-primary"><strong>{group.name}</strong><span>{group.metaAdSetId}</span></div></td>
          <td><StatusBadge status={group.effectiveStatus ?? group.configuredStatus ?? "UNKNOWN"} /></td>
          <td>{group.campaign.name}</td>
          <td><div className="table-primary"><strong>{titleCase(group.optimizationGoal)}</strong><span>{titleCase(group.billingEvent)}</span></div></td>
          <td className="numeric-cell">{minorMoney(group.dailyBudgetMinor ?? group.lifetimeBudgetMinor, group.adAccount.currency)}</td>
          <MetricCells metric={metrics.get(group.metaAdSetId)} complete={complete} />
        </tr>)}</tbody>
      </table>
    </div>
  );
}

function MetaAdTable({ items, metrics, complete }: { items: MetaAd[]; metrics: Map<string, PaidSummary>; complete: boolean }) {
  if (!items.length) return <EmptyHierarchy label="Meta ads" />;
  return (
    <div className="table-wrap">
      <table className="premium-table paid-monitor-table creative-monitor-table">
        <thead><tr><th>Creative / ad</th><th>Status</th><th>Campaign / ad set</th><th>Shopify mapping</th><th>Spend</th><th>Clicks</th><th>Purchases</th><th>ROAS</th></tr></thead>
        <tbody>{items.map((ad) => <tr key={ad.metaAdId}>
          <td><CreativeCell provider="meta" title={ad.name} subtitle={ad.creative?.title ?? ad.creative?.body ?? ad.metaAdId} imageUrl={ad.creative?.thumbnailUrl ?? ad.creative?.imageUrl} /></td>
          <td><StatusBadge status={ad.effectiveStatus ?? ad.configuredStatus ?? "UNKNOWN"} /></td>
          <td><div className="table-primary"><strong>{ad.campaign.name}</strong><span>{ad.adSet.name}</span></div></td>
          <td><MappingCell scope={ad.targetScope} confidence={ad.targetScopeConfidence} /></td>
          <MetricCells metric={metrics.get(ad.metaAdId)} complete={complete} />
        </tr>)}</tbody>
      </table>
    </div>
  );
}

function TikTokCampaignTable({ items, metrics, complete }: { items: TikTokCampaign[]; metrics: Map<string, PaidSummary>; complete: boolean }) {
  if (!items.length) return <EmptyHierarchy label="TikTok campaigns" />;
  return (
    <div className="table-wrap">
      <table className="premium-table paid-monitor-table">
        <thead><tr><th>Campaign</th><th>Status</th><th>Objective</th><th>Budget</th><th>Spend</th><th>Clicks</th><th>Conversions</th><th>ROAS</th></tr></thead>
        <tbody>{items.map((campaign) => <tr key={campaign.tiktokCampaignId}>
          <td><div className="table-primary"><strong>{campaign.name}</strong><span>{campaign.advertiser.name} · {campaign.tiktokCampaignId}</span></div></td>
          <td><StatusBadge status={campaign.operationStatus ?? campaign.secondaryStatus ?? "UNKNOWN"} /></td>
          <td><div className="table-primary"><strong>{titleCase(campaign.objectiveType)}</strong><span>{campaign.isSmartPerformance ? "Smart+" : titleCase(campaign.campaignType)}</span></div></td>
          <td className="numeric-cell">{majorMoney(campaign.budget, campaign.advertiser.currency)}</td>
          <MetricCells metric={metrics.get(campaign.tiktokCampaignId)} complete={complete} />
        </tr>)}</tbody>
      </table>
    </div>
  );
}

function TikTokAdGroupTable({ items, metrics, complete, campaigns }: { items: TikTokAdGroup[]; metrics: Map<string, PaidSummary>; complete: boolean; campaigns: TikTokCampaign[] }) {
  if (!items.length) return <EmptyHierarchy label="TikTok ad groups" />;
  const currencies = new Map(campaigns.map((campaign) => [campaign.tiktokCampaignId, campaign.advertiser.currency]));
  return (
    <div className="table-wrap">
      <table className="premium-table paid-monitor-table">
        <thead><tr><th>Ad group</th><th>Status</th><th>Campaign</th><th>Optimization</th><th>Budget</th><th>Spend</th><th>Clicks</th><th>Conversions</th><th>ROAS</th></tr></thead>
        <tbody>{items.map((group) => <tr key={group.tiktokAdGroupId}>
          <td><div className="table-primary"><strong>{group.name}</strong><span>{group.tiktokAdGroupId}</span></div></td>
          <td><StatusBadge status={group.operationStatus ?? group.secondaryStatus ?? "UNKNOWN"} /></td>
          <td>{group.campaign.name}</td>
          <td><div className="table-primary"><strong>{titleCase(group.optimizationGoal)}</strong><span>{titleCase(group.billingEvent)}</span></div></td>
          <td className="numeric-cell">{majorMoney(group.budget, currencies.get(group.campaign.tiktokCampaignId))}</td>
          <MetricCells metric={metrics.get(group.tiktokAdGroupId)} complete={complete} />
        </tr>)}</tbody>
      </table>
    </div>
  );
}

function TikTokAdTable({ items, metrics, complete, campaigns }: { items: TikTokAd[]; metrics: Map<string, PaidSummary>; complete: boolean; campaigns: TikTokCampaign[] }) {
  if (!items.length) return <EmptyHierarchy label="TikTok ads" />;
  const campaignNames = new Map(campaigns.map((campaign) => [campaign.tiktokCampaignId, campaign.name]));
  return (
    <div className="table-wrap">
      <table className="premium-table paid-monitor-table creative-monitor-table">
        <thead><tr><th>Creative / ad</th><th>Status</th><th>Campaign / ad group</th><th>Shopify mapping</th><th>Spend</th><th>Clicks</th><th>Conversions</th><th>ROAS</th></tr></thead>
        <tbody>{items.map((ad) => <tr key={ad.tiktokAdId}>
          <td><CreativeCell provider="tiktok" title={ad.name} subtitle={ad.adText ?? ad.displayName ?? ad.tiktokAdId} imageUrl={ad.thumbnailUrl} /></td>
          <td><StatusBadge status={ad.operationStatus ?? ad.secondaryStatus ?? "UNKNOWN"} /></td>
          <td><div className="table-primary"><strong>{campaignNames.get(ad.campaign.tiktokCampaignId) ?? ad.campaign.name}</strong><span>{ad.adGroup.name}</span></div></td>
          <td><MappingCell scope={ad.targetScope} confidence={ad.targetScopeConfidence} /></td>
          <MetricCells metric={metrics.get(ad.tiktokAdId)} complete={complete} />
        </tr>)}</tbody>
      </table>
    </div>
  );
}

function MappingCell({ scope, confidence }: { scope: string; confidence: string | null }) {
  const numeric = Number(confidence ?? 0);
  return <div className="table-primary"><strong>{titleCase(scope)}</strong><span>{Number.isFinite(numeric) && numeric > 0 ? `${Math.round(numeric * 100)}% confidence` : "Mapping unresolved"}</span></div>;
}

function CreativeCell({ provider, title, subtitle, imageUrl }: { provider: Provider; title: string; subtitle: string; imageUrl: string | null }) {
  return (
    <div className="creative-cell">
      <div className={`ad-creative-thumb ${provider}`} style={imageUrl ? { backgroundImage: `url(${imageUrl})` } : undefined} aria-hidden="true">
        {!imageUrl ? provider === "meta" ? "M" : "T" : null}
      </div>
      <div className="table-primary"><strong>{title}</strong><span>{subtitle}</span></div>
    </div>
  );
}

function MonitorSkeleton() {
  return (
    <div className="monitor-skeleton" aria-label="Loading provider monitor">
      <div className="monitor-skeleton-hero" />
      <div className="monitor-skeleton-grid"><i /><i /><i /><i /></div>
      <div className="monitor-skeleton-table"><i /><i /><i /><i /><i /></div>
    </div>
  );
}
