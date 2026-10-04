"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnalyticsKpi } from "@/modules/analytics/components/AnalyticsKpi";
import { formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge, SourceLegend } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getAdExposureAnalyticsDetail } from "../ads-analytics.api";
import type { AdExposureScopeType } from "../ads-analytics.types";
import { advertisingDetailHref, advertisingRangeFromSearchParams } from "../advertising-range";

export function AdExposureDetailScreen({ adId }: { adId: string }) {
  const searchParams = useSearchParams();
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const range = advertisingRangeFromSearchParams(searchParams);
  const rangeKey = `${range.from ?? ""}:${range.to ?? ""}:${range.days ?? ""}:${range.accountId ?? "all"}`;
  const exposure = useApiResource(
    storeId ? `ad-exposure:${storeId}:${adId}:${rangeKey}` : null,
    () => getAdExposureAnalyticsDetail(storeId!, adId, range),
  );
  const listHref = advertisingDetailHref("/app/ads/ads", range, range.accountId);

  if (!store) return null;

  if (exposure.loading && !exposure.data) {
    return (
      <div className="feature-page v1-meta-hierarchy">
        <PageHeader eyebrow="Advertising · ad exposure" title="Reading ad data…" description="Loading provider delivery, deterministic Shopify target mappings and optional inventory context." />
        <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
      </div>
    );
  }

  if (exposure.error || !exposure.data) {
    return (
      <div className="feature-page v1-meta-hierarchy">
        <PageHeader eyebrow="Advertising · ad exposure" title="Ad exposure" description="Scope-aware provider and Shopify values." actions={<Link className="secondary-button" href={listHref}>Back to ads</Link>} />
        <StatePanel tone="error" title="Ad exposure could not be loaded." description={exposure.error ?? "No ad exposure response was returned."} action={<button className="secondary-button" type="button" onClick={() => void exposure.reload()}>Retry</button>} />
      </div>
    );
  }

  const data = exposure.data;
  const creative = data.ad.creative;
  const scopeDescription = describeScope(data.scope.type);
  const mappingHref = `/app/mappings?ad=${encodeURIComponent(data.ad.metaAdId)}`;

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="Advertising · scope-aware ad data"
        title={data.ad.name}
        description="Provider ad-level delivery beside deterministic Shopify target relationships. Shared or ambiguous spend stays at ad level instead of being divided between products."
        actions={<><Link className="primary-button" href={mappingHref}>Review mapping</Link><Link className="secondary-button" href={listHref}>Back to ads</Link><button className="secondary-button" type="button" onClick={() => void exposure.reload()}>Refresh</button></>}
      />

      <section className="v1-context-bar">
        <div className="v1-context-main">
          <SourceBadge source="META" />
          <strong>{data.window.current.from} → {data.window.current.to}</strong>
          <span>{data.ad.campaign.name} · {data.ad.adSet.name}</span>
        </div>
        <div className="v1-context-caveat">
          <StatusBadge status={data.ad.effectiveStatus ?? data.ad.configuredStatus ?? "UNKNOWN"} />
          <span>vs {data.window.comparison.from} → {data.window.comparison.to}</span>
        </div>
      </section>

      <section className="v1-kpi-grid">
        <AnalyticsKpi source="META" label="Spend" value={formatMoney(data.current.spend, data.currency)} change={data.change.spend} detail="Provider spend at ad grain" />
        <AnalyticsKpi source="META" label="Provider ROAS" value={formatRatio(data.current.providerRoas)} change={data.change.providerRoas} detail="Provider-attributed purchase value ÷ spend" />
        <AnalyticsKpi source="META" label="CTR" value={formatPercent(data.current.ctr)} change={data.change.ctr} detail={`${formatNumber(data.current.clicks)} clicks · ${formatNumber(data.current.impressions)} impressions`} />
        <AnalyticsKpi source="META" label="Purchases" value={formatNumber(data.current.purchases)} change={data.change.purchases} detail={`${formatMoney(data.current.purchaseValue, data.currency)} provider-attributed value`} />
      </section>

      <div className="v1-overview-grid">
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Shopify mapping</span><h2>Target scope</h2></div><StatusBadge status={data.scope.merchantConfirmed ? "MERCHANT CONFIRMED" : titleCase(data.scope.type)} tone={data.scope.merchantConfirmed ? "good" : "info"} /></div>
          <div className="v1-evidence-list">
            <div><strong>{titleCase(data.scope.type)}</strong><span>{scopeDescription}</span></div>
            <div><strong>{data.scope.merchantConfirmed ? "Merchant-confirmed mapping" : "Deterministic mapping"}</strong><span>{data.scope.merchantConfirmed ? "A merchant-confirmed mapping participates in this scope." : "The current mapping relationship determines the scope used for this view."}</span></div>
            <div><strong>{titleCase(data.scope.attributionPrecision)}</strong><span>Attribution precision controls whether spend may be attached to one product or must remain shared at ad level.</span></div>
            <div><strong>No predictive allocation</strong><span>Metrico never splits shared multi-product or collection spend without provider-level allocation data.</span></div>
          </div>
        </section>

        <aside className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Provider entity context</span><h2>Creative & hierarchy</h2></div><SourceBadge source="META" /></div>
          <div className="v1-provider-row"><span>Campaign</span><div><strong>{data.ad.campaign.name}</strong><span>{data.ad.campaign.metaCampaignId}</span></div></div>
          <div className="v1-provider-row"><span>Ad set</span><div><strong>{data.ad.adSet.name}</strong><span>{data.ad.adSet.metaAdSetId}</span></div></div>
          <div className="v1-provider-row"><span>Creative</span><div><strong>{creative?.title ?? creative?.name ?? "No creative title"}</strong><span>{creative?.metaCreativeId ?? "No creative linked"}</span></div></div>
          <div className="v1-provider-row"><span>Ad ID</span><div><strong>{data.ad.metaAdId}</strong><span>Internal: {data.ad.id}</span></div></div>
        </aside>
      </div>

      {data.limitations.length ? (
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Data availability</span><h2>Limitations that affect interpretation</h2></div><StatusBadge status={`${data.limitations.length} ACTIVE`} tone="warn" /></div>
          <div className="v1-evidence-list">
            {data.limitations.map((limitation) => <div key={limitation.code}><strong>{titleCase(limitation.code)}</strong><span>{limitation.message}</span></div>)}
          </div>
        </section>
      ) : (
        <StatePanel eyebrow="DATA AVAILABILITY" title="No additional scope limitations were returned." description="The current mapping passed the backend checks required for this response." />
      )}

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Shopify targets</span><h2>Product exposure</h2></div><SourceBadge source="MAPPED" /></div>
        {data.targets.products.length ? (
          <div className="table-wrap">
            <table className="v1-analytics-table">
              <thead><tr><th>Product</th><th>Relationship</th><th>Allocated ad spend</th><th>Available</th><th>Incoming</th><th>Observed velocity</th><th>Days cover</th><th /></tr></thead>
              <tbody>{data.targets.products.map((target) => (
                <tr key={target.product.id}>
                  <td><div className="v1-table-primary"><strong>{target.product.title}</strong><span>{target.variants.length ? `${target.variants.length} mapped variant${target.variants.length === 1 ? "" : "s"}` : target.product.shopifyProductId}</span></div></td>
                  <td><StatusBadge status={target.relationship} tone={target.relationship === "DIRECT" ? "good" : "info"} /></td>
                  <td>{target.allocatedAdSpend == null ? "Not allocated" : formatMoney(target.allocatedAdSpend, data.currency)}</td>
                  <td>{target.inventory ? formatNumber(target.inventory.available) : "Unavailable"}</td>
                  <td>{target.inventory ? formatNumber(target.inventory.incoming) : "Unavailable"}</td>
                  <td>{target.recentObservedUnitsPerDay == null ? "Unavailable" : `${target.recentObservedUnitsPerDay.toFixed(2)}/day`}</td>
                  <td>{target.daysCover == null ? "Unavailable" : `${target.daysCover.toFixed(1)} days`}</td>
                  <td><Link className="row-action" href={`/app/products/${target.product.id}`}>Product ↗</Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <StatePanel title="No deterministic Shopify product target is attached to this ad." description="This is expected for store-level, unresolved, or some collection-level exposure. Metrico leaves provider spend unallocated." action={<Link className="primary-button" href={mappingHref}>Set Shopify target</Link>} />}
      </section>

      {data.targets.collections.length ? (
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Current Shopify membership</span><h2>Collection exposure</h2></div><SourceBadge source="MAPPED" /></div>
          <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Collection</th><th>Products</th><th>Members returned</th><th>Mapping</th></tr></thead><tbody>{data.targets.collections.map((collection) => <tr key={collection.id}><td><div className="v1-table-primary"><strong>{collection.title}</strong><span>{collection.handle ?? collection.shopifyCollectionId}</span></div></td><td>{formatNumber(collection.productCount)}</td><td>{formatNumber(collection.membersReturned)}{collection.membersTruncated ? " (bounded)" : ""}</td><td><StatusBadge status={collection.merchantConfirmed ? "MERCHANT CONFIRMED" : collection.source} tone={collection.merchantConfirmed ? "good" : "neutral"} /></td></tr>)}</tbody></table></div>
        </section>
      ) : null}

      <section className="v1-source-footer">
        <div><span>Methodology</span><strong>{data.methodology.sharedExposure.replaceAll("_", " ").toLowerCase()}</strong><small>{data.methodology.inventory.replaceAll("_", " ").toLowerCase()} · prediction: {data.methodology.prediction.toLowerCase()}</small></div>
        <SourceLegend />
      </section>
    </div>
  );
}

function describeScope(scope: AdExposureScopeType) {
  switch (scope) {
    case "PRODUCT": return "The ad maps to one Shopify product target.";
    case "PRODUCT_OPTION": return "The ad maps to a product with option-level target data.";
    case "VARIANT": return "The ad maps to variant-level Shopify target data.";
    case "MULTI_PRODUCT": return "The creative promotes multiple products, so spend remains shared at ad level.";
    case "COLLECTION": return "The ad maps to a Shopify collection using current collection membership.";
    case "STORE": return "The ad targets the storefront rather than a specific Shopify product.";
    default: return "Metrico does not have a deterministic Shopify target for this ad.";
  }
}
