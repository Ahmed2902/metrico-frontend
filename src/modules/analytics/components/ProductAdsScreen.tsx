"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { getProductAdsAnalytics } from "../analytics.api";
import { formatChange, formatPercent, formatRatio } from "../analytics.formatters";
import { MappingCoveragePanel } from "./MappingCoveragePanel";

const PAGE_SIZE = 50;

export function ProductAdsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const resource = useApiResource(
    storeId ? `product-ads:${storeId}:${page}` : null,
    () => getProductAdsAnalytics(storeId!, { days: 30, page, limit: PAGE_SIZE }),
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

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Cross-channel"
        title="Product × Ads"
        description="See Shopify product outcomes beside Meta spend that can be tied to a specific product. Shared or ambiguous ads stay separate instead of being guessed."
        actions={<><Link className="secondary-button" href="/app/mappings">Review mappings</Link><button className="secondary-button" type="button" onClick={() => void resource.reload()}>Refresh</button></>}
      />

      {resource.loading ? <StatePanel eyebrow="PRODUCT × ADS" title="Joining Shopify products with mapped Meta spend…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Product × Ads could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v1-hierarchy-summary">
            <div><span>Shopify product revenue</span><strong>{formatMoney(data.summary.current.netProductRevenue, data.currency)}</strong><small>{formatChange(data.summary.change.netProductRevenue)} vs previous period</small></div>
            <div><span>Meta spend in {data.currency}</span><strong>{formatMoney(data.summary.current.metaSpend, data.currency)}</strong><small>{formatChange(data.summary.change.metaSpend)} vs previous period</small></div>
            <div><span>Mapped to products</span><strong>{formatMoney(data.summary.current.exactMappedSpend, data.currency)}</strong><small>{formatPercent(data.summary.current.mappingCoverage)} of same-currency Meta spend</small></div>
            <div><span>Not tied to one product</span><strong>{formatMoney(data.summary.current.unmappedSpend, data.currency)}</strong><small>Shared or unmapped · never allocated by guess</small></div>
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
              eyebrow="SEPARATE CURRENCY REPORTING"
              title={`Some Meta spend is reported outside Shopify's ${data.currency} currency.`}
              description={`${data.summary.current.excludedMetaSpend.map((item) => `${item.currency} ${item.spend.toLocaleString()}`).join(" · ")} is kept out of this product comparison so revenue and ad spend are not mixed across currencies.`}
              action={<Link className="secondary-button" href="/app/ads">View all ad currencies</Link>}
            />
          ) : null}

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Last 30 days</span><h2>Product performance with mapped ad spend</h2></div>
              <label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label="Search Product Ads on this page" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search products" /></label>
            </div>

            {items.length ? (
              <div className="table-wrap">
                <table className="v1-analytics-table">
                  <thead><tr><th>Product</th><th>Mapping</th><th>Shopify revenue</th><th>Contribution after ads</th><th>Mapped Meta spend</th><th>Meta value</th><th>Meta ROAS</th><th>Revenue share</th><th>Spend share</th><th /></tr></thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.product.id}>
                        <td><div className="v1-table-primary"><strong>{item.product.title}</strong><span>{item.product.status}</span></div></td>
                        <td><div className="v1-table-primary"><strong>{mappingLabel(item.mapping)}</strong><span>{formatPercent(item.mapping.confidence)} confidence · {formatNumber(item.mapping.mappedAdCount)} ads</span></div></td>
                        <td><MetricWithChange value={formatMoney(item.current.commerce.netProductRevenue, data.currency)} change={item.change.commerce.netProductRevenue} source="SHOPIFY" /></td>
                        <td>{item.current.derived.contributionAfterAds == null ? "Unavailable" : formatMoney(item.current.derived.contributionAfterAds, data.currency)}</td>
                        <td><MetricWithChange value={formatMoney(item.current.advertising.spend, data.currency)} change={item.change.advertising.spend} source="MAPPED" /></td>
                        <td>{formatMoney(item.current.advertising.purchaseValue, data.currency)}</td>
                        <td>{formatRatio(item.current.advertising.providerRoas)}</td>
                        <td>{formatPercent(item.current.derived.revenueShare)}</td>
                        <td>{formatPercent(item.current.derived.mappedSpendShare)}</td>
                        <td><Link className="row-action" href={`/app/intelligence/product-ads/${item.product.id}`}>Inspect ↗</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <StatePanel title="No mapped Product × Ads rows match this page." description={query ? "Search applies to the currently loaded analytics page." : "Products can still have shared collection or multi-product exposure. Stride keeps that spend separate instead of inventing a product allocation."} />}

            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
          </section>

          <section className="v1-source-footer">
            <div><span>Mapping rule</span><strong>Only spend tied to one product is used in product economics.</strong><small>Automatic mappings require {formatPercent(data.mappingPolicy.minimumAutomaticConfidence)} confidence. Merchant-confirmed mappings take priority.</small></div>
            <div className="flex flex-wrap gap-2"><SourceBadge source="SHOPIFY" /><SourceBadge source="META" /><SourceBadge source="MAPPED" /></div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function MetricWithChange({ value, change, source }: { value: string; change: number | null; source: "SHOPIFY" | "MAPPED" }) {
  return <div className="v1-table-primary"><strong>{value}</strong><span>{formatChange(change)} vs previous · <SourceBadge source={source} /></span></div>;
}

function mappingLabel(mapping: { merchantConfirmed: boolean; confidence: number; mappedAdCount: number }) {
  if (mapping.merchantConfirmed) return "Confirmed";
  if (mapping.mappedAdCount === 0) return "Not mapped";
  if (mapping.confidence >= 0.85) return "High confidence";
  if (mapping.confidence >= 0.7) return "Medium confidence";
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
