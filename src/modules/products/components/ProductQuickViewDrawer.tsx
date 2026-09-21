"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { getProductAnalyticsDetail } from "@/modules/analytics/analytics.api";
import { formatPercent } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { getShopifyProductSales } from "@/modules/shopify/shopify.api";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function ProductQuickViewDrawer({ productId, onClose }: { productId: string | null; onClose(): void }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const analytics = useApiResource(
    storeId && productId ? `product-quick-analytics:${storeId}:${productId}` : null,
    () => getProductAnalyticsDetail(storeId!, productId!, { days: 30 }),
  );
  const sales = useApiResource(
    storeId && productId ? `product-quick-sales:${storeId}:${productId}` : null,
    () => getShopifyProductSales(storeId!, productId!, 30),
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

  if (!productId || !store) return null;

  const data = analytics.data;
  const item = data?.product;
  const salesByVariant = new Map((sales.data?.variants ?? []).filter((row) => row.variantId).map((row) => [row.variantId!, row]));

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
            <p>{item ? [item.vendor, item.productType].filter(Boolean).join(" · ") || "Shopify product" : "Sales, inventory and variant context"}</p>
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
                <DrawerKpi label="Net units" value={formatNumber(data.current.netUnits)} detail={`${formatMoney(data.current.refunds, data.currency)} refunded`} />
                <DrawerKpi label="Contribution" value={data.current.contributionBeforeAds == null ? "Unavailable" : formatMoney(data.current.contributionBeforeAds, data.currency)} detail={`${formatPercent(data.current.costCoverage)} cost coverage`} />
                <DrawerKpi label="Inventory" value={item.tracksInventory ? formatNumber(item.totalInventory) : "Untracked"} detail="Current Shopify quantity" />
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Variants</span><h3>Sales and inventory</h3></div><small>Last 30 days</small></div>
                {sales.error ? <StatePanel tone="error" title="Variant sales could not be loaded." description={sales.error} /> : null}
                <div className="drawer-variant-list">
                  {item.variants.map((variant) => {
                    const variantSales = salesByVariant.get(variant.id);
                    return (
                      <article className="drawer-variant-row" key={variant.id}>
                        <div className="drawer-variant-title">
                          <strong>{variant.displayName ?? variant.title}</strong>
                          <span>{variant.sku ?? "No SKU"}</span>
                        </div>
                        <div><span>Sales</span><strong>{variantSales ? formatMoney(variantSales.netSales, sales.data?.currencyCode ?? data.currency) : sales.loading ? "…" : "—"}</strong></div>
                        <div><span>Units</span><strong>{variantSales ? formatNumber(variantSales.currentUnits) : sales.loading ? "…" : "—"}</strong></div>
                        <div><span>Inventory</span><strong>{item.tracksInventory ? formatNumber(variant.inventoryQuantity) : "—"}</strong></div>
                      </article>
                    );
                  })}
                </div>
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Storefront rates</span><h3>Conversion context</h3></div></div>
                <p className="drawer-muted-copy">Product-specific Pixel conversion rates stay on Storefront until Stride has an exact product-scoped behavior endpoint. The drawer does not guess rates from unrelated traffic.</p>
                <Link className="secondary-button" href="/app/behavior">Open Storefront</Link>
              </section>

              <div className="drawer-footer-actions">
                <Link className="secondary-button" href={`/app/intelligence/product-ads/${productId}`}>Product × Ads</Link>
                <Link className="primary-button" href={`/app/products/${productId}`}>Open full product</Link>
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
