"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getProductAdsAnalyticsDetail } from "../analytics.api";
import { formatChange, formatPercent, formatRatio } from "../analytics.formatters";

export function ProductAdsDetailScreen({ productId }: { productId: string }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const resource = useApiResource(
    storeId ? `product-ads-detail:${storeId}:${productId}` : null,
    () => getProductAdsAnalyticsDetail(storeId!, productId, { days: 30 }),
  );

  if (!store) return null;
  const data = resource.data;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Intelligence · Product × Ads"
        title={data?.product.title ?? "Product evidence"}
        description="Exact mapped Meta evidence and Shopify product economics for one product. Provider attribution, commerce truth and Stride-derived contribution remain separate."
        actions={<><Link className="secondary-button" href="/app/intelligence/product-ads">Back to Product × Ads</Link><button className="secondary-button" type="button" onClick={() => void resource.reload()}>Refresh</button></>}
      />

      {resource.loading ? <StatePanel title="Loading cross-channel product evidence…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Product evidence could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="MAPPED" /><strong>{mappingLabel(data.mapping)}</strong><span>{formatPercent(data.mapping.confidence)} confidence · {formatNumber(data.mapping.mappedAdCount)} exact ads</span></div>
            <div className="v1-context-caveat"><span>Window</span><strong>{data.window.current.from} → {data.window.current.to}</strong></div>
          </section>

          <section className="v1-hierarchy-summary">
            <Metric label="Shopify revenue" value={formatMoney(data.current.commerce.netProductRevenue, data.currency)} change={data.change.commerce.netProductRevenue} />
            <Metric label="Mapped Meta spend" value={formatMoney(data.current.advertising.spend, data.currency)} change={data.change.advertising.spend} />
            <Metric label="Provider ROAS" value={formatRatio(data.current.advertising.providerRoas)} change={data.change.advertising.providerRoas} />
            <Metric label="Contribution after ads" value={data.current.derived.contributionAfterAds == null ? "Unavailable" : formatMoney(data.current.derived.contributionAfterAds, data.currency)} change={data.change.derived.contributionAfterAds} />
          </section>

          <div className="v1-overview-grid">
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Shopify truth</span><h2>Commerce economics</h2></div><SourceBadge source="SHOPIFY" /></div>
              <div className="provider-stat-grid">
                <Stat label="Orders" value={formatNumber(data.current.commerce.orderCount)} />
                <Stat label="Net units" value={formatNumber(data.current.commerce.netUnits)} />
                <Stat label="Net product revenue" value={formatMoney(data.current.commerce.netProductRevenue, data.currency)} />
                <Stat label="Refunds" value={formatMoney(data.current.commerce.refunds, data.currency)} />
                <Stat label="COGS" value={data.current.commerce.cogs == null ? "Unavailable" : formatMoney(data.current.commerce.cogs, data.currency)} />
                <Stat label="Cost coverage" value={formatPercent(data.current.commerce.costCoverage)} />
                <Stat label="Contribution before ads" value={data.current.commerce.contributionBeforeAds == null ? "Unavailable" : formatMoney(data.current.commerce.contributionBeforeAds, data.currency)} />
              </div>
            </section>

            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Meta provider attribution</span><h2>Paid evidence</h2></div><SourceBadge source="META" /></div>
              <div className="provider-stat-grid">
                <Stat label="Spend" value={formatMoney(data.current.advertising.spend, data.currency)} />
                <Stat label="Impressions" value={formatNumber(data.current.advertising.impressions)} />
                <Stat label="Clicks" value={formatNumber(data.current.advertising.clicks)} />
                <Stat label="Purchases" value={formatNumber(data.current.advertising.purchases)} />
                <Stat label="Provider value" value={formatMoney(data.current.advertising.purchaseValue, data.currency)} />
                <Stat label="Provider ROAS" value={formatRatio(data.current.advertising.providerRoas)} />
                <Stat label="CTR" value={formatPercent(data.current.advertising.ctr)} />
                <Stat label="CPA" value={data.current.advertising.cpa == null ? "—" : formatMoney(data.current.advertising.cpa, data.currency)} />
              </div>
            </section>
          </div>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar"><div><span>Exact mapping evidence</span><h2>Mapped Meta ads</h2></div><StatusBadge status={data.mapping.merchantConfirmed ? "MERCHANT CONFIRMED" : "AUTOMATIC"} tone={data.mapping.merchantConfirmed ? "good" : "info"} /></div>
            {data.mappings.length ? (
              <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Ad</th><th>Confidence</th><th>Evidence source</th><th>Variants</th><th>Confirmation</th></tr></thead><tbody>
                {data.mappings.map((mapping) => <tr key={mapping.ad.id}><td><div className="v1-table-primary"><strong>{mapping.ad.name}</strong><span>{mapping.ad.metaAdId}</span></div></td><td>{formatPercent(mapping.confidence)}</td><td>{mapping.sources.map(titleCase).join(", ") || "—"}</td><td>{mapping.variants.length ? mapping.variants.map((variant) => variant.title).join(", ") : "Product-level"}</td><td><StatusBadge status={mapping.merchantConfirmed ? "CONFIRMED" : "AUTOMATIC"} tone={mapping.merchantConfirmed ? "good" : "neutral"} /></td></tr>)}
              </tbody></table></div>
            ) : <StatePanel title="No active exact mappings were returned." description="Historical metrics may still exist for a mapping that is no longer active; Stride keeps historical evidence stable without presenting deleted provider objects as current configuration." />}
          </section>

          <section className="v1-source-footer">
            <div><span>Derived metric</span><strong>Contribution after ads is not net profit.</strong><small>Shopify contribution before ads minus exact same-currency mapped Meta spend.</small></div>
            <div className="flex flex-wrap gap-2"><SourceBadge source="SHOPIFY" /><SourceBadge source="META" /><SourceBadge source="MAPPED" /></div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function Metric({ label, value, change }: { label: string; value: string; change: number | null }) {
  return <div><span>{label}</span><strong>{value}</strong><small>{formatChange(change)} vs comparison</small></div>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div><span>{label}</span><strong>{value}</strong></div>;
}

function mappingLabel(mapping: { merchantConfirmed: boolean; confidence: number; mappedAdCount: number }) {
  if (mapping.merchantConfirmed) return "Merchant-confirmed mapping";
  if (mapping.mappedAdCount === 0) return "No exact mapping";
  return `Automatic exact mapping · ${mapping.mappedAdCount} ad${mapping.mappedAdCount === 1 ? "" : "s"}`;
}
