"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { getUnifiedAdvertisingOverview, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import type { UnifiedEvidenceRow } from "@/modules/analytics/unified-analytics.types";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodFromSearchParams,
  analyticsPeriodLabel,
  applyAnalyticsPeriodToParams,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { AdsScreen } from "./AdsScreen";
import { AdvertisingNav } from "./AdvertisingNav";
import { advertisingProviderFromQuery } from "./AdvertisingProviderScope";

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
  const useMetaCompatibility = provider === "META" && !accountId && !currency;
  const overview = useApiResource(
    storeId && !useMetaCompatibility ? `unified-advertising:${storeId}:${unifiedRangeKey(request)}` : null,
    ({ fresh }) => getUnifiedAdvertisingOverview(storeId!, request, { fresh }),
  );

  if (useMetaCompatibility) return <AdsScreen />;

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
  const currencies = [...new Set(selectedEvidence.map((item) => item.currency).filter((value): value is string => Boolean(value)))];
  const commerceNetRevenue = numeric(data?.commerce.current.netOrderValue);
  const economics = data?.blendedEconomics.current;
  const errorTitle = `${providerLabel(provider)} advertising could not be loaded.`;
  const blockedInputs = data?.dataQuality.items.filter((item) => item.status === "BLOCKED") ?? [];
  const limitedInputs = data?.dataQuality.items.filter((item) => item.status === "WARNING") ?? [];
  const availabilityStatus = blockedInputs.length ? "BLOCKED" : limitedInputs.length ? "LIMITED" : "AVAILABLE";

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Advertising"
        title="Paid-media overview"
        description="Compare Meta, TikTok and Google provider evidence without mixing provider attribution with Shopify commerce truth."
        actions={<><AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={overview.loading} onChange={changePeriod} /><Link className="secondary-button" href="/app/settings/data-quality">Data availability</Link><button className="secondary-button" type="button" disabled={overview.loading} onClick={() => void overview.reload()}>{overview.loading ? "Refreshing…" : "Refresh"}</button></>}
      />
      <AdvertisingNav />

      <section className="v3-home-summary" aria-label="Advertising filters">
        <div><span>Scope</span><strong>{analyticsPeriodLabel(period)}</strong><small>Canonical provider, account, currency and date filters are enforced by the backend.</small></div>
        <div className="flex flex-wrap gap-2">
          <label className="v1-search"><span>Account</span><select aria-label="Advertising account" value={accountId ?? ""} onChange={(event) => setScope("accountId", event.target.value)}><option value="">All selected accounts</option>{(data?.accounts ?? []).map((account) => <option key={account.id} value={account.id}>{account.name} · {providerLabel(account.provider)}</option>)}</select></label>
          <label className="v1-search"><span>Currency</span><select aria-label="Advertising currency" value={currency ?? ""} onChange={(event) => setScope("currency", event.target.value)}><option value="">All currencies</option>{currencyOptions(currencies, currency).map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
        </div>
      </section>

      {overview.loading && !data ? <StatePanel eyebrow="PAID MEDIA" title="Loading unified advertising evidence…" /> : null}
      {overview.error ? <StatePanel tone="error" eyebrow="PAID MEDIA" title={errorTitle} description={overview.error} action={<button className="secondary-button" type="button" onClick={() => void overview.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v1-hierarchy-summary">
            <div><span>Compatible paid spend</span><strong>{economics?.compatiblePaidSpend == null ? "Unavailable" : formatMoney(economics.compatiblePaidSpend, data.blendedEconomics.currency)}</strong><small>{economics?.evidenceAvailable ? formatChange(data.blendedEconomics.change.compatiblePaidSpend) + " vs prior" : "Required same-currency evidence is incomplete"}</small></div>
            <div><span>Shopify net revenue</span><strong>{commerceNetRevenue == null ? "Unavailable" : formatMoney(commerceNetRevenue, data.blendedEconomics.currency)}</strong><small><SourceBadge source="SHOPIFY" /> commerce truth</small></div>
            <div><span>Blended MER</span><strong>{economics?.mer == null ? "Unavailable" : formatRatio(economics.mer)}</strong><small>Shopify net order value ÷ complete compatible paid spend</small></div>
            <div><span>Contribution after advertising</span><strong>{economics?.contributionAfterAdvertising == null ? "Unavailable" : formatMoney(economics.contributionAfterAdvertising, data.blendedEconomics.currency)}</strong><small>{economics?.evidenceAvailable ? formatChange(data.blendedEconomics.change.contributionAfterAdvertising) + " vs prior" : "Unavailable when required paid evidence is missing"}</small></div>
          </section>

          {blockedInputs.length || limitedInputs.length ? (
            <StatePanel
              tone={blockedInputs.length ? "error" : "warning"}
              eyebrow="DATA AVAILABILITY"
              title={blockedInputs.length ? "Some paid-media metrics are unavailable." : "Some paid-media metrics are limited."}
              description={[...blockedInputs, ...limitedInputs].slice(0, 3).map((item) => item.message).join(" · ")}
              action={<Link className="secondary-button" href="/app/settings/data-quality">Inspect data availability</Link>}
            />
          ) : null}

          <section className="v1-data-surface">
            <div className="v1-data-toolbar"><div><span>Provider-reported attribution</span><h2>Paid-media evidence by provider and currency</h2></div><StatusBadge status={availabilityStatus} tone={blockedInputs.length ? "danger" : limitedInputs.length ? "warn" : "good"} /></div>
            {selectedEvidence.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Provider</th><th>Currency</th><th>Spend</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>CPC</th><th>CPM</th><th>Conversions</th><th>Attributed value</th><th>Provider ROAS</th><th>Reach</th></tr></thead><tbody>{selectedEvidence.map((row, index) => <EvidenceRow key={`${row.provider}:${row.currency ?? "unknown"}:${index}`} row={row} />)}</tbody></table></div> : <StatePanel title="No provider evidence exists for this scope and range." description="A connected provider can still have no delivery in the selected period. Missing evidence is not displayed as zero." />}
          </section>

          <section className="v3-health-grid" aria-label="Selected paid-media account health">
            {data.accounts.map((account) => <div className="v3-health-item" key={account.id}><span>{providerLabel(account.provider)}</span><strong>{account.name}</strong><small>{account.currency ?? "Currency unknown"} · {account.providerEntityId}</small></div>)}
            {!data.accounts.length ? <div className="v3-health-item"><span>Accounts</span><strong>None selected</strong><small>Choose provider accounts in Connections.</small></div> : null}
          </section>

          <section className="v1-source-footer">
            <div><span>Truth boundary</span><strong>Provider conversion value is attribution evidence, not Shopify revenue.</strong><small>{data.capabilities.providerAttribution.reason}</small></div>
            <div><span>Reach</span><strong>Unavailable</strong><small>{data.capabilities.reach.reason}</small></div>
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

function nullableNumber(value: number | null) {
  return value == null ? "Unavailable" : formatNumber(value);
}

function numeric(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function providerLabel(provider: string) {
  if (provider === "ALL") return "Unified";
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  if (provider === "META") return "Meta";
  return titleCase(provider);
}

function currencyOptions(values: string[], selected: string | undefined) {
  return selected && !values.includes(selected) ? [selected, ...values] : values;
}
