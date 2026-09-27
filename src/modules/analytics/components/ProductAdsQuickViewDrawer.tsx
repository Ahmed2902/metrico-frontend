"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getProductAnalyticsDetail, getUnifiedDecisions, getUnifiedProductAdsDetail, unifiedRangeKey } from "../analytics.api";
import type { AnalyticsRange } from "../analytics.types";
import type { UnifiedAdvertisingProvider } from "../unified-analytics.types";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

type Props = {
  productId: string | null;
  range: AnalyticsRange;
  provider: UnifiedAdvertisingProvider;
  accountId?: string;
  currency?: string;
  onClose(): void;
};

export function ProductAdsQuickViewDrawer({ productId, range, provider, accountId, currency, onClose }: Props) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const request = { ...range, provider, accountId, currency };
  const rangeKey = unifiedRangeKey(request);
  const ads = useApiResource(
    storeId && productId ? `unified-product-ads-quick:${storeId}:${productId}:${rangeKey}` : null,
    () => getUnifiedProductAdsDetail(storeId!, productId!, request),
  );
  const product = useApiResource(
    storeId && productId ? `product-ads-product:${storeId}:${productId}:${rangeKey}` : null,
    () => getProductAnalyticsDetail(storeId!, productId!, range),
  );
  const intelligence = useApiResource(
    storeId && productId ? `unified-decisions:${storeId}:${rangeKey}` : null,
    () => getUnifiedDecisions(storeId!, request),
  );

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!productId) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    const focusDialog = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)]
        .filter((element) => !element.hasAttribute("disabled") && element.tabIndex !== -1);
      if (!focusable.length) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = focusable[0]!;
      const last = focusable.at(-1)!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusDialog);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [productId]);

  const decisions = useMemo(() => (intelligence.data?.recommendations ?? [])
    .filter((item) => item.entityType === "PRODUCT" && item.entityId === productId && (item.lifecycleState === "OPEN" || item.lifecycleState === "REVIEWED"))
    .slice(0, 4), [intelligence.data?.recommendations, productId]);

  if (!productId || !store) return null;
  const data = ads.data;
  const productData = product.data;
  const title = data?.product.title ?? productData?.product.title ?? "Product details";
  const periodLabel = data ? `${data.window.current.from} → ${data.window.current.to}` : "Selected period";
  const detailHref = productAdsDetailHref(productId, range, provider, accountId, currency);
  const decisionsHref = decisionsScopeHref(range, provider, accountId, currency);
  const paidScopeUnavailable = data?.mapping.limitations.includes("NO_SELECTED_ADVERTISING_ACCOUNT") ?? false;

  return (
    <>
      <button className="stride-detail-drawer-backdrop" type="button" aria-label="Close Product Ads details" onClick={onClose} />
      <aside className="stride-detail-drawer" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="product-ads-quick-title" tabIndex={-1}>
        <header className="stride-detail-drawer-header">
          <div>
            <span className="drawer-eyebrow">Product × Ads</span>
            <h2 id="product-ads-quick-title">{title}</h2>
            <p>Shopify economics, exact provider mappings, Pixel observation, inventory context and deterministic decisions.</p>
          </div>
          <button ref={closeButtonRef} className="drawer-close-button" type="button" onClick={onClose} aria-label="Close Product Ads details">×</button>
        </header>

        <div className="stride-detail-drawer-body">
          {ads.loading && !data ? <StatePanel title="Loading unified product evidence…" /> : null}
          {ads.error ? <StatePanel tone="error" title="Product × Ads details could not be loaded." description={ads.error} action={<button className="secondary-button" type="button" onClick={() => void ads.reload()}>Retry</button>} /> : null}

          {data ? (
            <>
              <section className="drawer-product-heading">
                <div className="drawer-product-avatar">{data.product.title.slice(0, 1).toUpperCase()}</div>
                <div>
                  <div className="flex flex-wrap items-center gap-2"><strong>{data.product.title}</strong><StatusBadge status={mappingStatus(data.mapping)} tone={mappingTone(data.mapping)} /></div>
                  <span>{paidScopeUnavailable ? "Paid-media mapping unavailable" : mappingDetail(data.mapping)}</span>
                </div>
              </section>

              <section className="drawer-kpi-grid">
                <DrawerKpi label="Shopify revenue" value={nullableMoney(data.current.commerce.netProductRevenue, data.currency)} detail={data.current.commerce.netUnits == null ? "Units unavailable" : `${formatNumber(data.current.commerce.netUnits)} net units`} />
                <DrawerKpi label="Exact mapped spend" value={nullableMoney(data.current.advertising.spend, data.currency)} detail={data.current.advertising.clicks == null ? "Clicks unavailable" : `${formatNumber(data.current.advertising.clicks)} provider clicks`} />
                <DrawerKpi label="Providers" value={data.current.advertising.evidenceAvailable ? String(data.current.advertising.byProvider.length) : "Unavailable"} detail={data.current.advertising.evidenceAvailable ? data.current.advertising.byProvider.map((entry) => providerLabel(entry.provider)).join(", ") || "No exact provider spend" : "Paid-media evidence unavailable"} />
                <DrawerKpi label="Contribution after ads" value={nullableMoney(data.current.intelligence.contributionAfterAds, data.currency)} detail="Shopify contribution before ads minus exact mapped same-currency spend" />
              </section>

              {data.current.intelligence.limitations.length ? <StatePanel tone="warning" eyebrow="LIMITATIONS" title="Some product conclusions are constrained." description={data.current.intelligence.limitations.map(titleCase).join(" · ")} /> : null}

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Paid-media split</span><h3>Exact mapped spend by provider</h3></div><small>{periodLabel}</small></div>
                {data.current.advertising.byProvider.length ? <div className="drawer-mapped-list">{data.current.advertising.byProvider.map((entry) => <article className="drawer-mapped-row" key={entry.provider}><div><strong>{providerLabel(entry.provider)}</strong><span>{formatNumber(entry.impressions)} impressions · {formatNumber(entry.clicks)} clicks</span></div><div><strong>{formatMoney(entry.spend, data.currency)}</strong><span>{entry.providerConversionValue == null ? "Attributed value unavailable" : `${formatMoney(entry.providerConversionValue, data.currency)} provider-attributed value`}</span></div></article>)}</div> : <p className="drawer-muted-copy">{data.current.advertising.evidenceAvailable ? "No exact mapped provider spend is available for this product and scope." : "Paid-media evidence is unavailable for this product and scope. Shopify evidence remains valid without inventing provider spend."}</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Mapping evidence</span><h3>Canonical product allocation</h3></div><small>{paidScopeUnavailable ? "Unavailable" : `${formatNumber(data.mapping.evidence.length)} evidence rows`}</small></div>
                {data.mapping.evidence.length ? <div className="drawer-mapped-list">{data.mapping.evidence.slice(0, 8).map((mapping, index) => <article className="drawer-mapped-row" key={`${mapping.ad.id}:${mapping.source}:${index}`}><div><strong>{mapping.ad.name}</strong><span>{providerLabel(mapping.provider)} · {titleCase(mapping.mappingType)} · {mapping.group?.kind ? titleCase(mapping.group.kind) : "No group"}</span></div><div><strong>{mapping.merchantConfirmed ? "Merchant confirmed" : titleCase(mapping.source)}</strong><span>{mapping.merchantConfirmed ? titleCase(mapping.source) : "Automatic mapping evidence"}</span></div></article>)}</div> : <p className="drawer-muted-copy">{paidScopeUnavailable ? "Paid-media mapping evidence is unavailable because no advertising account is selected for this scope." : "No exact canonical mapping evidence was returned. Shared or ambiguous exposure remains outside direct product economics."}</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Storefront & inventory</span><h3>Observed context</h3></div></div>
                <div className="drawer-kpi-grid">
                  <DrawerKpi label="Pixel" value={data.current.storefront.available ? "Observed" : "Unavailable"} detail={data.current.storefront.available ? "First-party observation, not causal proof" : "No usable storefront evidence"} />
                  <DrawerKpi label="Inventory" value={titleCase(data.current.inventory.state)} detail={data.current.inventory.available == null ? "Availability unavailable" : `${formatNumber(data.current.inventory.available)} available`} />
                  <DrawerKpi label="Days cover" value={data.current.inventory.daysCover == null ? "Unavailable" : data.current.inventory.daysCover.toFixed(1)} detail="Uses trusted inventory only" />
                  <DrawerKpi label="Decision inputs" value={data.current.intelligence.limitations.length ? "Limited" : "Available"} detail={data.current.intelligence.limitations.length ? `${data.current.intelligence.limitations.length} active limitation${data.current.intelligence.limitations.length === 1 ? "" : "s"}` : periodLabel} />
                </div>
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Sales trend</span><h3>Shopify net product revenue</h3></div><small>{periodLabel}</small></div>
                {productData?.daily.length ? <SimpleLineChart labels={productData.daily.map((point) => point.date)} series={[{ key: "revenue", label: "Net revenue", values: productData.daily.map((point) => point.netProductRevenue), tone: "commerce" }]} yLabel={productData.currency} /> : <p className="drawer-muted-copy">{product.loading ? "Loading product trend…" : "No daily Shopify product revenue was returned for this period."}</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Decisions</span><h3>What needs action</h3></div><Link className="text-action" href={decisionsHref}>All decisions →</Link></div>
                {intelligence.error ? <StatePanel tone="error" title="Product decisions could not be loaded." description={intelligence.error} /> : decisions.length ? <div className="v3-attention-list">{decisions.map((item) => <Link className="v3-attention-row" href={decisionsHref} key={item.occurrenceKey}><span>{titleCase(item.category)}</span><div><strong>{item.title}</strong><small>{item.decisionMessage ?? item.suggestedAction}</small></div><StatusBadge status={item.decisionAction} tone={item.severity === "HIGH" || item.severity === "CRITICAL" ? "danger" : item.severity === "MEDIUM" ? "warn" : "neutral"} /></Link>)}</div> : <p className="drawer-muted-copy">{intelligence.loading ? "Checking current decisions…" : "No current product-specific decision is open for this product."}</p>}
              </section>

              <div className="drawer-footer-actions">
                <Link className="secondary-button" href={`/app/products/${productId}`}>Open product</Link>
                <Link className="primary-button" href={detailHref}>Open full Product × Ads</Link>
              </div>
            </>
          ) : null}
        </div>
      </aside>
    </>
  );
}

function DrawerKpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="drawer-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function nullableMoney(value: number | null, currency: string) {
  return value == null ? "Unavailable" : formatMoney(value, currency);
}

function providerLabel(provider: string) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}

