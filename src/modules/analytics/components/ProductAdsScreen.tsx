"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "@/modules/ads/components/AdvertisingProviderScope";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodFromSearchParams,
  analyticsPeriodLabel,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getUnifiedAdvertisingOverview, getUnifiedProductAds, unifiedListKey, unifiedRangeKey } from "../analytics.api";
import { formatChange, formatPercent } from "../analytics.formatters";
import type { AnalyticsRange } from "../analytics.types";
import type { UnifiedAdvertisingProvider } from "../unified-analytics.types";
import { ProductAdsQuickViewDrawer } from "./ProductAdsQuickViewDrawer";

const PAGE_SIZE = 50;

export function ProductAdsScreen() {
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
  const [query, setQuery] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [provider]);

  const listRequest = { ...period.range, provider, accountId, currency, page, limit: PAGE_SIZE };
  const catalogRequest = { ...period.range, provider };
  const resource = useApiResource(
    storeId ? `unified-product-ads:${storeId}:${unifiedListKey(listRequest)}` : null,
    ({ fresh }) => getUnifiedProductAds(storeId!, listRequest, { fresh }),
  );
  const scopeCatalog = useApiResource(
    storeId ? `unified-advertising:${storeId}:${unifiedRangeKey(catalogRequest)}` : null,
    () => getUnifiedAdvertisingOverview(storeId!, catalogRequest),
  );

  const items = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return resource.data?.items ?? [];
    return (resource.data?.items ?? []).filter((item) =>
      `${item.product.title} ${item.product.status} ${item.mapping.evidence.map((entry) => `${entry.provider} ${entry.source} ${entry.mappingType}`).join(" ")}`.toLowerCase().includes(value),
    );
  }, [query, resource.data?.items]);

  if (!store) return null;

  function setScope(name: "accountId" | "currency", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(name, value);
    else params.delete(name);
    router.replace(params.toString() ? `${pathname}?${params.toString()}` : pathname, { scroll: false });
    setPage(1);
  }

  const data = resource.data;
  const periodLabel = analyticsPeriodLabel(period);
  const summary = data?.summary.current;
  const paidSummaryAvailable = Boolean(summary?.evidenceAvailable);
  const accounts = scopeCatalog.data?.accounts ?? [];
  const currencies = [...new Set(scopeCatalog.data?.providerEvidence.map((entry) => entry.currency).filter((value): value is string => Boolean(value)) ?? [])];

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Cross-channel"
        title="Product × Ads"
        description="Compare Shopify product economics with exact canonical paid-media mappings across Meta, TikTok and Google. Shared, ambiguous and unsupported PMax spend stays separate."
        actions={<><AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={resource.loading} onChange={(next) => { setPeriod(next); setPage(1); }} /><Link className="secondary-button" href="/app/settings/data-quality">Data availability</Link><button className="secondary-button" type="button" onClick={() => void resource.reload()}>Refresh</button></>}
      />
      <AdvertisingProviderScope provider={provider} />

      <section className="v3-home-summary" aria-label="Product Ads filters">
        <div><span>{periodLabel}</span><strong>Exact product economics only</strong><small>Backend allocation and contribution semantics are authoritative.</small></div>
        <div className="flex flex-wrap gap-2">
          <label className="v1-search"><span>Account</span><select aria-label="Product Ads account" value={accountId ?? ""} onChange={(event) => setScope("accountId", event.target.value)}><option value="">All selected accounts</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {providerLabel(account.provider)}</option>)}</select></label>
          <label className="v1-search"><span>Currency</span><select aria-label="Product Ads currency" value={currency ?? ""} onChange={(event) => setScope("currency", event.target.value)}><option value="">All currencies</option>{currencyOptions(currencies, currency).map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
        </div>
      </section>

      {resource.loading && !data ? <StatePanel eyebrow="PRODUCT × ADS" title="Joining Shopify economics with canonical paid-media mappings…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Product × Ads could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v1-hierarchy-summary">
            <div><span>Compatible paid spend</span><strong>{summary?.compatiblePaidSpend == null ? "Unavailable" : formatMoney(summary.compatiblePaidSpend, data.currency)}</strong><small>{summary?.evidenceAvailable ? formatChange(data.summary.change.compatiblePaidSpend) + " vs prior" : "Missing/unknown-currency evidence blocks total accounting"}</small></div>
            <div><span>Exact mapped spend</span><strong>{paidSummaryAvailable ? formatMoney(summary?.exactMappedSpend ?? 0, data.currency) : "Unavailable"}</strong><small>{paidSummaryAvailable && summary?.mappingCoverage != null ? `${formatPercent(summary.mappingCoverage)} of compatible spend` : "Coverage unavailable"}</small></div>
            <div><span>Shared spend</span><strong>{paidSummaryAvailable ? formatMoney(summary?.sharedSpend ?? 0, data.currency) : "Unavailable"}</strong><small>{paidSummaryAvailable ? "Never distributed across products" : "Paid-media evidence unavailable"}</small></div>
            <div><span>Unmapped spend</span><strong>{paidSummaryAvailable && summary?.unmappedSpend != null ? formatMoney(summary.unmappedSpend, data.currency) : "Unavailable"}</strong><small>{paidSummaryAvailable ? `${formatMoney(summary?.ambiguousObservedSpend ?? 0, data.currency)} observed as ambiguous mapping evidence` : "Ambiguous/unmapped totals unavailable without paid-media evidence"}</small></div>
          </section>

          {data.summary.limitations.length ? <StatePanel eyebrow="ALLOCATION LIMITS" title="Shared and unsupported spend remains outside direct product economics." description={data.summary.limitations.join(" · ")} /> : null}
          {data.dataQuality && !data.dataQuality.totalAccountingAvailable ? <StatePanel tone="warning" eyebrow="CURRENCY" title="Total Product × Ads accounting is unavailable." description="At least one selected advertising account has unknown currency or required paid-media evidence is unavailable. Shopify product rows can still be shown, but paid-media total accounting fails closed." /> : null}

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>{periodLabel}</span><h2>Products with cross-provider evidence</h2></div>
              <label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label="Search Product Ads on this page" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search this page" /></label>
            </div>

            {items.length ? (
              <div className="table-wrap">
                <table className="v1-analytics-table">
                  <thead><tr><th>Product</th><th>Mapping</th><th>Shopify revenue</th><th>Contribution after ads</th><th>Exact mapped spend</th><th>Providers</th><th>Inventory</th><th>Pixel</th><th>Decision inputs</th><th /></tr></thead>
                  <tbody>
                    {items.map((item) => {
                      const noSelectedAccount = item.mapping.limitations.includes("NO_SELECTED_ADVERTISING_ACCOUNT");
                      const decisionStatus = productDecisionStatus(item.current.intelligence);
                      return (
                      <tr key={item.product.id}>
                        <td><button className="product-row-button" type="button" onClick={() => setSelectedProductId(item.product.id)}><div className="v1-table-primary"><strong>{item.product.title}</strong><span>{item.product.status}</span></div></button></td>
                        <td><div className="v1-table-primary"><strong>{mappingLabel(item.mapping)}</strong><span>{noSelectedAccount ? "Paid-media mapping unavailable" : mappingDetail(item.mapping)}</span></div></td>
                        <td><MetricWithChange value={nullableMoney(item.current.commerce.netProductRevenue, data.currency)} change={item.change.commerce.netProductRevenue} source="SHOPIFY" /></td>
                        <td>{item.current.intelligence.contributionAfterAds == null ? "Unavailable" : formatMoney(item.current.intelligence.contributionAfterAds, data.currency)}</td>
                        <td><MetricWithChange value={nullableMoney(item.current.advertising.spend, data.currency)} change={item.change.advertising.spend} source="MAPPED" /></td>
                        <td>{item.current.advertising.evidenceAvailable ? item.current.advertising.byProvider.length ? item.current.advertising.byProvider.map((entry) => `${providerLabel(entry.provider)} ${formatMoney(entry.spend, data.currency)}`).join(" · ") : "No exact provider spend" : "Paid-media evidence unavailable"}</td>
                        <td><div className="v1-table-primary"><strong>{titleCase(item.current.inventory.state)}</strong><span>{item.current.inventory.available == null ? "Availability unavailable" : `${formatNumber(item.current.inventory.available)} available`}</span></div></td>
                        <td>{item.current.storefront.available ? <StatusBadge status="OBSERVED" tone="good" /> : <StatusBadge status="UNAVAILABLE" />}</td>
                        <td><StatusBadge status={decisionStatus.label} tone={decisionStatus.tone} /></td>
                        <td><div className="flex items-center gap-2"><button className="row-action" type="button" onClick={() => setSelectedProductId(item.product.id)}>Quick view →</button><Link className="row-action" href={productAdsDetailHref(item.product.id, period.range, provider, accountId, currency)}>Full detail ↗</Link></div></td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <StatePanel title="No Product × Ads rows match this scope." description={query ? "Search applies only to the current backend-paginated page." : "Shopify commerce candidates can still appear without paid-media evidence. Shared, ambiguous, unmapped and unsupported PMax spend is never guessed onto individual products."} />}

            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
          </section>

          <section className="v1-source-footer">
            <div><span>Mapping policy</span><strong>Only backend-qualified exact single-product mappings affect direct product economics.</strong><small>Merchant-confirmed mappings stay explicit. Shared, ambiguous and unsupported exposure remains outside direct product spend.</small></div>
            <div className="flex flex-wrap gap-2"><SourceBadge source="SHOPIFY" /><SourceBadge source="MAPPED" /></div>
          </section>
        </>
      ) : null}

      <ProductAdsQuickViewDrawer productId={selectedProductId} range={period.range} provider={provider} accountId={accountId} currency={currency} onClose={() => setSelectedProductId(null)} />
    </div>
  );
}

function MetricWithChange({ value, change, source }: { value: string; change: number | null; source: "SHOPIFY" | "MAPPED" }) {
  return <div className="v1-table-primary"><strong>{value}</strong><span>{formatChange(change)} vs prior · <SourceBadge source={source} /></span></div>;
}

function mappingLabel(mapping: { merchantConfirmed: boolean; exactMappedAdCount: number; limitations: string[] }) {
  if (mapping.limitations.includes("NO_SELECTED_ADVERTISING_ACCOUNT")) return "Unavailable";
  if (mapping.merchantConfirmed) return "Merchant confirmed";
  if (mapping.exactMappedAdCount > 0) return "Exact mapped";
  return mapping.limitations.length ? titleCase(mapping.limitations[0]!) : "Not exactly mapped";
}

function mappingDetail(mapping: { merchantConfirmed: boolean; exactMappedAdCount: number; evidence: Array<{ source: string; mappingType: string }> }) {
  const count = `${formatNumber(mapping.exactMappedAdCount)} exact ad${mapping.exactMappedAdCount === 1 ? "" : "s"}`;
  if (mapping.merchantConfirmed) return `${count} · merchant confirmed`;
  const source = mapping.evidence[0]?.source;
  return source ? `${count} · ${titleCase(source)}` : count;
}

function productDecisionStatus(intelligence: { inefficientPaidDemand: boolean | null; profitableDemand: boolean | null; limitations: string[] }) {
  if (intelligence.limitations.length) return { label: "LIMITED", tone: "warn" as const };
  if (intelligence.inefficientPaidDemand === true) return { label: "INEFFICIENT", tone: "danger" as const };
  if (intelligence.profitableDemand === true) return { label: "PROFITABLE", tone: "good" as const };
  return { label: "AVAILABLE", tone: "neutral" as const };
}

function nullableMoney(value: number | null, currency: string) {
  return value == null ? "Unavailable" : formatMoney(value, currency);
}

function providerLabel(provider: string) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}

function currencyOptions(values: string[], selected?: string) {
  return selected && !values.includes(selected) ? [selected, ...values] : values;
}

function productAdsDetailHref(productId: string, range: AnalyticsRange, provider: UnifiedAdvertisingProvider, accountId?: string, currency?: string) {
  const params = new URLSearchParams();
  params.set("provider", provider);
  if (accountId) params.set("accountId", accountId);
  if (currency) params.set("currency", currency);
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
  } else if (range.days) {
    params.set("days", String(range.days));
  }
  return `/app/intelligence/product-ads/${productId}?${params.toString()}`;
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  if (totalPages <= 1) return <div className="px-4 py-3 text-sm opacity-70">{formatNumber(total)} products</div>;
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="text-sm opacity-70">{formatNumber(total)} products · page {page} of {totalPages}</span>
      <div className="flex gap-2">
        <button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
