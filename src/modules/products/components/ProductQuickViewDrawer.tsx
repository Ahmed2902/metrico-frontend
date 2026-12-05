"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { getProductAnalyticsDetail } from "@/modules/analytics/analytics.api";
import type { AnalyticsRange } from "@/modules/analytics/analytics.types";
import { useSession } from "@/modules/session/SessionProvider";
import { getProductMedia } from "../product-media.api";
import { useApiResource } from "@/shared/hooks/useApiResource";
import {
  MetricStrip,
  ReportPanel,
} from "@/shared/components/merchant/Workspace";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { ProductThumbnail } from "@/shared/components/ui/ProductThumbnail";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { formatMoney, formatNumber } from "@/shared/lib/format";
const FOCUSABLE_SELECTOR =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]';
export function ProductQuickViewDrawer({
  productId,
  range,
  onClose,
}: {
  productId: string | null;
  range: AnalyticsRange;
  onClose(): void;
}) {
  const { store } = useSession();
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const key = `${range.from ?? ""}:${range.to ?? ""}:${range.days ?? ""}`;
  const analytics = useApiResource(
    store && productId
      ? `product-drawer:${store.id}:${productId}:${key}`
      : null,
    () => getProductAnalyticsDetail(store!.id, productId!, range),
  );
  const media = useApiResource(
    store && productId ? `product-media:${store.id}:${productId}` : null,
    () => getProductMedia(store!.id, [productId!]),
  );
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!productId) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    document.body.style.overflow = "hidden";

    const focusDialog = window.requestAnimationFrame(() =>
      closeButtonRef.current?.focus(),
    );
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusable = [
        ...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ].filter(
        (element) =>
          !element.hasAttribute("disabled") && element.tabIndex !== -1,
      );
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

  if (!store || !productId) return null;
  const d = analytics.data;
  const p = d?.product;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(range))
    if (value != null) params.set(key, String(value));
  return (
    <>
      <button
        className="stride-detail-drawer-backdrop"
        type="button"
        aria-label="Close product details"
        onClick={onClose}
      />
      <aside
        className="stride-detail-drawer merchant-quick-view"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-quick-view-title"
        tabIndex={-1}
      >
        <header className="stride-detail-drawer-header">
          <div>
            <span>Product quick view</span>
            <h2 id="product-quick-view-title">{p?.title ?? "Product"}</h2>
          </div>
          <button
            ref={closeButtonRef}
            className="secondary-button"
            aria-label="Close product quick view"
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <div className="workspace-page report-drawer-body">
          {d && p ? (
            <>
              <ProductThumbnail
                title={p.title}
                src={media.data?.items[0]?.imageUrl}
              />
              <MetricStrip
                items={[
                  {
                    label: "Net sales",
                    value: formatMoney(d.current.netProductRevenue, d.currency),
                  },
                  {
                    label: "Units sold",
                    value: formatNumber(d.current.netUnits),
                    tone: "info",
                  },
                  {
                    label: "Price",
                    value: p.variants.length
                      ? formatMoney(p.variants[0]!.price, d.currency)
                      : "—",
                  },
                  {
                    label: "In stock",
                    value: p.tracksInventory
                      ? formatNumber(p.totalInventory)
                      : "Untracked",
                  },
                ]}
              />
              <ReportPanel title="Sales trend">
                <SimpleLineChart
                  height={155}
                  labels={d.daily.map((day) => day.date)}
                  series={[
                    {
                      key: "sales",
                      label: "Net sales",
                      values: d.daily.map((day) => day.netProductRevenue),
                      tone: "commerce",
                      format: (v) => formatMoney(v, d.currency),
                    },
                  ]}
                />
              </ReportPanel>
              <ReportPanel title="Variants & stock">
                <div className="report-table-wrap">
                  <table className="report-table">
                    <thead>
                      <tr>
                        <th>Variant</th>
                        <th>Price</th>
                        <th>Stock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.variants.map((v) => (
                        <tr key={v.id}>
                          <td>
                            {v.displayName ?? v.title}
                            <small>{v.sku}</small>
                          </td>
                          <td>{formatMoney(v.price, d.currency)}</td>
                          <td>
                            {p.tracksInventory
                              ? v.inventoryQuantity
                              : "Untracked"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </ReportPanel>
            </>
          ) : (
            <StatePanel
              title={
                analytics.loading
                  ? "Loading product…"
                  : "Product could not be loaded."
              }
              action={
                <button onClick={() => void analytics.reload()}>Retry</button>
              }
            />
          )}
        </div>
        <footer className="report-drawer-footer">
          <Link
            className="primary-button"
            href={`/app/products/classic/${productId}?${params}`}
            onClick={onClose}
          >
            Open full product details →
          </Link>
          <button className="secondary-button" onClick={onClose}>
            Close
          </button>
        </footer>
      </aside>
    </>
  );
}