function mappingStatus(mapping: { merchantConfirmed: boolean; exactMappedAdCount: number; limitations?: string[] }) {
  if (mapping.limitations?.includes("NO_SELECTED_ADVERTISING_ACCOUNT")) return "UNAVAILABLE";
  if (mapping.merchantConfirmed) return "CONFIRMED";
  if (mapping.exactMappedAdCount > 0) return "EXACT MAPPED";
  return "NOT EXACTLY MAPPED";
}

function mappingTone(mapping: { merchantConfirmed: boolean; exactMappedAdCount: number; limitations?: string[] }) {
  if (mapping.limitations?.includes("NO_SELECTED_ADVERTISING_ACCOUNT")) return "neutral" as const;
  return mapping.merchantConfirmed || mapping.exactMappedAdCount > 0 ? "good" as const : "neutral" as const;
}

function mappingDetail(mapping: { merchantConfirmed: boolean; exactMappedAdCount: number; evidence: Array<{ source: string }> }) {
  const count = `${formatNumber(mapping.exactMappedAdCount)} exact mapped ad${mapping.exactMappedAdCount === 1 ? "" : "s"}`;
  if (mapping.merchantConfirmed) return `${count} · merchant confirmed`;
  const source = mapping.evidence[0]?.source;
  return source ? `${count} · ${titleCase(source)}` : count;
}

function productAdsDetailHref(productId: string, range: AnalyticsRange, provider: UnifiedAdvertisingProvider, accountId?: string, currency?: string) {
  const params = scopedParams(range, provider, accountId, currency);
  return `/app/intelligence/product-ads/${productId}?${params.toString()}`;
}

function decisionsScopeHref(range: AnalyticsRange, provider: UnifiedAdvertisingProvider, accountId?: string, currency?: string) {
  return `/app/intelligence?${scopedParams(range, provider, accountId, currency).toString()}`;
}

function scopedParams(range: AnalyticsRange, provider: UnifiedAdvertisingProvider, accountId?: string, currency?: string) {
  const params = new URLSearchParams();
  params.set("provider", provider);
  if (accountId) params.set("accountId", accountId);
  if (currency) params.set("currency", currency);
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
    if (range.days != null) params.set("days", String(range.days));
  } else if (range.days) {
    params.set("days", String(range.days));
  }
  return params;
}
