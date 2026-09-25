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
import { advertisingProviderFromQuery } from "./AdvertisingProviderScope";
import { MetaHierarchyScreen } from "./MetaHierarchyScreen";

export type ProviderNeutralHierarchyLevel = "campaigns" | "groups" | "ads" | "assets";

const copy: Record<ProviderNeutralHierarchyLevel, { title: string; description: string; endpoint: "campaigns" | "groups" | "ads" | "creatives" }> = {
  campaigns: { title: "Campaigns", description: "Provider campaigns with account, currency, delivery, attribution, comparison and deterministic evidence quality.", endpoint: "campaigns" },
  groups: { title: "Groups", description: "Meta Ad Sets, TikTok/Google Ad Groups, and Google Performance Max Asset Groups without flattening their semantic differences.", endpoint: "groups" },
  ads: { title: "Ads", description: "Provider Ad entities only where the provider structure exposes a truthful Ad level. Performance Max Ads are never fabricated.", endpoint: "ads" },
  assets: { title: "Creatives / Assets", description: "Creative or asset identity and evidence only where the provider exposes a supported normalized capability.", endpoint: "creatives" },
};

const metaLevel: Record<ProviderNeutralHierarchyLevel, "campaigns" | "adsets" | "ads" | "creatives"> = {
  campaigns: "campaigns",
  groups: "adsets",
  ads: "ads",
  assets: "creatives",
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
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  const scope = copy[level];
  const hasUrlPeriod = Boolean(searchParams.get("from") || searchParams.get("to") || searchParams.get("days"));
  const effectivePeriod = hasUrlPeriod ? analyticsPeriodFromSearchParams(searchParams, timeZone) : period;
  const request = { ...effectivePeriod.range, provider, accountId, currency, page, limit };
  const catalogRequest = { ...effectivePeriod.range, provider };
  const useMetaCompatibility = provider === "META" && !accountId && !currency && !hasUrlPeriod;
  const resource = useApiResource(
    storeId && !useMetaCompatibility ? `unified-${scope.endpoint}:${storeId}:${unifiedListKey(request)}` : null,
    ({ fresh }) => getUnifiedPaidEntities(storeId!, scope.endpoint, request, { fresh }),
  );
  const scopeCatalog = useApiResource(
    storeId && !useMetaCompatibility ? `unified-advertising:${storeId}:${unifiedRangeKey(catalogRequest)}` : null,
    () => getUnifiedAdvertisingOverview(storeId!, catalogRequest),
  );

  useEffect(() => setPage(1), [provider, accountId, currency, effectivePeriod.range.from, effectivePeriod.range.to, effectivePeriod.range.days]);

  if (useMetaCompatibility) return <MetaHierarchyScreen key={storeId ?? "no-store"} level={metaLevel[level]} />;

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
    <div className="feature-page">
      <PageHeader
        eyebrow="Advertising"
        title={scope.title}
        description={scope.description}
        actions={<><AnalyticsPeriodSelect value={effectivePeriod} timeZone={timeZone} disabled={resource.loading} onChange={changePeriod} /><Link className="secondary-button" href="/app/integrations">Manage integrations</Link><button className="secondary-button" type="button" disabled={resource.loading} onClick={() => void resource.reload()}>{resource.loading ? "Refreshing…" : "Refresh"}</button></>}
      />
      <AdvertisingNav />

      <section className="v3-home-summary" aria-label={`${scope.title} filters`}>
        <div><span>Backend-paginated hierarchy</span><strong>{scope.title}</strong><small>No client-side bulk pagination or provider-data merging.</small></div>
        <div className="flex flex-wrap gap-2">
          <label className="v1-search"><span>Account</span><select aria-label={`${scope.title} account`} value={accountId ?? ""} onChange={(event) => setScope("accountId", event.target.value)}><option value="">All selected accounts</option>{accountOptions.map((account) => <option key={account.id} value={account.id}>{account.name} · {providerLabel(account.provider)}</option>)}</select></label>
          <label className="v1-search"><span>Currency</span><select aria-label={`${scope.title} currency`} value={currency ?? ""} onChange={(event) => setScope("currency", event.target.value)}><option value="">All currencies</option>{currencyOptions.map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
          <label className="v1-search"><span>Rows</span><select aria-label={`${scope.title} page size`} value={limit} onChange={(event) => { setLimit(Number(event.target.value)); setPage(1); }}><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option></select></label>
        </div>
      </section>

      {resource.loading && !data ? <StatePanel eyebrow="PAID MEDIA" title={`Loading ${scope.title.toLowerCase()}…`} /> : null}
      {resource.error ? <StatePanel tone="error" eyebrow="PAID MEDIA" title={`${scope.title} could not be loaded.`} description={resource.error} action={<button className="secondary-button" type="button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          {level === "groups" ? <StatePanel eyebrow="GROUP SEMANTICS" title="Group keeps provider-native meaning." description="Meta rows are Ad Sets; TikTok and standard Google rows are Ad Groups; Google Performance Max rows are Asset Groups. Stride keeps the backend groupKind visible instead of flattening them." /> : null}
          {level === "ads" && provider === "GOOGLE_ADS" ? <StatePanel eyebrow="PERFORMANCE MAX" title="Performance Max has no fabricated Ad layer." description="If a Google campaign is represented by Asset Groups without normal Ad entities, this table remains empty for that branch rather than synthesizing Ads." /> : null}
          {level === "assets" ? <StatePanel eyebrow="CAPABILITY BOUNDARY" title="Creative and asset evidence is provider-specific." description="Stable identity does not imply equivalent delivery metrics. Unsupported provider creative/asset evidence remains unavailable." /> : null}

          <section className="v1-data-surface">
            <div className="v1-data-toolbar"><div><span>{data.window.current.from} → {data.window.current.to}</span><h2>{formatNumber(data.pagination.total)} {scope.title.toLowerCase()}</h2></div><span className="data-footnote compact">Provider attribution ≠ Shopify revenue</span></div>
            {data.items.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>{entityHeading(level)}</th><th>Provider / account</th><th>Status</th><th>Spend</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>CPC</th><th>Conversions</th><th>Provider ROAS</th><th>Confidence</th><th>Signals</th><th /></tr></thead><tbody>{data.items.map((item) => <EntityRow key={item.entity.id} item={item} level={level} />)}</tbody></table></div> : <StatePanel title={`No ${scope.title.toLowerCase()} exist for this scope and range.`} description={emptyExplanation(level, provider)} />}
            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} loading={resource.loading} onPage={setPage} />
          </section>
        </>
      ) : null}
    </div>
  );
}

