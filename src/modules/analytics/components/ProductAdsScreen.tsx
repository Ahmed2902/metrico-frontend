"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodLabel,
  analyticsPeriodPreset,
  analyticsPeriodRangeKey,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { getProductAdsAnalytics } from "../analytics.api";
import { formatChange, formatPercent, formatRatio } from "../analytics.formatters";
import { MappingCoveragePanel } from "./MappingCoveragePanel";
import { ProductAdsQuickViewDrawer } from "./ProductAdsQuickViewDrawer";

const PAGE_SIZE = 50;

export function ProductAdsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", timeZone));
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const periodKey = analyticsPeriodRangeKey(period);
  const resource = useApiResource(
    storeId ? `product-ads:${storeId}:${periodKey}:${page}` : null,
    () => getProductAdsAnalytics(storeId!, { ...period.range, page, limit: PAGE_SIZE }),
  );

  const items = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return resource.data?.items ?? [];
    return (resource.data?.items ?? []).filter((item) =>
      `${item.product.title} ${item.product.status} ${item.mapping.sources.join(" ")}`.toLowerCase().includes(value),
    );
  }, [query, resource.data?.items]);

  if (!store) return null;

  const data = resource.data;
  const periodLabel = analyticsPeriodLabel(period);

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Cross-channel"
        title="Product × Ads"
        description="See Shopify product results beside Meta spend that is mapped to those products. Shared or ambiguous ads stay separate instead of being guessed."
        actions={<><AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={resource.loading} onChange={(next) => { setPeriod(next); setPage(1); }} /><Link className="secondary-button" href="/app/settings/data-quality">Data quality</Link><button className="secondary-button" type="button" onClick={() => void resource.reload()}>Refresh</button></>}
      />

      {resource.loading && !data ? <StatePanel eyebrow="PRODUCT × ADS" title="Joining Shopify results with mapped Meta spend…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Product × Ads could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v1-hierarchy-summary">
            <div><span>Shopify product revenue</span><strong>{formatMoney(data.summary.current.netProductRevenue, data.currency)}</strong><small>{formatChange(data.summary.change.netProductRevenue)} vs prior period</small></div>
            <div><span>Meta spend</span><strong>{formatMoney(data.summary.current.metaSpend, data.currency)}</strong><small>{formatChange(data.summary.change.metaSpend)} vs prior period</small></div>
            <div><span>Mapped to products</span><strong>{formatMoney(data.summary.current.exactMappedSpend, data.currency)}</strong><small>{formatPercent(data.summary.current.mappingCoverage)} of same-currency spend</small></div>
            <div><span>Unmapped / shared</span><strong>{formatMoney(data.summary.current.unmappedSpend, data.currency)}</strong><small>Kept separate instead of guessed</small></div>
          </section>

          <MappingCoveragePanel
            coverage={data.summary.current.mappingCoverage}
            exactMappedSpend={data.summary.current.exactMappedSpend}
            unmappedSpend={data.summary.current.unmappedSpend}
            totalSpend={data.summary.current.metaSpend}
            currency={data.currency}
          />

          {data.summary.current.excludedMetaSpend.length ? (
            <StatePanel
              eyebrow="DIFFERENT-CURRENCY SPEND"
              title={`Some Meta spend is reported outside ${data.currency}.`}
              description={`${data.summary.current.excludedMetaSpend.map((item) => `${item.currency} ${item.spend.toLocaleString()}`).join(" · ")} is shown separately and is not included in this ${data.currency} Shopify comparison.`}
            />
          ) : null}

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>{periodLabel}</span><h2>Products with mapped ad spend</h2></div>
              <label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label="Search Product Ads on this page" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search this page" /></label>
            </div>

            {items.length ? (
              <div className="table-wrap">
                <table className="v1-analytics-table">
                  <thead><tr><th>Product</th><th>Mapping status</th><th>Shopify revenue</th><th>Contribution after ads</th><th>Mapped Meta spend</th><th>Meta purchase value</th><th>Meta ROAS</th><th>Revenue share</th><th>Spend share</th><th /></tr></thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.product.id}>
                        <td><button className="product-row-button" type="button" onClick={() => setSelectedProductId(item.product.id)}><div className="v1-table-primary"><strong>{item.product.title}</strong><span>{item.product.status}</span></div></button></td>
                        <td><div className="v1-table-primary"><strong>{mappingLabel(item.mapping)}</strong><span>{formatPercent(item.mapping.confidence)} confidence · {formatNumber(item.mapping.mappedAdCount)} ads</span></div></td>
                        <td><MetricWithChange value={formatMoney(item.current.commerce.netProductRevenue, data.currency)} change={item.change.commerce.netProductRevenue} source="SHOPIFY" /></td>
                        <td>{item.current.derived.contributionAfterAds == null ? "Unavailable" : formatMoney(item.current.derived.contributionAfterAds, data.currency)}</td>
                        <td><MetricWithChange value={formatMoney(item.current.advertising.spend, data.currency)} change={item.change.advertising.spend} source="MAPPED" /></td>
                        <td>{formatMoney(item.current.advertising.purchaseValue, data.currency)}</td>
                        <td>{formatRatio(item.current.advertising.providerRoas)}</td>
                        <td>{formatPercent(item.current.derived.revenueShare)}</td>
                        <td>{formatPercent(item.current.derived.mappedSpendShare)}</td>
                        <td><div className="flex items-center gap-2"><button className="row-action" type="button" onClick={() => setSelectedProductId(item.product.id)}>Quick view →</button><Link className="row-action" href={`/app/intelligence/product-ads/${item.product.id}`}>Full detail ↗</Link></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <StatePanel title="No mapped Product × Ads rows match this page." description={query ? "Search applies to the currently loaded analytics page." : "Products can still have shared collection or multi-product exposure. Stride keeps that spend separate until it can be tied to one product with enough evidence."} />}

            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
          </section>

          <section className="v1-source-footer">
            <div><span>Mapping policy</span><strong>Only spend tied to one product is used in product-level economics.</strong><small>Automatic threshold {formatPercent(data.mappingPolicy.minimumAutomaticConfidence)} · merchant-confirmed mappings override automatic evidence.</small></div>
            <div className="flex flex-wrap gap-2"><SourceBadge source="SHOPIFY" /><SourceBadge source="META" /><SourceBadge source="MAPPED" /></div>
          </section>
        </>
      ) : null}

      <ProductAdsQuickViewDrawer productId={selectedProductId} range={period.range} onClose={() => setSelectedProductId(null)} />
    </div>
  );
}

function MetricWithChange({ value, change, source }: { value: string; change: number | null; source: "SHOPIFY" | "MAPPED" }) {
  return <div className="v1-table-primary"><strong>{value}</strong><span>{formatChange(change)} vs prior · <SourceBadge source={source} /></span></div>;
}

function mappingLabel(mapping: { merchantConfirmed: boolean; confidence: number; mappedAdCount: number }) {
  if (mapping.merchantConfirmed) return "Merchant confirmed";
  if (mapping.mappedAdCount === 0) return "Not mapped";
  if (mapping.confidence >= 0.85) return "Strong match";
  if (mapping.confidence >= 0.7) return "Likely match";
  return "Needs review";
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