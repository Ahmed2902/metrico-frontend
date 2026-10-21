"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { getUnifiedAdvertisingOverview, getUnifiedDecisions, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import { compactEvidenceGuidance, evidenceGuidance, summarizeMarketingEvidence } from "@/modules/analytics/evidence-guidance";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import type { UnifiedEvidenceRow } from "@/modules/analytics/unified-analytics.types";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodFromSearchParams,
  applyAnalyticsPeriodToParams,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { RankedBars } from "@/shared/components/analytics/RankedBars";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "./AdvertisingProviderScope";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { PaidMediaTrend } from "./PaidMediaTrend";

export function ProviderNeutralAdsScreen() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  const accountId = searchParams.get("accountId") ?? undefined;
  const currency = searchParams.get("currency")?.toUpperCase() || undefined;
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodFromSearchParams(searchParams, timeZone));
  const request = { ...period.range, provider, accountId, currency };
  const overview = useApiResource(
    storeId ? `unified-advertising:${storeId}:${unifiedRangeKey(request)}` : null,
    ({ fresh }) => getUnifiedAdvertisingOverview(storeId!, request, { fresh }),
  );
  const catalog = useApiResource(
    storeId && Boolean(accountId || currency)
      ? `marketing-scope:${storeId}:${provider}:${period.range.from ?? "auto"}:${period.range.to ?? "auto"}:${period.range.days ?? 30}`
      : null,
    () => getUnifiedAdvertisingOverview(storeId!, { ...period.range, provider }),
  );

  const findings = useApiResource(
    storeId ? `unified-decisions:${storeId}:${unifiedRangeKey(request)}` : null,
    ({ fresh }) => getUnifiedDecisions(storeId!, request, { fresh }),
  );
  const scopedHref = (path: string) => {
    const params = applyAnalyticsPeriodToParams(new URLSearchParams(), period);
    params.set("provider", provider);
    if (accountId) params.set("accountId", accountId);
    if (currency) params.set("currency", currency);
    return `${path}?${params.toString()}`;
  };

  if (!store) return null;

  function replaceParams(params: URLSearchParams) {
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function changePeriod(next: AnalyticsPeriodSelection) {
    setPeriod(next);
    replaceParams(applyAnalyticsPeriodToParams(new URLSearchParams(searchParams.toString()), next));
  }

  function setScope(name: "accountId" | "currency", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(name, value);
    else params.delete(name);
    replaceParams(params);
  }

  const data = overview.data;
  const selectedEvidence = data?.providerEvidence ?? [];
  const currencies = [...new Set((catalog.data?.providerEvidence ?? selectedEvidence).map((item) => item.currency).filter((value): value is string => Boolean(value)))];
  const commerceNetRevenue = numeric(data?.commerce.current.netOrderValue);
  const economics = data?.blendedEconomics.current;
  const errorTitle = `${providerLabel(provider)} advertising could not be loaded.`;
  const limitations = data?.dataQuality.items.filter((item) => item.status !== "HEALTHY") ?? [];
  const limitationGroups = compactEvidenceGuidance(limitations);
  const overviewReasons = summarizeMarketingEvidence(limitations);
  const spendRanking = selectedEvidence
    .filter((row) => row.current.spend != null && row.currency)
    .map((row) => ({
      label: providerLabel(row.provider),
      value: row.current.spend ?? 0,
      displayValue: formatMoney(row.current.spend ?? 0, row.currency!),
      meta: `${row.current.clicks == null ? "Clicks unavailable" : `${formatNumber(row.current.clicks)} clicks`} · ${row.current.ctr == null ? "CTR unavailable" : `${formatPercent(row.current.ctr)} CTR`}`,
      tone: "paid" as const,
    }))
    .sort((a, b) => b.value - a.value);
  const roasRanking = selectedEvidence
    .filter((row) => row.current.providerRoas != null)
    .map((row) => ({
      label: providerLabel(row.provider),
      value: row.current.providerRoas ?? 0,
      displayValue: formatRatio(row.current.providerRoas),
      meta: `${row.current.providerConversions == null ? "Conversions unavailable" : `${formatNumber(row.current.providerConversions)} conversions`} · provider-attributed`,
      tone: "commerce" as const,
    }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="feature-page marketing-overview-page">
      <PageHeader
        eyebrow="Marketing"
        title={provider === "ALL" ? "Marketing overview" : `${providerLabel(provider)} performance`}
        description={provider === "ALL"
          ? "Paid-media performance across enabled channels, with Shopify commerce truth kept separate from provider attribution."
          : `${providerLabel(provider)} delivery and attributed outcomes, while Shopify remains the separate commerce source of truth.`}
        actions={
          <>
            <AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={overview.loading} onChange={changePeriod} />
            <button className="secondary-button" type="button" disabled={overview.loading} onClick={() => { void overview.reload(); void findings.reload(); }}>
              {overview.loading ? "Refreshing…" : "Refresh"}
            </button>
          </>
        }
      />

      <AdvertisingProviderScope provider={provider} />

      <section className="advertising-provider-scope" aria-label="Advertising scope">
        <label>
          <span>Account</span>
          <select aria-label="Advertising account" value={accountId ?? ""} onChange={(event) => setScope("accountId", event.target.value)}>
            <option value="">All selected accounts</option>
            {(catalog.data?.accounts ?? data?.accounts ?? []).map((account) => <option key={account.id} value={account.id}>{account.name} · {providerLabel(account.provider)}</option>)}
          </select>
        </label>
        <label>
          <span>Currency</span>
          <select aria-label="Advertising currency" value={currency ?? ""} onChange={(event) => setScope("currency", event.target.value)}>
            <option value="">All currencies</option>
            {currencyOptions(currencies, currency).map((code) => <option key={code} value={code}>{code}</option>)}
          </select>
        </label>
        <Link className="text-action" href={scopedHref("/app/settings/data-quality")}>Data availability →</Link>
      </section>

      {overview.loading && !data ? <StatePanel eyebrow="PAID MEDIA" title="Loading paid-media values…" /> : null}
      {overview.error ? (
        <StatePanel tone="error" eyebrow="PAID MEDIA" title={errorTitle} description={overview.error} action={<button className="secondary-button" type="button" onClick={() => { void overview.reload(); void findings.reload(); }}>Retry</button>} />
      ) : null}

      {data ? (
        <>
          <section className="v1-hierarchy-summary" aria-label="Marketing performance summary">
            <div><span>Paid spend</span><strong>{economics?.compatiblePaidSpend == null ? "Unavailable" : formatMoney(economics.compatiblePaidSpend, data.blendedEconomics.currency)}</strong><small>{economics?.evidenceAvailable ? `${formatChange(data.blendedEconomics.change.compatiblePaidSpend)} vs prior` : "Same-currency evidence incomplete"}</small></div>
            <div><span>Shopify net revenue</span><strong>{commerceNetRevenue == null ? "Unavailable" : formatMoney(commerceNetRevenue, data.blendedEconomics.currency)}</strong><small>Shopify commerce truth</small></div>
            <div><span>Blended MER</span><strong>{economics?.mer == null ? "Unavailable" : formatRatio(economics.mer)}</strong><small>Shopify revenue ÷ compatible paid spend</small></div>
            <div><span>Contribution after ads</span><strong>{economics?.contributionAfterAdvertising == null ? "Unavailable" : formatMoney(economics.contributionAfterAdvertising, data.blendedEconomics.currency)}</strong><small>{economics?.evidenceAvailable ? `${formatChange(data.blendedEconomics.change.contributionAfterAdvertising)} vs prior` : "Unavailable when paid data is incomplete"}</small></div>
          </section>

          {limitations.length ? (
            <section className="marketing-evidence-notice" aria-label="Paid-media data availability">
              <div className="marketing-evidence-copy">
                <span>Data availability</span>
                <strong>Why some advertising metrics say Unavailable</strong>
                <ul className="marketing-evidence-summary">{overviewReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
              </div>
              <details className="marketing-evidence-reasons">
                <summary>See {limitationGroups.length} affected check{limitationGroups.length === 1 ? "" : "s"}</summary>
                <ul>{limitationGroups.map(({ item, count }) => {
                  const guidance = evidenceGuidance(item);
                  return <li key={`${item.code}:${item.provider ?? "all"}:${item.status}`}>
                    <strong>{item.provider === "META" ? "Meta · " : item.provider === "TIKTOK" ? "TikTok · " : ""}{guidance.title}{count > 1 ? ` · ${count} accounts` : ""}</strong>
                    <span>{guidance.explanation}</span>
                  </li>;
                })}</ul>
              </details>
              <Link className="secondary-button" href={scopedHref("/app/settings/data-quality")}>Inspect data availability →</Link>
            </section>
          ) : null}

          <section className="v1-data-surface" aria-label="Marketing findings">
            <div className="v1-data-toolbar"><div><span>Needs attention</span><h2>Marketing findings</h2></div><Link className="text-action" href={scopedHref("/app/intelligence")}>Open findings →</Link></div>
            {findings.error ? <StatePanel tone="warning" title="Findings are temporarily unavailable." description="Paid performance remains visible. Retry the finding checks to see calculated recommendations." action={<button className="secondary-button" type="button" onClick={() => void findings.reload()}>Retry findings</button>} />
              : findings.loading && !findings.data ? <StatePanel title="Loading findings…" />
              : <div className="v3-attention-list">{findings.data?.recommendations.filter((item) => item.lifecycleState === "OPEN" || item.lifecycleState === "REVIEWED").slice(0, 5).map((item) => <Link className="v3-attention-row" href={scopedHref("/app/intelligence")} key={item.occurrenceKey}><span>Finding</span><div><strong>{item.title}</strong><small>{item.decisionMessage}</small></div><StatusBadge status={item.decisionAction} tone={item.severity === "HIGH" || item.severity === "CRITICAL" ? "danger" : "neutral"} /></Link>)}{findings.data && !findings.data.recommendations.some((item) => item.lifecycleState === "OPEN" || item.lifecycleState === "REVIEWED") ? <p className="data-footnote">No active findings in this scope and period.</p> : null}</div>}
          </section>

          <PaidMediaTrend storeId={storeId!} provider={provider} accountId={accountId} currency={currency} currencies={currencies} range={period.range} />

          <div className="v3-dashboard-grid v3-equal marketing-insight-grid">
            <ChartCard eyebrow="Spend allocation" title="Paid spend by provider" description="Provider-reported spend within the selected scope." action={<Link className="text-action" href={scopedHref("/app/ads/campaigns")}>Campaigns →</Link>}>
              <RankedBars items={spendRanking} empty="No provider spend is available in this scope." />
            </ChartCard>
            <ChartCard eyebrow="Provider outcomes" title="Reported ROAS by provider" description="Provider-reported return; kept separate from Shopify commerce truth." action={<Link className="text-action" href={scopedHref("/app/ads/ads")}>Ads →</Link>}>
              <RankedBars items={roasRanking} empty="Provider ROAS is unavailable in this scope." />
            </ChartCard>
          </div>

          <section className="v1-data-surface commerce-primary-table provider-performance-surface">
            <div className="v1-data-toolbar"><div><span>Provider-reported attribution</span><h2>Performance by provider and currency</h2></div><span className="filter-result-count">{data.window.current.from} → {data.window.current.to}</span></div>
            {selectedEvidence.length ? (
              <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Provider</th><th>Currency</th><th>Spend</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>CPC</th><th>CPM</th><th>Conversions</th><th>Attributed value</th><th>Provider ROAS</th><th>Reach</th></tr></thead><tbody>{selectedEvidence.map((row, index) => <EvidenceRow key={`${row.provider}:${row.currency ?? "unknown"}:${index}`} row={row} />)}</tbody></table></div>
            ) : <StatePanel title="No provider data exists for this scope and range." description="A connected provider can still have no delivery in the selected period. Missing values are not displayed as zero." />}
          </section>
        </>
      ) : null}
    </div>
  );
}

function EvidenceRow({ row }: { row: UnifiedEvidenceRow & { provider: string; currency: string | null } }) {
  const metrics = row.current;
  const currency = row.currency ?? "—";
  return <tr>
    <td><strong>{providerLabel(row.provider)}</strong></td>
    <td>{currency}</td>
    <td>{metrics.spend == null || row.currency == null ? "Unavailable" : <Metric value={formatMoney(metrics.spend, row.currency)} change={row.change.spend} />}</td>
    <td>{nullableNumber(metrics.impressions)}</td>
    <td>{nullableNumber(metrics.clicks)}</td>
    <td>{metrics.ctr == null ? "Unavailable" : <Metric value={formatPercent(metrics.ctr)} change={row.change.ctr} />}</td>
    <td>{metrics.cpc == null || row.currency == null ? "Unavailable" : formatMoney(metrics.cpc, row.currency)}</td>
    <td>{metrics.cpm == null || row.currency == null ? "Unavailable" : formatMoney(metrics.cpm, row.currency)}</td>
    <td>{nullableNumber(metrics.providerConversions)}</td>
    <td>{metrics.providerConversionValue == null || row.currency == null ? "Unavailable" : formatMoney(metrics.providerConversionValue, row.currency)}</td>
    <td>{formatRatio(metrics.providerRoas)}</td>
    <td>Unavailable</td>
  </tr>;
}

function Metric({ value, change }: { value: string; change: number | null }) {
  return <div className="v1-table-primary"><strong>{value}</strong><span>{formatChange(change)} vs prior</span></div>;
}

function nullableNumber(value: number | null) { return value == null ? "Unavailable" : formatNumber(value); }
function numeric(value: unknown) { return typeof value === "number" && Number.isFinite(value) ? value : null; }
function providerLabel(provider: string) { if (provider === "ALL") return "All providers"; if (provider === "GOOGLE_ADS") return "Google Ads"; if (provider === "TIKTOK") return "TikTok"; if (provider === "META") return "Meta"; return titleCase(provider); }
function currencyOptions(values: string[], selected: string | undefined) { return selected && !values.includes(selected) ? [selected, ...values] : values; }