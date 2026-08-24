"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import type {
  MetaAd,
  MetaInsight,
  MetaStatus,
  Paged,
  TikTokAd,
  TikTokInsight,
  TikTokStatus,
} from "@/modules/advertising/advertising.types";
import { MetricCard } from "@/shared/components/ui/MetricCard";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { useStorePagedResource } from "@/shared/hooks/useStorePagedResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";

function dateWindow(days = 14) {
  const to = new Date();
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - (days - 1));
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

function amount(value: string | number | null | undefined) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function metaPurchase(actions: MetaInsight["actions"], preferred: string, fallback: string) {
  const purchase = actions.filter((action) => action.actionType.toLowerCase().includes("purchase"));
  const selected = purchase.filter((action) => action.kind === preferred);
  const rows = selected.length ? selected : purchase.filter((action) => action.kind === fallback);
  return rows.reduce((max, action) => Math.max(max, amount(action.value)), 0);
}

type ProviderSummary = {
  impressions: number;
  clicks: number;
  conversions: number;
  currencyCompatible: boolean;
  currency: string | null;
  spend: number | null;
  value: number | null;
  roas: number | null;
  byCurrency: Array<{ currency: string; spend: number }>;
};

function summarizeRows(items: Array<MetaInsight | TikTokInsight>): ProviderSummary {
  let impressions = 0;
  let clicks = 0;
  let conversions = 0;
  const money = new Map<string, { spend: number; value: number }>();
  let hasUnknownCurrencySpend = false;

  for (const item of items) {
    impressions += amount(item.impressions);
    clicks += amount(item.clicks);
    const spend = amount(item.spend);
    const conversionValue = "actions" in item
      ? metaPurchase(item.actions, "CONVERSION_VALUE", "ACTION_VALUE")
      : amount(item.conversionValue);
    conversions += "actions" in item
      ? metaPurchase(item.actions, "CONVERSION", "ACTION")
      : amount(item.conversions);

    if (spend <= 0 && conversionValue <= 0) continue;
    if (!item.accountCurrency) {
      hasUnknownCurrencySpend = true;
      continue;
    }
    const current = money.get(item.accountCurrency) ?? { spend: 0, value: 0 };
    current.spend += spend;
    current.value += conversionValue;
    money.set(item.accountCurrency, current);
  }

  const groups = [...money.entries()].map(([currency, totals]) => ({ currency, ...totals }));
  const currencyCompatible = !hasUnknownCurrencySpend && groups.length <= 1;
  const one = currencyCompatible ? groups[0] : undefined;
  return {
    impressions,
    clicks,
    conversions,
    currencyCompatible,
    currency: one?.currency ?? null,
    spend: one?.spend ?? (currencyCompatible ? 0 : null),
    value: one?.value ?? (currencyCompatible ? 0 : null),
    roas: one && one.spend > 0 && one.value > 0 ? one.value / one.spend : null,
    byCurrency: groups.map(({ currency, spend }) => ({ currency, spend })),
  };
}

