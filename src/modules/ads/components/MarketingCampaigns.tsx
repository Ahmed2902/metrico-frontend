"use client";

import { useState } from "react";
import { getUnifiedPaidEntities, unifiedListKey } from "@/modules/analytics/analytics.api";
import type { UnifiedPaidEntityItem } from "@/modules/analytics/unified-analytics.types";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { ChannelBadge, MarketingAdMedia, MarketingHeader, MarketingPagination, MarketingSearch, MarketingSourceNote, MarketingState, marketingListRequest, marketingStyles as s, useMarketingScope, type MarketingScope } from "./MarketingWorkspace";

export function MarketingCampaigns() {
  const scope = useMarketingScope();
  const storeId = scope.store?.id;
  const query = marketingListRequest(scope);
  const resource = useApiResource(storeId ? `unified-campaigns:${storeId}:${unifiedListKey(query)}` : null,
    ({ fresh }) => getUnifiedPaidEntities(storeId!, "campaigns", query, { fresh }));
  const selectedId = scope.params.get("campaignId");
  const selected = resource.data?.items.find(item => item.entity.id === selectedId) ?? (!selectedId ? resource.data?.items[0] : null);
  if (!scope.store) return null;
  return <div className={`feature-page ${s.page}`}>
    <MarketingHeader scope={scope} title="Campaigns" description="Open a campaign to explore its ad groups and ads." refresh={() => void resource.reload()} busy={resource.loading} />
    <MarketingSearch scope={scope} placeholder="Search campaigns" />
    <MarketingState resource={resource} title="Campaigns" />
    <div className={s.split}>
      <section className={s.panel} aria-label="Campaign list">
        <div className={s.panelHeading}><h2>Your campaigns</h2><span className={s.note}>{resource.data?.pagination.total ?? "—"} campaigns</span></div>
        {resource.data?.items.map(item => <button key={item.entity.id} type="button" className={`${s.campaignRow} ${selected?.entity.id === item.entity.id ? s.selectedRow : ""}`} aria-pressed={selected?.entity.id === item.entity.id} onClick={() => scope.update({ campaignId: item.entity.id, groupId: undefined })}>
          <span className={s.campaignIdentity}><strong>{item.entity.name}</strong><small>{item.entity.effectiveStatus ?? item.entity.status ?? "Status unavailable"} · {item.entity.account.name}</small><ChannelBadge provider={item.entity.account.provider} /></span>
          <span className={s.number}><strong>{spend(item)}</strong><small>Spend</small></span>
          <span className={s.number}><strong>{formatRatio(item.current.providerRoas)}</strong><small>Reported ROAS</small></span><span aria-hidden="true">→</span>
        </button>)}
        {resource.data && !resource.data.items.length ? <StatePanel title="No campaigns match this view." description="Try another channel, period or search." /> : null}
      </section>
      {selected ? <CampaignDetail key={`${scope.mode}:${selected.entity.id}:${unifiedListKey(query)}`} item={selected} scope={scope} /> : selectedId && resource.data ? <StatePanel title="This campaign is not on this page." description="Choose a campaign from the current list, or clear the search." /> : null}
    </div>
    {resource.data ? <MarketingPagination data={resource.data.pagination} scope={scope} busy={resource.loading} /> : null}
    <MarketingSourceNote />
  </div>;
}

