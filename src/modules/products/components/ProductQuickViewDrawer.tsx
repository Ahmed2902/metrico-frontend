"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { getProductAnalyticsDetail, getProductInventoryHistory, getUnifiedDecisions, getUnifiedProductAdsDetail } from "@/modules/analytics/analytics.api";
import type { AnalyticsRange } from "@/modules/analytics/analytics.types";
import { formatPercent } from "@/modules/analytics/analytics.formatters";
import { getPixelBehaviorProduct, getPixelBehaviorProductSources } from "@/modules/pixel/pixel.api";
import { useSession } from "@/modules/session/SessionProvider";
import { getShopifyProductSales } from "@/modules/shopify/shopify.api";
import { RankedBars } from "@/shared/components/analytics/RankedBars";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function ProductQuickViewDrawer({ productId, range, onClose }: { productId: string | null; range: AnalyticsRange; onClose(): void }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const rangeKey = `${range.from ?? ""}:${range.to ?? ""}:${range.days ?? ""}`;
  const analytics = useApiResource(
    storeId && productId ? `product-quick-analytics:${storeId}:${productId}:${rangeKey}` : null,
    () => getProductAnalyticsDetail(storeId!, productId!, range),
  );
  const sales = useApiResource(
    storeId && productId ? `product-quick-sales:${storeId}:${productId}:${rangeKey}` : null,
    () => getShopifyProductSales(storeId!, productId!, range),
  );
  const inventoryHistory = useApiResource(
    storeId && productId ? `product-quick-inventory-history:${storeId}:${productId}:${rangeKey}` : null,
    () => getProductInventoryHistory(storeId!, productId!, range),
  );
  const behavior = useApiResource(
    storeId && productId && store?.pixelInstallation?.status === "ACTIVE" ? `product-quick-behavior:${storeId}:${productId}:${rangeKey}` : null,
    () => getPixelBehaviorProduct(storeId!, productId!, range),
  );
  const sources = useApiResource(
    storeId && productId && store?.pixelInstallation?.status === "ACTIVE" ? `product-quick-sources:${storeId}:${productId}:${rangeKey}` : null,
    () => getPixelBehaviorProductSources(storeId!, productId!, range),
  );
  const productAds = useApiResource(
    storeId && productId ? `product-quick-unified-ads:${storeId}:${productId}:ALL:${rangeKey}` : null,
    () => getUnifiedProductAdsDetail(storeId!, productId!, { ...range, provider: "ALL" }),
  );
  const intelligence = useApiResource(
    storeId && productId ? `unified-decisions:${storeId}:ALL:${rangeKey}` : null,
    ({ fresh }) => getUnifiedDecisions(storeId!, { ...range, provider: "ALL" }, { fresh }),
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
      if (focusable.length === 0) {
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
    .slice(0, 3), [intelligence.data?.recommendations, productId]);

  if (!productId || !store) return null;

  const data = analytics.data;
  const item = data?.product;
  const salesByVariant = new Map((sales.data?.variants ?? []).filter((row) => row.variantId).map((row) => [row.variantId!, row]));
  const behaviorCurrent = behavior.data?.current;
  const paidCurrent = productAds.data?.current.advertising;
  const paidAvailable = Boolean(paidCurrent?.evidenceAvailable);
  const paidCurrency = productAds.data?.currency ?? data?.currency ?? store.currencyCode;
  const storefrontHref = scopedStorefrontHref(range);
  const productAdsHref = scopedProductAdsHref(productId, range);
  const decisionsHref = scopedDecisionsHref(range);
  const periodLabel = data ? `${data.window.current.from} → ${data.window.current.to}` : "Selected period";

  return (
    <>
      <button className="stride-detail-drawer-backdrop" type="button" aria-label="Close product details" onClick={onClose} />
      <aside
        className="stride-detail-drawer"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-quick-view-title"
        tabIndex={-1}
      >
        <header className="stride-detail-drawer-header">
          <div>
            <span className="drawer-eyebrow">Product quick view</span>
            <h2 id="product-quick-view-title">{item?.title ?? "Loading product…"}</h2>
            <p>{item ? [item.vendor, item.productType].filter(Boolean).join(" · ") || "Shopify product" : "Sales, storefront, inventory and paid-media context"}</p>
          </div>
          <button ref={closeButtonRef} className="drawer-close-button" type="button" onClick={onClose} aria-label="Close product details">×</button>
        </header>

        <div className="stride-detail-drawer-body">
          {analytics.loading && !data ? <StatePanel title="Loading product details…" /> : null}
          {analytics.error ? <StatePanel tone="error" title="Product details could not be loaded." description={analytics.error} /> : null}

          {data && item ? (
            <>
              <section className="drawer-product-heading">
                <div className="drawer-product-avatar">{item.title.slice(0, 1).toUpperCase()}</div>
                <div>
                  <div className="flex flex-wrap items-center gap-2"><strong>{item.title}</strong><StatusBadge status={item.status} /></div>
                  <span>{item.variants.length} variant{item.variants.length === 1 ? "" : "s"} · {item.tracksInventory ? `${formatNumber(item.totalInventory)} units in inventory` : "Inventory untracked"}</span>
                </div>
              </section>

              <section className="drawer-kpi-grid">
                <DrawerKpi label="Net revenue" value={formatMoney(data.current.netProductRevenue, data.currency)} detail={`${formatNumber(data.current.orderCount)} orders`} />
                <DrawerKpi label="Storefront sessions" value={behaviorCurrent ? formatNumber(behaviorCurrent.sessions) : behavior.loading ? "…" : "Unavailable"} detail={behaviorCurrent ? `${formatNumber(behaviorCurrent.productViewSessions)} product-view sessions` : "Requires active Metrico Pixel"} />
                <DrawerKpi label="Conversion" value={behaviorCurrent ? formatPercent(behaviorCurrent.linkedPurchaseRate) : behavior.loading ? "…" : "Unavailable"} detail={behaviorCurrent ? `${formatPercent(behaviorCurrent.addToCartRate)} add-to-cart rate` : "Observed first-party sessions"} />
                <DrawerKpi
                  label="Mapped ad spend"
                  value={productAds.loading ? "…" : paidAvailable && paidCurrent?.spend != null ? formatMoney(paidCurrent.spend, paidCurrency) : "Unavailable"}
                  detail={paidAvailable ? `${formatNumber(productAds.data?.mapping.exactMappedAdCount ?? 0)} exact mapped ads · ${providerSummary(paidCurrent?.byProvider ?? [])}` : productAds.data?.current.intelligence.limitations[0] ?? "Paid-media evidence unavailable"}
                />
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Sales trend</span><h3>Shopify net revenue</h3></div><small>{periodLabel}</small></div>
                {data.daily.length ? <SimpleLineChart labels={data.daily.map((point) => point.date)} series={[{ key: "revenue", label: "Net revenue", values: data.daily.map((point) => point.netProductRevenue), tone: "commerce" }]} yLabel={data.currency} /> : <p className="drawer-muted-copy">No daily product revenue was returned for this period.</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Stock history</span><h3>Observed available inventory</h3></div><small>{periodLabel}</small></div>
                {inventoryHistory.error ? <StatePanel tone="error" title="Stock history could not be loaded." description={inventoryHistory.error} /> : inventoryHistory.data?.points.length ? <SimpleLineChart labels={inventoryHistory.data.points.map((point) => point.date)} series={[{ key: "available", label: "Available", values: inventoryHistory.data.points.map((point) => point.available), tone: "info" }, { key: "onHand", label: "On hand", values: inventoryHistory.data.points.map((point) => point.onHand), tone: "commerce" }]} yLabel="units" /> : <p className="drawer-muted-copy">{inventoryHistory.loading ? "Loading observed stock snapshots…" : "No inventory snapshots were captured for this product in the selected period."}</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Variants</span><h3>Sales and inventory</h3></div><small>{periodLabel}</small></div>
                {sales.error ? <StatePanel tone="error" title="Variant sales could not be loaded." description={sales.error} action={<button className="secondary-button" type="button" onClick={() => void sales.reload()}>Retry variant sales</button>} /> : null}
                <div className="drawer-variant-list">
                  {item.variants.map((variant) => {
                    const variantSales = salesByVariant.get(variant.id);
                    return (
                      <article className="drawer-variant-row" key={variant.id}>
                        <div className="drawer-variant-title"><strong>{variant.displayName ?? variant.title}</strong><span>{variant.sku ?? "No SKU"}</span></div>
                        <div><span>Sales</span><strong>{variantSales ? formatMoney(variantSales.netSales, sales.data?.currencyCode ?? data.currency) : sales.loading ? "…" : "—"}</strong></div>
                        <div><span>Units</span><strong>{variantSales ? formatNumber(variantSales.currentUnits) : sales.loading ? "…" : "—"}</strong></div>
                        <div><span>Inventory</span><strong>{item.tracksInventory ? formatNumber(variant.inventoryQuantity) : "—"}</strong></div>
                      </article>
                    );
                  })}
                </div>
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Storefront</span><h3>Observed conversion</h3></div><Link className="text-action" href={storefrontHref}>Storefront →</Link></div>
                {behavior.error ? <StatePanel tone="error" title="Product storefront behavior could not be loaded." description={behavior.error} /> : behaviorCurrent ? (
                  <div className="drawer-kpi-grid">
                    <DrawerKpi label="Product views" value={formatNumber(behaviorCurrent.productViewSessions)} detail={`${formatPercent(behaviorCurrent.productViewRate)} of observed sessions`} />
                    <DrawerKpi label="Added to cart" value={formatNumber(behaviorCurrent.addToCartSessions)} detail={`${formatPercent(behaviorCurrent.viewToCartRate)} of product viewers`} />
                    <DrawerKpi label="Checkout" value={formatNumber(behaviorCurrent.checkoutStartSessions)} detail={`${formatPercent(behaviorCurrent.checkoutStartRate)} of sessions`} />
                    <DrawerKpi label="Purchased" value={formatNumber(behaviorCurrent.linkedPurchaseSessions)} detail={`${formatPercent(behaviorCurrent.linkedPurchaseRate)} session conversion`} />
                  </div>
                ) : <p className="drawer-muted-copy">{behavior.loading ? "Loading exact product behavior…" : "No exact product behavior is available for this product."}</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Demand source</span><h3>First-touch traffic into this product</h3></div><Link className="text-action" href="/app/attribution">Attribution →</Link></div>
                {sources.error ? <StatePanel tone="error" title="Product traffic sources could not be loaded." description={sources.error} /> : sources.data?.items.length ? <RankedBars items={sources.data.items.slice(0, 7).map((source) => ({ label: sourceLabel(source.source), value: source.sessions, displayValue: formatNumber(source.sessions), meta: "observed sessions", tone: source.source === "FACEBOOK" || source.source === "INSTAGRAM" || source.source === "META" ? "paid" : "info" }))} /> : <p className="drawer-muted-copy">{sources.loading ? "Loading traffic sources…" : "No observed first-touch source breakdown is available."}</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Paid media</span><h3>Mapped paid-media exposure</h3></div><Link className="text-action" href={productAdsHref}>Product × Ads →</Link></div>
                {productAds.error ? <StatePanel tone="error" title="Mapped ad evidence could not be loaded." description={productAds.error} /> : productAds.data ? (
                  <>
                    <div className="drawer-kpi-grid">
                      <DrawerKpi label="Spend" value={paidAvailable && paidCurrent?.spend != null ? formatMoney(paidCurrent.spend, productAds.data.currency) : "Unavailable"} detail={paidAvailable ? `${formatNumber(productAds.data.mapping.exactMappedAdCount)} exact mapped ads` : "Paid-media evidence unavailable"} />
                      <DrawerKpi label="Provider value" value={paidAvailable && paidCurrent?.providerConversionValue != null ? formatMoney(paidCurrent.providerConversionValue, productAds.data.currency) : "Unavailable"} detail="Provider-attributed evidence, not Shopify revenue" />
                      <DrawerKpi label="Mapping state" value={paidAvailable ? (productAds.data.mapping.merchantConfirmed ? "Merchant confirmed" : productAds.data.mapping.exactMappedAdCount ? "Exact mapping" : "No exact mapping") : "Unavailable"} detail={paidAvailable ? `${providerSummary(paidCurrent?.byProvider ?? [])} · ${formatNumber(productAds.data.mapping.exactMappedAdCount)} exact mapped ads` : "Paid-media mapping evidence unavailable"} />
                      <DrawerKpi label="After ads" value={productAds.data.current.intelligence.contributionAfterAds == null ? "Unavailable" : formatMoney(productAds.data.current.intelligence.contributionAfterAds, productAds.data.currency)} detail="Backend-calculated contribution, not net profit" />
                    </div>
                    {productAds.data.mapping.evidence.length ? (
                      <div className="drawer-mapped-list">
                        {productAds.data.mapping.evidence.slice(0, 4).map((mapping) => (
                          <article className="drawer-mapped-row" key={`${mapping.provider}:${mapping.account.id}:${mapping.ad.id}`}>
                            <div><strong>{mapping.ad.name}</strong><span>{providerLabel(mapping.provider)} · {mapping.account.name}</span></div>
                            <div><strong>{mapping.merchantConfirmed ? "Merchant confirmed" : titleCase(mapping.mappingType)}</strong><span>{mapping.merchantConfirmed ? titleCase(mapping.source) : `${titleCase(mapping.source)} · deterministic mapping`}</span></div>
                          </article>
                        ))}
                      </div>
                    ) : null}
                    {productAds.data.mapping.limitations.length ? <p className="drawer-muted-copy">{productAds.data.mapping.limitations.join(" · ")}</p> : null}
                  </>
                ) : <p className="drawer-muted-copy">{productAds.loading ? "Loading mapped ad evidence…" : "No exact mapped paid-media evidence is available."}</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Decisions</span><h3>What needs action</h3></div><Link className="text-action" href={decisionsHref}>All decisions →</Link></div>
                {intelligence.error ? <StatePanel tone="error" title="Product decisions could not be loaded." description={intelligence.error} /> : decisions.length ? <div className="v3-attention-list">{decisions.map((decision) => <Link className="v3-attention-row" href={decisionsHref} key={decision.occurrenceKey}><span>{titleCase(decision.category)}</span><div><strong>{decision.title}</strong><small>{decision.decisionMessage}</small></div><StatusBadge status={decision.decisionAction} tone={decision.severity === "HIGH" || decision.severity === "CRITICAL" ? "danger" : decision.severity === "MEDIUM" ? "warn" : "neutral"} /></Link>)}</div> : <p className="drawer-muted-copy">{intelligence.loading ? "Checking current decisions…" : "No current product-specific decision is open."}</p>}
              </section>

              {item.collections.length ? <section className="drawer-section"><div className="drawer-section-head"><div><span>Collections</span><h3>Current Shopify membership</h3></div></div><div className="flex flex-wrap gap-2">{item.collections.map((collection) => <Link className="secondary-button" href={`/app/collections/${collection.id}`} key={collection.id}>{collection.title}</Link>)}</div></section> : null}

              <div className="drawer-footer-actions"><Link className="secondary-button" href={productAdsHref}>Product × Ads</Link><Link className="primary-button" href={`/app/products/${productId}`}>Open full product</Link></div>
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

function sourceLabel(source: string) {
  if (source === "FACEBOOK") return "Facebook";
  if (source === "INSTAGRAM") return "Instagram";
  if (source === "META") return "Meta (surface unknown)";
  if (source === "REFERRER") return "Referring site";
  if (source === "UTM") return "Campaign link";
  return titleCase(source);
}

function providerLabel(provider: string) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}

function providerSummary(rows: Array<{ provider: string }>) {
  const providers = [...new Set(rows.map((row) => providerLabel(row.provider)))];
  return providers.length ? providers.join(" + ") : "No provider evidence";
}

function scopedStorefrontHref(range: AnalyticsRange) {
  const params = new URLSearchParams();
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
  }
  if (range.days != null) params.set("days", String(range.days));
  const query = params.toString();
  return query ? `/app/behavior?${query}` : "/app/behavior";
}

function scopedProductAdsHref(productId: string, range: AnalyticsRange) {
  const params = new URLSearchParams({ provider: "ALL" });
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
  } else if (range.days != null) {
    params.set("days", String(range.days));
  }
  return `/app/intelligence/product-ads/${productId}?${params.toString()}`;
}

function scopedDecisionsHref(range: AnalyticsRange) {
  const params = new URLSearchParams({ provider: "ALL" });
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
    if (range.days != null) params.set("days", String(range.days));
  } else if (range.days != null) {
    params.set("days", String(range.days));
  }
  return `/app/intelligence?${params.toString()}`;
}