export function AdsScreen() {
  const { store } = useSession();
  const window = useMemo(() => dateWindow(14), []);
  const metaStatus = useStoreResource<MetaStatus>(store ? "/integrations/meta/status" : null);
  const tiktokStatus = useStoreResource<TikTokStatus>(store ? "/integrations/tiktok/status" : null);
  const metaReady = metaStatus.data?.connected && metaStatus.data.configured;
  const tiktokReady = tiktokStatus.data?.status === "ACTIVE" && Boolean(tiktokStatus.data.selectedAdvertiserIds.length);

  const metaAds = useStoreResource<Paged<MetaAd>>(metaReady ? "/integrations/meta/ads?page=1&limit=100" : null);
  const metaInsights = useStorePagedResource<MetaInsight>(metaReady ? `/integrations/meta/insights?from=${window.from}&to=${window.to}` : null);
  const tiktokAds = useStoreResource<Paged<TikTokAd>>(tiktokReady ? "/integrations/tiktok/ads?page=1&limit=100" : null);
  const tiktokInsights = useStorePagedResource<TikTokInsight>(tiktokReady ? `/integrations/tiktok/insights?from=${window.from}&to=${window.to}` : null);

  const metaSummary = summarizeRows(metaInsights.data?.items ?? []);
  const tiktokSummary = summarizeRows(tiktokInsights.data?.items ?? []);
  const totalImpressions = metaSummary.impressions + tiktokSummary.impressions;
  const totalClicks = metaSummary.clicks + tiktokSummary.clicks;
  const totalConversions = metaSummary.conversions + tiktokSummary.conversions;
  const connectedProviders = Number(Boolean(metaReady)) + Number(Boolean(tiktokReady));
  const reportingComplete = (!metaReady || metaInsights.data?.complete === true) && (!tiktokReady || tiktokInsights.data?.complete === true);
  const loadedRows = (metaInsights.data?.items.length ?? 0) + (tiktokInsights.data?.items.length ?? 0);
  const totalRows = (metaInsights.data?.total ?? 0) + (tiktokInsights.data?.total ?? 0);

  if (!store) return null;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Paid demand · Meta + TikTok"
        title="Ads"
        description="Real provider hierarchy and attributed performance stay provider-specific. Stride joins them to Shopify only where product-mapping evidence supports the connection."
        actions={<Link className="secondary-button" href="/app/integrations">Manage providers</Link>}
      />

      {!metaReady && !tiktokReady ? (
        <StatePanel
          eyebrow="PAID DATA REQUIRED"
          title="Connect and configure an ad provider first."
          description="Authorize Meta Ads or TikTok Ads, select the advertiser assets for this store, then sync hierarchy and Insights."
          action={<Link className="primary-button" href="/app/integrations">Open integrations</Link>}
        />
      ) : (
        <>
          <section className="metric-card-grid">
            <MetricCard label="Active data sources" value={`${connectedProviders}`} detail="Meta Ads + TikTok Ads configured for this store" tone="good" />
            <MetricCard label="Impressions · 14d" value={reportingComplete ? formatNumber(totalImpressions) : "Partial"} detail={reportingComplete ? `${formatNumber(totalClicks)} attributed provider clicks` : `${formatNumber(loadedRows)} of ${formatNumber(totalRows)} daily rows loaded`} />
            <MetricCard label="Conversions · 14d" value={reportingComplete ? formatNumber(totalConversions) : "Partial"} detail={reportingComplete ? "Provider-attributed conversion signal; Shopify orders remain separate" : "Full-window aggregate is suppressed until every reporting page is loaded"} tone="gold" />
            <MetricCard label="Current ad records" value={formatNumber((metaAds.data?.total ?? 0) + (tiktokAds.data?.total ?? 0))} detail="Current selected-account ad hierarchy" />
          </section>

          {metaReady ? (
            <ProviderSection
              provider="Meta Ads"
              status={metaStatus.data?.status ?? "UNKNOWN"}
              summary={metaSummary}
              complete={metaInsights.data?.complete === true}
              loadedRows={metaInsights.data?.items.length ?? 0}
              totalRows={metaInsights.data?.total ?? 0}
              ads={metaAds.data?.items ?? []}
              insights={metaInsights.data?.items ?? []}
              loading={metaAds.loading || metaInsights.loading}
              error={metaAds.error ?? metaInsights.error}
            />
          ) : <ProviderMissing name="Meta Ads" />}

          {tiktokReady ? (
            <ProviderSection
              provider="TikTok Ads"
              status={tiktokStatus.data?.status ?? "UNKNOWN"}
              summary={tiktokSummary}
              complete={tiktokInsights.data?.complete === true}
              loadedRows={tiktokInsights.data?.items.length ?? 0}
              totalRows={tiktokInsights.data?.total ?? 0}
              ads={tiktokAds.data?.items ?? []}
              insights={tiktokInsights.data?.items ?? []}
              loading={tiktokAds.loading || tiktokInsights.loading}
              error={tiktokAds.error ?? tiktokInsights.error}
            />
          ) : <ProviderMissing name="TikTok Ads" />}
        </>
      )}
    </div>
  );
}

function ProviderMissing({ name }: { name: string }) {
  return <section className="surface-card"><div className="surface-card-head"><div><span>Provider</span><h2>{name}</h2></div><StatusBadge status="NOT CONNECTED" /></div><StatePanel title={`${name} is not configured for this store.`} description="Connect it from Integrations if you want Stride to include this channel in the decision layer." /></section>;
}

