"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getUnifiedAdvertisingOverview, getUnifiedPaidEntities, unifiedListKey, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import type { UnifiedPaidEntityItem } from "@/modules/analytics/unified-analytics.types";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodFromSearchParams,
  applyAnalyticsPeriodToParams,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { AdvertisingNav } from "./AdvertisingNav";
import { CreativeRetentionSummary } from "./CreativeRetentionSummary";
import { MetaEntityQuickViewDrawer, type MetaQuickViewTarget } from "./MetaEntityQuickViewDrawer";
import { advertisingDetailHref } from "../advertising-range";
import { advertisingProviderFromQuery } from "./AdvertisingProviderScope";

export type ProviderNeutralHierarchyLevel = "campaigns" | "groups" | "ads" | "assets";

const copy: Record<ProviderNeutralHierarchyLevel, { title: string; description: string; endpoint: "campaigns" | "groups" | "ads" | "creatives" }> = {
  campaigns: { title: "Campaigns", description: "Compare campaign delivery and attributed outcomes across connected advertising providers.", endpoint: "campaigns" },
  groups: { title: "Groups", description: "Compare ad sets, ad groups and asset groups while preserving each provider's native hierarchy.", endpoint: "groups" },
  ads: { title: "Ads", description: "Inspect individual ads, delivery, outcomes and deterministic performance signals.", endpoint: "ads" },
  assets: { title: "Creatives / assets", description: "Review creative identity and the performance evidence each provider truthfully exposes.", endpoint: "creatives" },
};

const DEFAULT_LIMIT = 50;

