"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { getIntelligenceSnapshot } from "@/modules/intelligence/intelligence.api";
import { useSession } from "@/modules/session/SessionProvider";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getProductAdsAnalyticsDetail, getProductAnalyticsDetail } from "../analytics.api";
import { formatPercent, formatRatio } from "../analytics.formatters";
import type { AnalyticsRange } from "../analytics.types";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function ProductAdsQuickViewDrawer({ productId, range, onClose }: { productId: string | null; range: AnalyticsRange; onClose(): void }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const rangeKey = `${range.from ?? ""}:${range.to ?? ""}:${range.days ?? ""}`;
  const ads = useApiResource(
    storeId && productId ? `product-ads-quick:${storeId}:${productId}:${rangeKey}` : null,
    () => getProductAdsAnalyticsDetail(storeId!, productId!, range),
  );
  const product = useApiResource(
    storeId && productId ? `product-ads-product:${storeId}:${productId}:${rangeKey}` : null,
    () => getProductAnalyticsDetail(storeId!, productId!, range),
  );
  const intelligence = useApiResource(
    storeId && productId ? `product-ads-decisions:${storeId}:${productId}` : null,
    () => getIntelligenceSnapshot(storeId!),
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
    .filter((item) => item.entityType === "PRODUCT" && item.entityId === productId)
    .slice(0, 4), [intelligence.data?.recommendations, productId]);

  if (!productId || !store) return null;
  const data = ads.data;
  const productData = product.data;
  const title = data?.product.title ?? productData?.product.title ?? "Product details";
  const periodLabel = data ? `${data.window.current.from} → ${data.window.current.to}` : "Selected period";

  return (
    <>
      <button className="stride-detail-drawer-backdrop" type="button" aria-label="Close Product Ads details" onClick={onClose} />
      <aside
        className="stride-detail-drawer"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-ads-quick-title"
        tabIndex={-1}
      >
        <header className="stride-detail-drawer-header">
          <div>
            <span className="drawer-eyebrow">Product × Ads</span>
            <h2 id="product-ads-quick-title">{title}</h2>
            <p>Shopify performance, mapped Meta spend, inventory context and current decisions.</p>
          </div>
          <button ref={closeButtonRef} className="drawer-close-button" type="button" onClick={onClose} aria-label="Close Product Ads details">×</button>
        </header>

        <div className="stride-detail-drawer-body">
          {ads.loading && !data ? <StatePanel title="Loading cross-channel product evidence…" /> : null}
          {ads.error ? <StatePanel tone="error" title="Product × Ads details could not be loaded." description={ads.error} action={<button className="secondary-button" type="button" onClick={() => void ads.reload()}>Retry</button>} /> : null}

          {data ? (
            <>
              <section className="drawer-product-heading">
                <div className="drawer-product-avatar">{data.product.title.slice(0, 1).toUpperCase()}</div>
                <div>
                  <div className="flex flex-wrap items-center gap-2"><strong>{data.product.title}</strong><StatusBadge status={mappingStatus(data.mapping)} tone={data.mapping.merchantConfirmed || data.mapping.confidence >= 0.85 ? "good" : data.mapping.mappedAdCount ? "warn" : "neutral"} /></div>
                  <span>{formatPercent(data.mapping.confidence)} mapping confidence · {formatNumber(data.mapping.mappedAdCount)} mapped ad{data.mapping.mappedAdCount === 1 ? "" : "s"}</span>
                </div>
              </section>

              <section className="drawer-kpi-grid">
                <DrawerKpi label="Shopify revenue" value={formatMoney(data.current.commerce.netProductRevenue, data.currency)} detail={`${formatNumber(data.current.commerce.netUnits)} net units`} />
                <DrawerKpi label="Mapped Meta spend" value={formatMoney(data.current.advertising.spend, data.currency)} detail={`${formatNumber(data.current.advertising.clicks)} clicks`} />
                <DrawerKpi label="Meta ROAS" value={formatRatio(data.current.advertising.providerRoas)} detail={`${formatNumber(data.current.advertising.purchases)} Meta-attributed purchases`} />
                <DrawerKpi label="Contribution after ads" value={data.current.derived.contributionAfterAds == null ? "Unavailable" : formatMoney(data.current.derived.contributionAfterAds, data.currency)} detail="Shopify contribution minus exact mapped spend" />
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Sales trend</span><h3>Shopify net product revenue</h3></div><small>{periodLabel}</small></div>
                {productData?.daily.length ? (
                  <SimpleLineChart
                    labels={productData.daily.map((point) => point.date)}
                    series={[{ key: "revenue", label: "Net revenue", values: productData.daily.map((point) => point.netProductRevenue), tone: "commerce" }]}
                    yLabel={productData.currency}
                  />
                ) : <p className="drawer-muted-copy">{product.loading ? "Loading product trend…" : "No daily Shopify product revenue was returned for this period."}</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Variants</span><h3>Current inventory</h3></div><small>{productData?.product.variants.length ?? 0} variants</small></div>
                {productData ? (
                  <div className="drawer-variant-list">
                    {productData.product.variants.map((variant) => (
                      <article className="drawer-variant-row" key={variant.id}>
                        <div className="drawer-variant-title"><strong>{variant.displayName ?? variant.title}</strong><span>{variant.sku ?? "No SKU"}</span></div>
                        <div><span>Price</span><strong>{formatMoney(variant.price, productData.currency)}</strong></div>
                        <div><span>Inventory</span><strong>{productData.product.tracksInventory ? formatNumber(variant.inventoryQuantity) : "—"}</strong></div>
                        <div><span>Availability</span><strong>{variant.availableForSale ? "Available" : "Unavailable"}</strong></div>
                      </article>
                    ))}
                  </div>
                ) : <p className="drawer-muted-copy">{product.loading ? "Loading variants…" : "Variant context is unavailable."}</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Mapped ads</span><h3>Spend Stride can tie to this product</h3></div><small>{formatNumber(data.mappings.length)} active mappings</small></div>
                {data.mappings.length ? (
                  <div className="drawer-mapped-list">
                    {data.mappings.slice(0, 6).map((mapping) => (
                      <article className="drawer-mapped-row" key={mapping.ad.id}>
                        <div><strong>{mapping.ad.name}</strong><span>{mapping.variants.length ? mapping.variants.map((variant) => variant.title).join(", ") : "Product-level"}</span></div>
                        <div><strong>{formatPercent(mapping.confidence)}</strong><span>{mapping.merchantConfirmed ? "Merchant confirmed" : mapping.sources.map(titleCase).join(", ") || "Automatic evidence"}</span></div>
                      </article>
                    ))}
                  </div>
                ) : <p className="drawer-muted-copy">No active exact mappings were returned. Shared or ambiguous exposure stays outside product economics.</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Decisions</span><h3>What needs action</h3></div><Link className="text-action" href="/app/intelligence">All decisions →</Link></div>
                {intelligence.error ? <StatePanel tone="error" title="Product decisions could not be loaded." description={intelligence.error} /> : decisions.length ? (
                  <div className="v3-attention-list">
                    {decisions.map((item) => <Link className="v3-attention-row" href="/app/intelligence" key={item.occurrenceKey}><span>{titleCase(item.category)}</span><div><strong>{item.title}</strong><small>{item.decisionMessage}</small></div><StatusBadge status={item.decisionAction} tone={item.severity === "HIGH" || item.severity === "CRITICAL" ? "danger" : item.severity === "MEDIUM" ? "warn" : "neutral"} /></Link>)}
                  </div>
                ) : <p className="drawer-muted-copy">{intelligence.loading ? "Checking current decisions…" : "No current product-specific decision is open for this product."}</p>}
              </section>

              <div className="drawer-footer-actions">
                <Link className="secondary-button" href={`/app/products/${productId}`}>Open product</Link>
                <Link className="primary-button" href={`/app/intelligence/product-ads/${productId}`}>Open full Product × Ads</Link>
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

function mappingStatus(mapping: { merchantConfirmed: boolean; confidence: number; mappedAdCount: number }) {
  if (mapping.merchantConfirmed) return "CONFIRMED";
  if (mapping.mappedAdCount === 0) return "NOT MAPPED";
  if (mapping.confidence >= 0.85) return "STRONG MATCH";
  if (mapping.confidence >= 0.7) return "LIKELY MATCH";
  return "REVIEW";
}