function EntityRow({ item, level }: { item: UnifiedPaidEntityItem; level: ProviderNeutralHierarchyLevel }) {
  const entity = item.entity;
  const groupKind = typeof entity.metadata.groupKind === "string" ? entity.metadata.groupKind : null;
  const currency = item.currency;
  return <tr>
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
    <td><StatusBadge status={item.intelligence.confidence} tone={item.intelligence.confidence === "HIGH" ? "good" : item.intelligence.confidence === "MEDIUM" ? "warn" : "neutral"} /></td>
    <td>{item.intelligence.signals.length ? <div className="v1-table-primary"><strong>{item.intelligence.signals[0]?.conclusion}</strong><span>{item.intelligence.signals.slice(1).map((signal) => titleCase(signal.code)).join(" · ")}</span></div> : item.intelligence.limitations.length ? titleCase(item.intelligence.limitations[0]!) : "No flagged deterioration"}</td>
    <td><span className="data-footnote compact">Shared view</span></td>
  </tr>;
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

function nullableNumber(value: number | null) {
  return value == null ? "Unavailable" : formatNumber(value);
}

function emptyExplanation(level: ProviderNeutralHierarchyLevel, provider: string) {
  if (level === "ads" && provider === "GOOGLE_ADS") return "This can be normal for Performance Max because Asset Groups do not receive fabricated Ad rows.";
  if (level === "assets") return "The selected provider may not expose equivalent normalized creative or asset evidence. Unsupported capability remains unavailable.";
  return "No canonical rows match the selected provider/account/currency scope.";
}

function Pagination({ page, totalPages, total, loading, onPage }: { page: number; totalPages: number; total: number; loading: boolean; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} rows · page {page} of {Math.max(totalPages, 1)}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={loading || page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={loading || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}