export function ProviderNeutralHierarchyScreen({ level }: { level: ProviderNeutralHierarchyLevel }) {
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
  const [page, setPage] = useState(1);
  const [quickView, setQuickView] = useState<{ target: MetaQuickViewTarget; accountId: string; canonicalAccountId: string } | null>(null);
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  const scope = copy[level];
  const hasUrlPeriod = Boolean(searchParams.get("from") || searchParams.get("to") || searchParams.get("days"));
  const effectivePeriod = hasUrlPeriod ? analyticsPeriodFromSearchParams(searchParams, timeZone) : period;
  const request = { ...effectivePeriod.range, provider, accountId, currency, page, limit };
  const catalogRequest = { ...effectivePeriod.range, provider };
  const resource = useApiResource(
    storeId ? `unified-${scope.endpoint}:${storeId}:${unifiedListKey(request)}` : null,
    ({ fresh }) => getUnifiedPaidEntities(storeId!, scope.endpoint, request, { fresh }),
  );
  const scopeCatalog = useApiResource(
    storeId ? `unified-advertising:${storeId}:${unifiedRangeKey(catalogRequest)}` : null,
    () => getUnifiedAdvertisingOverview(storeId!, catalogRequest),
  );

  useEffect(() => { setPage(1); setQuickView(null); }, [provider, accountId, currency, effectivePeriod.range.from, effectivePeriod.range.to, effectivePeriod.range.days]);

  if (!store) return null;

  function replaceParams(params: URLSearchParams) {
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function changePeriod(next: AnalyticsPeriodSelection) {
    setPeriod(next);
    setPage(1);
    replaceParams(applyAnalyticsPeriodToParams(new URLSearchParams(searchParams.toString()), next));
  }

  function setScope(name: "accountId" | "currency", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(name, value);
    else params.delete(name);
    replaceParams(params);
  }

  const data = resource.data;
  const accountOptions = scopeCatalog.data?.accounts ?? [];
  const currencyOptions = uniqueCurrencies(scopeCatalog.data?.providerEvidence.map((entry) => entry.currency) ?? [], currency);

  return (
    <div className="feature-page marketing-entity-page commerce-table-page">
      <PageHeader
        eyebrow="Marketing"
        title={scope.title}
        description={scope.description}
        actions={
          <>
            <AnalyticsPeriodSelect value={effectivePeriod} timeZone={timeZone} disabled={resource.loading} onChange={changePeriod} />
            <button className="secondary-button" type="button" disabled={resource.loading} onClick={() => void resource.reload()}>{resource.loading ? "Refreshing…" : "Refresh"}</button>
          </>
        }
      />
      <AdvertisingNav />

      <section className="advertising-provider-scope" aria-label={`${scope.title} scope`}>
        <label>
          <span>Account</span>
          <select aria-label={`${scope.title} account`} value={accountId ?? ""} onChange={(event) => setScope("accountId", event.target.value)}>
            <option value="">All selected accounts</option>
            {accountOptions.map((account) => <option key={account.id} value={account.id}>{account.name} · {providerLabel(account.provider)}</option>)}
          </select>
        </label>
        <label>
          <span>Currency</span>
          <select aria-label={`${scope.title} currency`} value={currency ?? ""} onChange={(event) => setScope("currency", event.target.value)}>
            <option value="">All currencies</option>
            {currencyOptions.map((code) => <option key={code} value={code}>{code}</option>)}
          </select>
        </label>
        <label>
          <span>Rows</span>
          <select aria-label={`${scope.title} page size`} value={limit} onChange={(event) => { setLimit(Number(event.target.value)); setPage(1); }}>
            <option value={25}>25</option><option value={50}>50</option><option value={100}>100</option>
          </select>
        </label>
        <Link className="text-action" href="/app/integrations">Connections →</Link>
      </section>

      {resource.loading && !data ? <StatePanel eyebrow="PAID MEDIA" title={`Loading ${scope.title.toLowerCase()}…`} /> : null}
      {resource.error ? <StatePanel tone="error" eyebrow="PAID MEDIA" title={`${scope.title} could not be loaded.`} description={resource.error} action={<button className="secondary-button" type="button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          {level === "ads" && provider === "GOOGLE_ADS" && !data.items.length ? (
            <StatePanel eyebrow="GOOGLE ADS" title="No canonical Ad rows exist in this scope." description="This can be normal for Performance Max: Metrico keeps Asset Groups at the group level instead of fabricating an Ad layer." />
          ) : null}
          {level === "assets" && !data.items.length ? (
            <StatePanel eyebrow="PROVIDER CAPABILITY" title="No normalized creative or asset rows are available." description="Providers expose different creative capabilities. Unsupported data stays unavailable rather than being synthesized." />
          ) : null}

          <section className="v1-data-surface commerce-primary-table">
            <div className="v1-data-toolbar">
              <div><span>{data.window.current.from} → {data.window.current.to}</span><h2>{scope.title}</h2></div>
              <span className="filter-result-count">{formatNumber(data.pagination.total)} rows · provider attribution</span>
            </div>
            {data.items.length ? (
              <div className="table-wrap">
                <table className="v1-analytics-table">
                  <thead><tr><th>{entityHeading(level)}</th><th>Provider / account</th><th>Status</th><th>Spend</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>CPC</th><th>Conversions</th><th>Provider ROAS</th><th>Signal</th><th>Inspect</th></tr></thead>
                  <tbody>{data.items.map((item) => <EntityRow key={item.entity.id} item={item} level={level} range={{ ...effectivePeriod.range, currency }} onQuickView={() => setQuickView({ target: { level: level === "groups" ? "adsets" : level === "campaigns" ? "campaigns" : "ads", id: item.entity.id }, accountId: item.entity.account.providerEntityId, canonicalAccountId: item.entity.account.id })} />)}</tbody>
                </table>
              </div>
            ) : <StatePanel title={`No ${scope.title.toLowerCase()} match this scope and range.`} description={emptyExplanation(level, provider)} />}
            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} loading={resource.loading} onPage={setPage} />
          </section>
        </>
      ) : null}
      <MetaEntityQuickViewDrawer target={quickView?.target ?? null} accountId={quickView?.accountId} range={{ ...effectivePeriod.range, canonicalAccountId: quickView?.canonicalAccountId, currency }} onClose={() => setQuickView(null)} />
    </div>
  );
}

