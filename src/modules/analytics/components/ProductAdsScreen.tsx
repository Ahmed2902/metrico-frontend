"use client";

import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "@/modules/ads/components/AdvertisingProviderScope";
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

  useEffect(() => { setPage(1); }, [provider]);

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
      `${item.product.title} ${item.product.status} ${item.mapping.evidence.map((entry) => `${entry.provider} ${entry.source} ${entry.mappingType}`).join(" ")}`
        .toLowerCase()
        .includes(value),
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

  function changePeriod(next: AnalyticsPeriodSelection) {
    setPeriod(next);
    setPage(1);
    const params = applyAnalyticsPeriodToParams(new URLSearchParams(searchParams.toString()), next);
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  const data = resource.data;
  const periodLabel = analyticsPeriodLabel(period);
  const summary = data?.summary.current;
  const paidSummaryAvailable = Boolean(summary?.evidenceAvailable);
  const accounts = scopeCatalog.data?.accounts ?? [];
  const currencies = [...new Set(scopeCatalog.data?.providerEvidence.map((entry) => entry.currency).filter((value): value is string => Boolean(value)) ?? [])];

  return (
    <div className="feature-page product-ads-page commerce-table-page">
      <PageHeader
        eyebrow="Marketing"
        title="Product × Ads"
        description="See which products are being promoted, what exact mapped spend they carry, how Shopify economics respond, and whether inventory can support demand."
        actions={
          <>
            <AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={resource.loading} onChange={changePeriod} />
            <button className="secondary-button" type="button" onClick={() => void resource.reload()}>Refresh</button>
          </>
        }
      />

      <AdvertisingProviderScope provider={provider} />

      <section className="advertising-provider-scope" aria-label="Product Ads scope">
        <label>
          <span>Account</span>
          <select aria-label="Product Ads account" value={accountId ?? ""} onChange={(event) => setScope("accountId", event.target.value)}>
            <option value="">All selected accounts</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {providerLabel(account.provider)}</option>)}
          </select>
        </label>
        <label>
          <span>Currency</span>
          <select aria-label="Product Ads currency" value={currency ?? ""} onChange={(event) => setScope("currency", event.target.value)}>
            <option value="">All currencies</option>
            {currencyOptions(currencies, currency).map((code) => <option key={code} value={code}>{code}</option>)}
          </select>
        </label>
        <Link className="text-action" href="/app/settings/data-quality">Data availability →</Link>
      </section>

      {resource.loading && !data ? <StatePanel eyebrow="PRODUCT × ADS" title="Joining Shopify economics with mapped paid media…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Product × Ads could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v1-hierarchy-summary" aria-label="Product advertising summary">
            <div><span>Compatible paid spend</span><strong>{summary?.compatiblePaidSpend == null ? "Unavailable" : formatMoney(summary.compatiblePaidSpend, data.currency)}</strong><small>{summary?.evidenceAvailable ? `${formatChange(data.summary.change.compatiblePaidSpend)} vs prior` : "Same-currency evidence incomplete"}</small></div>
            <div><span>Exact mapped spend</span><strong>{paidSummaryAvailable ? formatMoney(summary?.exactMappedSpend ?? 0, data.currency) : "Unavailable"}</strong><small>{paidSummaryAvailable && summary?.mappingCoverage != null ? `${formatPercent(summary.mappingCoverage)} mapping coverage` : "Coverage unavailable"}</small></div>
            <div><span>Shared spend</span><strong>{paidSummaryAvailable ? formatMoney(summary?.sharedSpend ?? 0, data.currency) : "Unavailable"}</strong><small>Kept outside direct product economics</small></div>
            <div><span>Unmapped spend</span><strong>{paidSummaryAvailable && summary?.unmappedSpend != null ? formatMoney(summary.unmappedSpend, data.currency) : "Unavailable"}</strong><small>Never guessed onto individual products</small></div>
          </section>

          {data.dataQuality && !data.dataQuality.totalAccountingAvailable ? (
            <StatePanel tone="warning" eyebrow="DATA AVAILABILITY" title="Total Product × Ads accounting is unavailable." description="At least one selected account has unknown currency or required paid-media data is unavailable. Product rows remain visible, while total paid accounting fails closed." action={<Link className="secondary-button" href="/app/settings/data-quality">Inspect availability</Link>} />
          ) : null}

          <section className="filter-bar commerce-table-toolbar" aria-label="Product Ads controls">
            <div className="filter-search"><span aria-hidden="true">⌕</span><input aria-label="Search Product Ads on this page" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products, provider, or mapping…" /></div>
            <span className="filter-result-count">{formatNumber(items.length)} shown · {formatNumber(data.pagination.total)} total · {periodLabel}</span>
          </section>

          <section className="v1-data-surface commerce-primary-table">
            <div className="v1-data-toolbar">
              <div><span>Shopify + mapped paid media</span><h2>Product advertising economics</h2></div>
              <Link className="text-action" href="/app/mappings">Review mappings →</Link>
            </div>

            {items.length ? (
              <div className="table-wrap">
                <table className="v1-analytics-table">
                  <thead><tr><th>Product</th><th>Mapping</th><th>Shopify revenue</th><th>Contribution after ads</th><th>Mapped spend</th><th>Providers</th><th>Inventory</th><th>Storefront</th><th /></tr></thead>
                  <tbody>{items.map((item) => {
                    const noSelectedAccount = item.mapping.limitations.includes("NO_SELECTED_ADVERTISING_ACCOUNT");
                    return (
                      <tr key={item.product.id}>
                        <td><button className="product-row-button" type="button" onClick={() => setSelectedProductId(item.product.id)}><div className="product-cell"><div className="product-avatar">{item.product.title.slice(0, 1).toUpperCase()}</div><div className="v1-table-primary"><strong><ProductIdentity productId={item.product.id} title={item.product.title} /></strong><span>{item.product.status}</span></div></div></button></td>
                        <td><div className="v1-table-primary"><strong>{mappingLabel(item.mapping)}</strong><span>{noSelectedAccount ? "Paid-media mapping unavailable" : `${formatNumber(item.mapping.exactMappedAdCount)} exact ads`}</span></div></td>
                        <td><MetricWithChange value={nullableMoney(item.current.commerce.netProductRevenue, data.currency)} change={item.change.commerce.netProductRevenue} source="SHOPIFY" /></td>
                        <td>{item.current.intelligence.contributionAfterAds == null ? "Unavailable" : <strong>{formatMoney(item.current.intelligence.contributionAfterAds, data.currency)}</strong>}</td>
                        <td><MetricWithChange value={nullableMoney(item.current.advertising.spend, data.currency)} change={item.change.advertising.spend} source="MAPPED" /></td>
                        <td>{item.current.advertising.evidenceAvailable ? item.current.advertising.byProvider.length ? item.current.advertising.byProvider.map((entry) => `${providerLabel(entry.provider)} ${formatMoney(entry.spend, data.currency)}`).join(" · ") : "No exact provider spend" : "Unavailable"}</td>
                        <td><div className="v1-table-primary"><StatusBadge status={titleCase(item.current.inventory.state).toUpperCase()} tone={inventoryTone(item.current.inventory.state)} /><span>{item.current.inventory.available == null ? "Availability unavailable" : `${formatNumber(item.current.inventory.available)} available`}</span></div></td>
                        <td>{item.current.storefront.available ? <StatusBadge status="OBSERVED" tone="good" /> : <StatusBadge status="UNAVAILABLE" tone="neutral" />}</td>
                        <td><div className="flex items-center gap-2"><button className="row-action" type="button" onClick={() => setSelectedProductId(item.product.id)}>Quick view →</button><Link className="row-action" href={productAdsDetailHref(item.product.id, period.range, provider, accountId, currency)}>Detail ↗</Link></div></td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
            ) : <StatePanel title="No Product × Ads rows match this scope." description={query ? "Search applies to the current backend-paginated page." : "Shopify commerce candidates can still appear without paid-media data; shared, ambiguous, unmapped and unsupported spend is never guessed onto individual products."} />}
            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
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
  if (mapping.merchantConfirmed) return "Merchant confirmed";
  if (mapping.limitations.includes("NO_SELECTED_ADVERTISING_ACCOUNT")) return "Mapping unavailable";
  if (mapping.exactMappedAdCount > 0) return "Exact mapping";
  return "Not exactly mapped";
}

function inventoryTone(state: string): "good" | "warn" | "danger" | "info" | "neutral" {
  const value = state.toUpperCase();
  if (value.includes("SOLD") || value.includes("OUT")) return "danger";
  if (value.includes("RISK") || value.includes("LOW") || value.includes("DEAD")) return "warn";
  if (value.includes("OVER")) return "info";
  if (value.includes("HEALTH") || value.includes("IN_STOCK")) return "good";
  return "neutral";
}

function nullableMoney(value: number | null, currency: string) { return value == null ? "Unavailable" : formatMoney(value, currency); }
function providerLabel(provider: string) { if (provider === "GOOGLE_ADS") return "Google Ads"; if (provider === "TIKTOK") return "TikTok"; return "Meta"; }
function currencyOptions(values: string[], selected?: string) { return selected && !values.includes(selected) ? [selected, ...values] : values; }
function productAdsDetailHref(productId: string, range: AnalyticsRange, provider: UnifiedAdvertisingProvider, accountId?: string, currency?: string) { const params = new URLSearchParams(); params.set("provider", provider); if (accountId) params.set("accountId", accountId); if (currency) params.set("currency", currency); if (range.from && range.to) { params.set("from", range.from); params.set("to", range.to); } else if (range.days) params.set("days", String(range.days)); return `/app/intelligence/product-ads/${productId}?${params.toString()}`; }
function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) { return <div className="table-pagination"><span>{formatNumber(total)} products · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>; }