function ProviderSection({ provider, status, summary, complete, loadedRows, totalRows, ads, insights, loading, error }: {
  provider: "Meta Ads" | "TikTok Ads";
  status: string;
  summary: ProviderSummary;
  complete: boolean;
  loadedRows: number;
  totalRows: number;
  ads: MetaAd[] | TikTokAd[];
  insights: MetaInsight[] | TikTokInsight[];
  loading: boolean;
  error: string | null;
}) {
  const metrics = new Map<string, { spend: number; impressions: number; clicks: number; conversions: number; value: number; currency: string | null; currencyConflict: boolean }>();
  for (const row of insights) {
    const id = row.ad ? ("metaAdId" in row.ad ? row.ad.metaAdId : row.ad.tiktokAdId) : null;
    if (!id) continue;
    const current = metrics.get(id) ?? { spend: 0, impressions: 0, clicks: 0, conversions: 0, value: 0, currency: row.accountCurrency, currencyConflict: false };
    if (row.accountCurrency && current.currency && row.accountCurrency !== current.currency) current.currencyConflict = true;
    if (!current.currency && row.accountCurrency) current.currency = row.accountCurrency;
    current.spend += amount(row.spend);
    current.impressions += amount(row.impressions);
    current.clicks += amount(row.clicks);
    if ("actions" in row) {
      current.conversions += metaPurchase(row.actions, "CONVERSION", "ACTION");
      current.value += metaPurchase(row.actions, "CONVERSION_VALUE", "ACTION_VALUE");
    } else {
      current.conversions += amount(row.conversions);
      current.value += amount(row.conversionValue);
    }
    metrics.set(id, current);
  }

  const spendLabel = !complete
    ? "Partial"
    : summary.currencyCompatible && summary.currency && summary.spend !== null
      ? formatMoney(summary.spend, summary.currency)
      : summary.byCurrency.length > 1
        ? `${summary.byCurrency.length} currencies`
        : "—";
  const spendDetail = !complete
    ? `${formatNumber(loadedRows)} of ${formatNumber(totalRows)} daily rows loaded; aggregate withheld`
    : summary.currencyCompatible
      ? "Provider-attributed spend"
      : summary.byCurrency.map((item) => formatMoney(item.spend, item.currency)).join(" · ") || "Currency missing from paid rows";

  return (
    <section className="surface-card">
      <div className="surface-card-head">
        <div><span>Provider performance · last 14 days{complete ? "" : " · partial"}</span><h2>{provider}</h2></div>
        <div className="flex items-center gap-3"><strong>{spendLabel}</strong><StatusBadge status={status} /></div>
      </div>
      <div className="overview-health-row">
        <div><span>Spend</span><strong>{spendLabel}</strong><small>{spendDetail}</small></div>
        <div><span>ROAS</span><strong>{complete && summary.roas != null ? `${summary.roas.toFixed(2)}×` : "—"}</strong><small>{!complete ? "Withheld until the full reporting window is loaded" : summary.currencyCompatible ? "Provider conversion value in one currency" : "Not blended across currencies"}</small></div>
        <div><span>Ads</span><strong>{formatNumber(ads.length)}</strong><small>Showing up to 100 current ads</small></div>
        <div><span>Insight rows</span><strong>{formatNumber(loadedRows)}</strong><small>{complete ? "Full 14-day reporting window" : `${formatNumber(totalRows)} rows exist in the provider window`}</small></div>
      </div>
      {loading ? <div className="surface-loading">Loading {provider} hierarchy and reporting…</div> : null}
      {error ? <div className="surface-error">{error}</div> : null}
      {!loading && !error && ads.length ? (
        <div className="table-wrap">
          <table className="premium-table">
            <thead><tr><th>Ad</th><th>Status</th><th>Campaign</th><th>Mapped scope</th><th>Spend</th><th>Conversions</th><th>ROAS</th></tr></thead>
            <tbody>{ads.map((ad) => {
              const isMeta = "metaAdId" in ad;
              const id = isMeta ? ad.metaAdId : ad.tiktokAdId;
              const row = metrics.get(id);
              const rowRoas = row && !row.currencyConflict && row.spend > 0 && row.value > 0 ? row.value / row.spend : null;
              const adStatus = isMeta ? ad.effectiveStatus : ad.operationStatus;
              const confidence = amount(ad.targetScopeConfidence);
              return (
                <tr key={`${provider}-${id}`}>
                  <td><div className="table-primary"><strong>{ad.name}</strong><span>{id}</span></div></td>
                  <td><StatusBadge status={adStatus ?? "UNKNOWN"} /></td>
                  <td>{ad.campaign.name}</td>
                  <td><div className="table-primary"><strong>{ad.targetScope}</strong><span>{confidence ? `${Math.round(confidence * 100)}% mapping confidence` : "mapping unresolved"}</span></div></td>
                  <td className="numeric-cell">{row?.currency && !row.currencyConflict ? formatMoney(row.spend, row.currency) : "—"}</td>
                  <td className="numeric-cell">{formatNumber(row?.conversions ?? 0)}</td>
                  <td className="numeric-cell">{rowRoas == null ? "—" : `${rowRoas.toFixed(2)}×`}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ) : !loading && !error ? <StatePanel title={`No ${provider} ads are available yet.`} description="Run hierarchy and Insights sync from Integrations, then return here." /> : null}
    </section>
  );
}