function CampaignDetail({ item, scope }: { item: UnifiedPaidEntityItem; scope: MarketingScope }) {
  const [page, limit] = [Number(scope.params.get("groupPage")) || 1, 10];
  const query = { ...scope.request, campaignId: item.entity.id, page, limit };
  const groups = useApiResource(`unified-groups:${scope.store!.id}:${unifiedListKey(query)}`,
    ({ fresh }) => getUnifiedPaidEntities(scope.store!.id, "groups", query, { fresh }));
  return <aside className={s.detail} aria-label="Selected campaign">
    <div className={s.detailHeader}><p className={s.note}>Campaign / {item.entity.account.name}</p><h2>{item.entity.name}</h2><ChannelBadge provider={item.entity.account.provider} /></div>
    <div className={s.detailMetrics}><span><strong>{spend(item)}</strong><small>Spend</small></span><span><strong>{item.current.providerConversions === null ? "Unavailable" : formatNumber(item.current.providerConversions)}</strong><small>Reported conversions</small></span><span><strong>{formatRatio(item.current.providerRoas)}</strong><small>Reported ROAS</small></span></div>
    <h3>Ad groups</h3><MarketingState resource={groups} title="Ad groups" />
    {groups.data?.items.map(group => <GroupAds key={`${group.entity.id}:${scope.period.range.from}:${scope.period.range.to}:${scope.provider}:${scope.request.accountId}:${scope.request.currency}`} group={group} scope={scope} />)}
    {groups.data && !groups.data.items.length ? <StatePanel title="No ad groups are available yet." description="Sync this channel to load its campaign structure." /> : null}
    {groups.data && groups.data.pagination.totalPages > 1 ? <div className={s.pagination}><button className="secondary-button" disabled={page <= 1} onClick={() => scope.update({ groupPage: String(page - 1) })}>Previous groups</button><button className="secondary-button" disabled={page >= groups.data.pagination.totalPages} onClick={() => scope.update({ groupPage: String(page + 1) })}>Next groups</button></div> : null}
    <EntityDetails item={item} />
  </aside>;
}

function GroupAds({ group, scope }: { group: UnifiedPaidEntityItem; scope: MarketingScope }) {
  const [page, setPage] = useState(1);
  const query = { ...scope.request, campaignId: group.entity.campaign?.id, groupId: group.entity.id, page, limit: 12 };
  const ads = useApiResource(`unified-ads:${scope.store!.id}:${unifiedListKey(query)}`,
    ({ fresh }) => getUnifiedPaidEntities(scope.store!.id, "ads", query, { fresh }));
  return <section className={s.group}>
    <h3>{group.entity.name} <span className={s.note}> · {group.entity.metadata.groupKind === "ASSET_GROUP" ? "Asset group" : group.entity.account.provider === "META" ? "Ad set" : "Ad group"}</span></h3>
    <MarketingState resource={ads} title="Ads" />
    {ads.data?.items.map(ad => <article key={ad.entity.id} className={s.adRow}><MarketingAdMedia item={ad} compact /><div><strong>{ad.entity.name}</strong><small>{spend(ad)} spent · {formatRatio(ad.current.providerRoas)} ROAS</small><EntityDetails item={ad} /></div></article>)}
    {ads.data && !ads.data.items.length ? <p className={s.note}>No individual ads were imported for this group.</p> : null}
    {ads.data && ads.data.pagination.totalPages > 1 ? <div className={s.pagination}><span>Ads · page {page} of {ads.data.pagination.totalPages}</span><div><button className="secondary-button" disabled={page <= 1 || ads.loading} onClick={() => setPage(value => value - 1)}>Previous ads</button><button className="secondary-button" disabled={page >= ads.data.pagination.totalPages || ads.loading} onClick={() => setPage(value => value + 1)}>Next ads</button></div></div> : null}
  </section>;
}

export function EntityDetails({ item }: { item: UnifiedPaidEntityItem }) {
  return <section className={s.advanced}><h3>Ad results</h3><div><dl>
    <dt>Impressions</dt><dd>{item.current.impressions === null ? "Unavailable" : formatNumber(item.current.impressions)}</dd>
    <dt>Clicks</dt><dd>{item.current.clicks === null ? "Unavailable" : formatNumber(item.current.clicks)}</dd>
    <dt>Reported conversions</dt><dd>{item.current.providerConversions == null ? "Unavailable" : formatNumber(item.current.providerConversions)}</dd>
    <dt>Reported conversion value</dt><dd>{item.currency && item.current.providerConversionValue != null ? formatMoney(item.current.providerConversionValue, item.currency) : "Unavailable"}</dd>
    <dt>Channel ID</dt><dd>{item.entity.providerEntityId}</dd>
    <dt>Account</dt><dd>{item.entity.account.name}</dd>
  </dl>{item.intelligence.signals.map(signal => <p className={s.note} key={signal.code}>{signal.conclusion}</p>)}{item.intelligence.limitations.length ? <p className={s.note}>{item.intelligence.limitations.join(" · ")}</p> : null}</div></section>;
}
export function spend(item: UnifiedPaidEntityItem) { return item.currency && item.current.spend !== null ? formatMoney(item.current.spend, item.currency) : "Unavailable"; }