function EntityRow({ item, level, range, onQuickView }: { item: UnifiedPaidEntityItem; level: ProviderNeutralHierarchyLevel; range: import("@/modules/ads/ads-analytics.api").AdvertisingAnalyticsRange; onQuickView(): void }) {
  const entity = item.entity;
  const groupKind = typeof entity.metadata.groupKind === "string" ? entity.metadata.groupKind : null;
  const currency = item.currency;
  return (
    <tr>
      <td><div className="v1-table-primary"><strong>{entity.name}</strong><span>{level === "groups" ? groupLabel(entity.account.provider, groupKind) : entity.providerEntityId}</span></div></td>
      <td><div className="v1-table-primary"><strong>{providerLabel(entity.account.provider)}</strong><span>{entity.account.name} · {currency ?? "currency unknown"}</span></div></td>
      <td><StatusBadge status={entity.effectiveStatus ?? entity.status ?? "UNKNOWN"} /></td>
      <td>{currency && item.current.spend != null ? <Metric value={formatMoney(item.current.spend, currency)} change={item.change.spend} /> : "Unavailable"}</td>
      <td>{nullableNumber(item.current.impressions)}</td>
      <td>{nullableNumber(item.current.clicks)}</td>
      <td>{item.current.ctr == null ? "Unavailable" : <Metric value={formatPercent(item.current.ctr)} change={item.change.ctr} />}</td>
      <td>{currency && item.current.cpc != null ? formatMoney(item.current.cpc, currency) : "Unavailable"}</td>
      <td>{nullableNumber(item.current.providerConversions)}</td>
      <td>{formatRatio(item.current.providerRoas)}</td>
      <td>{item.intelligence.signals.length ? <div className="v1-table-primary"><strong>{item.intelligence.signals[0]?.conclusion}</strong><span>{item.intelligence.signals.slice(1, 2).map((signal) => titleCase(signal.code)).join(" · ")}</span></div> : item.intelligence.limitations.length ? titleCase(item.intelligence.limitations[0]!) : <span className="filter-result-count">No flagged deterioration</span>}</td>
      <td>{entity.account.provider === "META" ? level === "assets" ? <div className="min-w-48"><CreativeRetentionSummary entityIsVideo={Boolean(entity.metadata.videoId) || Boolean(item.videoRetention && item.videoRetention.status !== "NOT_VIDEO")} retention={item.videoRetention ?? null} /><Link className="row-action" href={advertisingDetailHref(`/app/ads/creatives/${entity.id}`, { ...range, canonicalAccountId: entity.account.id }, entity.account.providerEntityId)}>{Boolean(entity.metadata.videoId) || Boolean(item.videoRetention && item.videoRetention.status !== "NOT_VIDEO") ? "Inspect retention ↗" : "Inspect creative ↗"}</Link></div> : <button className="row-action" type="button" onClick={onQuickView}>Quick view →</button> : <span className="filter-result-count">{level === "assets" ? "Format-specific diagnostics unavailable" : "Canonical metrics shown"}</span>}</td>
    </tr>
  );
}

function Metric({ value, change }: { value: string; change: number | null }) {
  return <div className="v1-table-primary"><strong>{value}</strong><span>{formatChange(change)} vs prior</span></div>;
}

function uniqueCurrencies(values: Array<string | null>, selected?: string) {
  const currencies = [...new Set(values.filter((value): value is string => Boolean(value)))];
  return selected && !currencies.includes(selected) ? [selected, ...currencies] : currencies;
}

function entityHeading(level: ProviderNeutralHierarchyLevel) {
  if (level === "assets") return "Creative / Asset";
  if (level === "groups") return "Group";
  return titleCase(level.slice(0, -1));
}

function groupLabel(provider: string, kind: string | null) {
  if (provider === "META" || kind === "AD_SET") return "Ad Set";
  if (provider === "GOOGLE_ADS" && kind === "ASSET_GROUP") return "Asset Group · Performance Max";
  return "Ad Group";
}

function providerLabel(provider: string) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}

function nullableNumber(value: number | null) { return value == null ? "Unavailable" : formatNumber(value); }

function emptyExplanation(level: ProviderNeutralHierarchyLevel, provider: string) {
  if (level === "ads" && provider === "GOOGLE_ADS") return "This can be normal for Performance Max because Asset Groups do not receive fabricated Ad rows.";
  if (level === "assets") return "The selected provider may not expose equivalent normalized creative or asset data.";
  return "No canonical rows match the selected provider/account/currency scope.";
}

function Pagination({ page, totalPages, total, loading, onPage }: { page: number; totalPages: number; total: number; loading: boolean; onPage(page: number): void }) {
  return <div className="table-pagination"><span>{formatNumber(total)} rows · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={loading || page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={loading || !totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}
