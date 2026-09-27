"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { advertisingProviderFromQuery } from "@/modules/ads/components/AdvertisingProviderScope";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getUnifiedProductAdsDetail, unifiedRangeKey } from "../analytics.api";
import { formatChange, formatPercent } from "../analytics.formatters";

export function ProductAdsDetailScreen({ productId }: { productId: string }) {
  const searchParams = useSearchParams();
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  const accountId = searchParams.get("accountId") ?? undefined;
  const currency = searchParams.get("currency")?.toUpperCase() || undefined;
  const from = dateParam(searchParams.get("from"));
  const to = dateParam(searchParams.get("to"));
  const days = numberParam(searchParams.get("days"));
  const range = from && to ? { from, to, days } : { days: days ?? 30 };
  const request = { ...range, provider, accountId, currency };
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const resource = useApiResource(
    storeId ? `unified-product-ads-detail:${storeId}:${productId}:${unifiedRangeKey(request)}` : null,
    ({ fresh }) => getUnifiedProductAdsDetail(storeId!, productId, request, { fresh }),
  );

  if (!store) return null;
  const data = resource.data;
  const backQuery = searchParams.toString();

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Intelligence · Product × Ads"
        title={data?.product.title ?? "Product evidence"}
        description="Exact canonical paid-media evidence across providers beside Shopify product economics. Provider attribution, commerce truth and deterministic contribution remain separate."
        actions={<><Link className="secondary-button" href={`/app/intelligence/product-ads${backQuery ? `?${backQuery}` : ""}`}>Back to Product × Ads</Link><button className="secondary-button" type="button" onClick={() => void resource.reload()}>Refresh</button></>}
      />

      {resource.loading && !data ? <StatePanel title="Loading unified product evidence…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Product evidence could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="MAPPED" /><strong>{mappingLabel(data.mapping)}</strong><span>{data.mapping.limitations.includes("NO_SELECTED_ADVERTISING_ACCOUNT") ? "Paid-media mapping unavailable" : mappingDetail(data.mapping)}</span></div>
            <div className="v1-context-caveat"><span>Window</span><strong>{data.window.current.from} → {data.window.current.to}</strong></div>
          </section>

          <section className="v1-hierarchy-summary">
            <Metric label="Shopify revenue" value={nullableMoney(data.current.commerce.netProductRevenue, data.currency)} change={data.change.commerce.netProductRevenue} />
            <Metric label="Exact mapped spend" value={nullableMoney(data.current.advertising.spend, data.currency)} change={data.change.advertising.spend} />
            <Metric label="Contribution before ads" value={nullableMoney(data.current.commerce.contributionBeforeAds, data.currency)} change={data.change.commerce.contributionBeforeAds} />
            <Metric label="Contribution after ads" value={nullableMoney(data.current.intelligence.contributionAfterAds, data.currency)} change={data.change.contributionAfterAds} />
          </section>

          {data.current.intelligence.limitations.length ? <StatePanel tone="warning" eyebrow="LIMITATIONS" title="Some direct product conclusions are constrained." description={data.current.intelligence.limitations.map(titleCase).join(" · ")} /> : null}
          {data.summary.limitations.length ? <StatePanel eyebrow="TOTAL ALLOCATION" title="Shared, ambiguous and unsupported product allocation remains separate." description={data.summary.limitations.join(" · ")} /> : null}

          <div className="v1-overview-grid">
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Shopify truth</span><h2>Commerce economics</h2></div><SourceBadge source="SHOPIFY" /></div>
              <div className="provider-stat-grid">
                <Stat label="Net units" value={nullableNumber(data.current.commerce.netUnits)} />
                <Stat label="Net product revenue" value={nullableMoney(data.current.commerce.netProductRevenue, data.currency)} />
                <Stat label="Cost coverage" value={typeof data.current.commerce.costCoverage === "number" ? formatPercent(data.current.commerce.costCoverage) : "Unavailable"} />
                <Stat label="Contribution before ads" value={nullableMoney(data.current.commerce.contributionBeforeAds, data.currency)} />
              </div>
            </section>

            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Provider-reported attribution</span><h2>Exact paid evidence</h2></div><StatusBadge status={data.current.advertising.evidenceAvailable ? "AVAILABLE" : "UNAVAILABLE"} tone={data.current.advertising.evidenceAvailable ? "good" : "neutral"} /></div>
              <div className="provider-stat-grid">
                <Stat label="Spend" value={nullableMoney(data.current.advertising.spend, data.currency)} />
                <Stat label="Impressions" value={nullableNumber(data.current.advertising.impressions)} />
                <Stat label="Clicks" value={nullableNumber(data.current.advertising.clicks)} />
                <Stat label="Provider conversions" value={nullableNumber(data.current.advertising.providerConversions)} />
                <Stat label="Provider-attributed value" value={nullableMoney(data.current.advertising.providerConversionValue, data.currency)} />
              </div>
              <p className="data-footnote compact">{data.current.advertising.evidenceAvailable ? "Provider conversion value is attribution evidence. It is not relabeled or summed as Shopify revenue." : "Paid-media evidence is unavailable for this product and scope. Missing evidence is not presented as zero."}</p>
            </section>
          </div>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar"><div><span>Provider split</span><h2>Exact mapped spend by provider</h2></div></div>
            {data.current.advertising.byProvider.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Provider</th><th>Spend</th><th>Impressions</th><th>Clicks</th><th>Conversions</th><th>Attributed value</th></tr></thead><tbody>{data.current.advertising.byProvider.map((entry) => <tr key={entry.provider}><td><strong>{providerLabel(entry.provider)}</strong></td><td>{formatMoney(entry.spend, data.currency)}</td><td>{formatNumber(entry.impressions)}</td><td>{formatNumber(entry.clicks)}</td><td>{nullableNumber(entry.providerConversions)}</td><td>{nullableMoney(entry.providerConversionValue, data.currency)}</td></tr>)}</tbody></table></div> : <StatePanel title={data.current.advertising.evidenceAvailable ? "No exact provider spend is available for this product." : "Paid-media evidence is unavailable for this product."} description={data.current.advertising.evidenceAvailable ? "Shared, ambiguous or unmapped provider spend is intentionally not allocated here." : "Shopify commerce can still be authoritative without a selected advertising account. Stride does not fabricate provider spend or mappings."} />}
          </section>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar"><div><span>Canonical mapping evidence</span><h2>Exact / shared / ambiguous evidence</h2></div><StatusBadge status={data.mapping.merchantConfirmed ? "MERCHANT CONFIRMED" : data.mapping.limitations.includes("NO_SELECTED_ADVERTISING_ACCOUNT") ? "UNAVAILABLE" : data.mapping.exactMappedAdCount ? "EXACT MAPPED" : "NOT EXACTLY MAPPED"} tone={data.mapping.merchantConfirmed || data.mapping.exactMappedAdCount ? "good" : "neutral"} /></div>
            {data.mapping.evidence.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Provider</th><th>Ad</th><th>Campaign / group</th><th>Type</th><th>Source</th><th>Confirmation</th></tr></thead><tbody>{data.mapping.evidence.map((mapping, index) => <tr key={`${mapping.ad.id}:${mapping.source}:${index}`}><td>{providerLabel(mapping.provider)}</td><td><div className="v1-table-primary"><strong>{mapping.ad.name}</strong><span>{mapping.ad.providerEntityId}</span></div></td><td><div className="v1-table-primary"><strong>{mapping.campaign?.name ?? "—"}</strong><span>{mapping.group ? `${groupLabel(mapping.provider, mapping.group.kind)} · ${mapping.group.name}` : "No group"}</span></div></td><td>{titleCase(mapping.mappingType)}</td><td>{titleCase(mapping.source)}</td><td><StatusBadge status={mapping.merchantConfirmed ? "CONFIRMED" : "AUTOMATIC"} tone={mapping.merchantConfirmed ? "good" : "neutral"} /></td></tr>)}</tbody></table></div> : <StatePanel title={data.mapping.limitations.includes("NO_SELECTED_ADVERTISING_ACCOUNT") ? "Paid-media mapping evidence is unavailable." : "No canonical mapping evidence was returned."} description={data.mapping.limitations.includes("NO_SELECTED_ADVERTISING_ACCOUNT") ? "No selected advertising account is available for this scope. Shopify product evidence remains valid without inventing a provider or mapping." : "Historical provider data can exist without defensible product allocation; Stride keeps that spend out of direct product economics."} />}
          </section>

          <div className="v1-overview-grid">
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Stride Pixel</span><h2>Observed storefront evidence</h2></div><StatusBadge status={data.current.storefront.available ? "OBSERVED" : "UNAVAILABLE"} tone={data.current.storefront.available ? "good" : "neutral"} /></div>
              {data.current.storefront.available && data.current.storefront.metrics ? <div className="provider-stat-grid">{Object.entries(data.current.storefront.metrics).slice(0, 8).map(([key, value]) => <Stat key={key} label={storefrontMetricLabel(key)} value={storefrontMetricValue(key, value)} />)}</div> : <StatePanel title="Pixel product evidence is unavailable." description="Product economics still use Shopify and canonical paid-media evidence; missing Pixel observations are not replaced with zero." />}
            </section>

            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Inventory</span><h2>Trusted inventory context</h2></div><StatusBadge status={data.current.inventory.state} tone={data.current.inventory.state === "HEALTHY" ? "good" : data.current.inventory.state === "UNAVAILABLE" ? "neutral" : "warn"} /></div>
              <div className="provider-stat-grid"><Stat label="Available" value={nullableNumber(data.current.inventory.available)} /><Stat label="Units / day" value={data.current.inventory.unitsPerDay == null ? "Unavailable" : data.current.inventory.unitsPerDay.toFixed(2)} /><Stat label="Days cover" value={data.current.inventory.daysCover == null ? "Unavailable" : data.current.inventory.daysCover.toFixed(1)} /><Stat label="Pressure" value={titleCase(data.current.intelligence.inventoryPressure)} /></div>
            </section>
          </div>

          <section className="v1-source-footer">
            <div><span>Derived metric</span><strong>Contribution after ads is not net profit.</strong><small>{data.methodology.contributionAfterAds}</small></div>
            <div className="flex flex-wrap gap-2"><SourceBadge source="SHOPIFY" /><SourceBadge source="MAPPED" /></div>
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

function nullableMoney(value: number | null, currency: string) {
  return value == null ? "Unavailable" : formatMoney(value, currency);
}

function nullableNumber(value: number | null) {
  return value == null ? "Unavailable" : formatNumber(value);
}

function storefrontMetricLabel(key: string) {
  return titleCase(key.replace(/([a-z0-9])([A-Z])/g, "$1_$2"));
}

function storefrontMetricValue(key: string, value: unknown) {
  if (typeof value !== "number") return "Unavailable";
  return key.toLowerCase().includes("rate") ? formatPercent(value) : formatNumber(value);
}

function providerLabel(provider: string) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}

function groupLabel(provider: string, kind: string) {
  if (provider === "META" || kind === "AD_SET") return "Ad Set";
  if (provider === "GOOGLE_ADS" && kind === "ASSET_GROUP") return "Asset Group";
  return "Ad Group";
}

function mappingLabel(mapping: { merchantConfirmed: boolean; exactMappedAdCount: number; limitations: string[] }) {
  if (mapping.merchantConfirmed) return "Merchant-confirmed exact mapping";
  if (mapping.limitations.includes("NO_SELECTED_ADVERTISING_ACCOUNT")) return "Paid-media mapping unavailable";
  if (mapping.exactMappedAdCount === 0) return "No exact mapping";
  return `Exact mapping · ${mapping.exactMappedAdCount} ad${mapping.exactMappedAdCount === 1 ? "" : "s"}`;
}

function mappingDetail(mapping: { merchantConfirmed: boolean; exactMappedAdCount: number; evidence: Array<{ source: string }> }) {
  const count = `${formatNumber(mapping.exactMappedAdCount)} exact mapped ad${mapping.exactMappedAdCount === 1 ? "" : "s"}`;
  if (mapping.merchantConfirmed) return `${count} · merchant confirmed`;
  const source = mapping.evidence[0]?.source;
  return source ? `${count} · ${titleCase(source)}` : count;
}

function dateParam(value: string | null) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

function numberParam(value: string | null) {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 365 ? parsed : undefined;
}
