"use client";

import { UnknownValue } from "@/shared/design-system";
import Link from "next/link";
import { getUnifiedAdvertisingOverview, getUnifiedDecisions, getUnifiedPaidEntities, unifiedListKey, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { PaidMediaTrend } from "./PaidMediaTrend";
import { MarketingHeader, MarketingState, MarketingSourceNote, MarketingAdMedia, ChannelBadge, channelName, useMarketingScope, marketingStyles as s } from "./MarketingWorkspace";

export function ProviderNeutralAdsScreen() {
  const scope = useMarketingScope();
  const storeId = scope.store?.id;
  const request = scope.request;
  const overview = useApiResource(storeId ? `unified-advertising:${storeId}:${unifiedRangeKey(request)}` : null,
    ({ fresh }) => getUnifiedAdvertisingOverview(storeId!, request, { fresh }));
  const query = { ...request, limit: 3, page: 1 };
  const campaigns = useApiResource(storeId ? `unified-campaigns:${storeId}:${unifiedListKey(query)}` : null,
    ({ fresh }) => getUnifiedPaidEntities(storeId!, "campaigns", query, { fresh }));
  const ads = useApiResource(storeId ? `unified-ads:${storeId}:${unifiedListKey(query)}` : null,
    ({ fresh }) => getUnifiedPaidEntities(storeId!, "ads", query, { fresh }));
  const findings = useApiResource(storeId ? `unified-decisions:${storeId}:${unifiedRangeKey(request)}` : null,
    ({ fresh }) => getUnifiedDecisions(storeId!, request, { fresh }));
  if (!scope.store) return null;
  const data = overview.data;
  const currency = request.currency ?? data?.blendedEconomics.currency ?? scope.store.currencyCode;
  const evidence = data?.providerEvidence.filter(row => row.currency === currency) ?? [];
  const complete = evidence.length > 0 && !data?.blendedEconomics.current.unknownCurrencyAccountIds?.length && evidence.every(row => row.current.evidenceAvailable && row.current.spend !== null);
  const spend = complete ? evidence.reduce((sum, row) => sum + row.current.spend!, 0) : null;
  const conversions = complete && evidence.every(row => row.current.providerConversions !== null) ? evidence.reduce((sum, row) => sum + row.current.providerConversions!, 0) : null;
  const value = complete && evidence.every(row => row.current.providerConversionValue !== null) ? evidence.reduce((sum, row) => sum + row.current.providerConversionValue!, 0) : null;
  const activeFindings = findings.data?.recommendations.filter(item => item.lifecycleState === "OPEN" || item.lifecycleState === "REVIEWED").slice(0, 2) ?? [];
  function refresh() { void overview.reload(); void campaigns.reload(); void ads.reload(); void findings.reload(); }
  return <div className={`feature-page ${s.page}`}>
    <MarketingHeader scope={scope} title="Your marketing at a glance" description="See what is running and what needs your attention." refresh={refresh} busy={overview.loading} />
    <MarketingState resource={overview} title="Marketing performance" />
    {data ? <>
      <section className={s.metrics} aria-label="Marketing performance summary">
        <div><span>Ad spend · {currency}</span><strong>{spend === null ? "Unavailable" : formatMoney(spend, currency)}</strong><small>{channelName(scope.provider)}</small></div>
        <div><span>Reported conversions</span><strong>{conversions === null ? "Unavailable" : formatNumber(conversions)}</strong><small>Channel attribution can overlap</small></div>
        <div><span>Reported ROAS</span><strong>{formatRatio(spend && value !== null ? value / spend : null)}</strong><small>{currency} reporting only</small></div>
      </section>
      <MarketingSourceNote />
      <div className={s.overview}>
        <section className={s.panel} aria-label="Campaigns at a glance">
          <div className={s.panelHeading}><h2>Campaigns</h2><Link className={s.textLink} href={scope.href("/app/ads/campaigns")}>View all campaigns →</Link></div>
          <MarketingState resource={campaigns} title="Campaigns" />
          {campaigns.data?.items.map(item => <Link key={item.entity.id} className={s.campaignRow} href={scope.href("/app/ads/campaigns", { campaignId: item.entity.id })}>
            <div className={s.campaignIdentity}><strong>{item.entity.name}</strong><ChannelBadge provider={item.entity.account.provider} /></div>
            <div className={s.number}><strong>{item.currency && item.current.spend !== null ? formatMoney(item.current.spend, item.currency) : "Unavailable"}</strong><small>Spend</small></div>
            <div className={s.number}><strong>{formatRatio(item.current.providerRoas)}</strong><small>Reported ROAS</small></div><span aria-hidden="true">→</span>
          </Link>)}
          {campaigns.data && !campaigns.data.items.length ? <StatePanel title="No campaigns in this view." description="Try another channel or reporting period. You can also explore Demo Data above." /> : null}
        </section>
        <aside className={`${s.panel} ${s.attention}`} aria-label="Worth a look">
          <h2>Worth a look</h2><MarketingState resource={findings} title="Findings" />
          {activeFindings.map(item => <div className={s.attentionItem} key={item.occurrenceKey}><h3>{item.title}</h3><p>{item.decisionMessage}</p><Link className={s.textLink} href={scope.href("/app/intelligence")}>Review finding →</Link></div>)}
          {findings.data && !activeFindings.length ? <p className={s.note}>No active findings for these channels and dates.</p> : null}
          <Link className="secondary-button" href={scope.href("/app/ads/product-links", { linkState: "NEEDS_REVIEW" })}>Review product links →</Link>
          <h3>Your ads, at a glance</h3><MarketingState resource={ads} title="Ads" />
          <div className={s.miniAds}>{ads.data?.items.map(item => <Link key={item.entity.id} title={item.entity.name} href={scope.href("/app/ads/ads", { search: item.entity.name })}><MarketingAdMedia item={item} compact /></Link>)}</div>
          <Link className={s.textLink} href={scope.href("/app/ads/ads")}>Open ads library →</Link>
        </aside>
      </div>
      <PaidMediaTrend storeId={storeId!} provider={scope.provider} accountId={request.accountId} currency={request.currency} currencies={[...new Set(data.providerEvidence.map(row => row.currency).filter((code): code is string => Boolean(code)))]} range={scope.period.range} />
      <details className={s.advanced}><summary>Channel breakdown and data details</summary><div>
        <p className={s.note}>Currencies stay separate. Missing observations stay unavailable.</p>
        <div className={s.tableWrap}><table className={s.table}><thead><tr><th>Channel</th><th>Currency</th><th>Spend</th><th>Conversions</th><th>Reported ROAS</th></tr></thead><tbody>{data.providerEvidence.map((row, index) => <tr key={`${row.provider}:${row.currency}:${index}`}><td>{channelName(row.provider)}</td><td>{row.currency ?? <UnknownValue />}</td><td>{row.currency && row.current.spend !== null ? formatMoney(row.current.spend, row.currency) : "Unavailable"}</td><td>{row.current.providerConversions === null ? "Unavailable" : formatNumber(row.current.providerConversions)}</td><td>{formatRatio(row.current.providerRoas)}</td></tr>)}</tbody></table></div>
        {data.dataQuality.items.filter(item => item.status !== "HEALTHY").map((item, index) => <p key={`${item.code}:${index}`} className={s.note}>{item.message}</p>)}
        <Link href={scope.href("/app/settings/data-quality")}>View data availability →</Link>
      </div></details>
    </> : null}
  </div>;
}
