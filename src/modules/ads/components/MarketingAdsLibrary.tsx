"use client";

import Link from "next/link";
import { getUnifiedPaidEntities, unifiedListKey } from "@/modules/analytics/analytics.api";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { adProductLinks, ChannelBadge, MarketingAdMedia, MarketingHeader, MarketingPagination, MarketingSearch, MarketingSourceNote, MarketingState, marketingListRequest, marketingStyles as s, useMarketingScope } from "./MarketingWorkspace";
import { EntityDetails, spend } from "./MarketingCampaigns";

export function MarketingAdsLibrary({ creativeView = false }: { creativeView?: boolean }) {
  const scope = useMarketingScope();
  const storeId = scope.store?.id;
  const linkState = scope.params.get("linkState") === "NEEDS_REVIEW" ? "NEEDS_REVIEW" : "ALL";
  const query = { ...marketingListRequest(scope), campaignId: scope.params.get("campaignId") || undefined, groupId: scope.params.get("groupId") || undefined, linkState } as const;
  const resource = useApiResource(storeId ? `unified-ads:${storeId}:${unifiedListKey(query)}` : null,
    ({ fresh }) => getUnifiedPaidEntities(storeId!, "ads", query, { fresh }));
  if (!scope.store) return null;
  return <div className={`feature-page ${s.page}`}>
    <MarketingHeader scope={scope} title={creativeView ? "Creatives" : "Ads"} description={creativeView ? "Images and videos from your imported ads. Results belong to each ad, not an individual asset." : "Recognize your creatives and compare their results."} refresh={() => void resource.reload()} busy={resource.loading} />
    <MarketingSearch scope={scope} placeholder="Search ads"><select aria-label="Product link filter" value={linkState} onChange={event => scope.update({ linkState: event.target.value })}><option value="ALL">All ads</option><option value="NEEDS_REVIEW">Needs product link</option></select>
      {query.campaignId || query.groupId ? <button type="button" className="secondary-button" onClick={() => scope.update({ campaignId: undefined, groupId: undefined })}>Clear campaign filter</button> : null}
    </MarketingSearch>
    <MarketingState resource={resource} title="Ads" />
    <section className={s.adGrid} aria-label="Ads library">{resource.data?.items.map(item => {
      const links = adProductLinks(item);
      return <article className={s.adCard} key={item.entity.id}>
        <MarketingAdMedia item={item} />
        <div className={s.adBody}>
          <div className={s.adMeta}><ChannelBadge provider={item.entity.account.provider} /><span className={s.note}>{item.entity.effectiveStatus ?? item.entity.status ?? "Status unavailable"}</span></div>
          <h2>{item.entity.name}</h2><p className={s.note}>{item.entity.campaign?.name ?? item.entity.account.name}</p>
          <div className={s.adNumbers}><span><small>Spend</small><strong>{spend(item)}</strong></span><span><small>Reported ROAS</small><strong>{formatRatio(item.current.providerRoas)}</strong></span></div>
          <div className={s.adFoot}>{links[0] ? <ProductIdentity productId={links[0].productId} title={links.length > 1 ? `${links[0].title} +${links.length - 1}` : links[0].title} imageUrl={links[0].imageUrl} /> : <span>{(item.entity.metadata.confirmedTarget as { targetType?: string } | undefined)?.targetType === "LANDING_PAGE" ? "Landing page confirmed" : "Needs ad target"}</span>}<Link className={s.textLink} href={scope.href("/app/ads/product-links", { ad: item.entity.id, search: item.entity.name })}>{links.length ? "Review →" : "Link product →"}</Link></div>
          <EntityDetails item={item} />
        </div>
      </article>;
    })}</section>
    {resource.data && !resource.data.items.length ? <StatePanel title="No ads match this view." description={scope.provider === "GOOGLE_ADS" ? "Performance Max reports at asset-group level. Open its campaign to see those results." : "Try another channel, date range or search. Sync the account if its ads have not been imported yet."} action={<Link className="secondary-button" href={scope.href("/app/ads/campaigns")}>View campaigns</Link>} /> : null}
    {resource.data ? <MarketingPagination data={resource.data.pagination} scope={scope} busy={resource.loading} /> : null}
    <MarketingSourceNote />
  </div>;
}
