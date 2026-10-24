"use client";

import "@/shared/styles/merchant-pages.css";
import { MerchantBars } from "@/shared/components/analytics/MerchantCharts";
import Link from "next/link";
import { useMemo, useState } from "react";
import { getProductAnalytics } from "@/modules/analytics/analytics.api";
import { formatChange, formatPercent } from "@/modules/analytics/analytics.formatters";
import { getPixelBehaviorProductsBatch } from "@/modules/pixel/pixel.api";
import { getProductMedia } from "@/modules/products/product-media.api";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodLabel,
  analyticsPeriodPreset,
  analyticsPeriodRangeKey,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { ProductThumbnail } from "@/shared/components/ui/ProductThumbnail";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { ProductQuickViewDrawer } from "./ProductQuickViewDrawer";

const PAGE_SIZE = 50;

export function ProductsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", timeZone));
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const moreMetrics = true;
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const periodKey = analyticsPeriodRangeKey(period);

  const products = useApiResource(
    storeId ? `product-analytics:${storeId}:${periodKey}:${page}` : null,
    () => getProductAnalytics(storeId!, { ...period.range, page, limit: PAGE_SIZE }),
  );
  const productIds = products.data?.items.map((item) => item.product.id) ?? [];
  const productIdsKey = productIds.join(",");
  const media = useApiResource(
    storeId && productIds.length ? `product-media:${storeId}:${productIdsKey}` : null,
    () => getProductMedia(storeId!, productIds),
  );
  const behavior = useApiResource(
    storeId && productIds.length && store?.pixelInstallation?.status === "ACTIVE"
      ? `product-behavior-batch:${storeId}:${periodKey}:${productIdsKey}`
      : null,
    () => getPixelBehaviorProductsBatch(storeId!, productIds, period.range),
  );
  const behaviorByProduct = useMemo(
    () => new Map((behavior.data?.items ?? []).map((item) => [item.entityId, item])),
    [behavior.data?.items],
  );
  const imageByProduct = useMemo(
    () => new Map((media.data?.items ?? []).map((item) => [item.productId, item.imageUrl])),
    [media.data?.items],
  );

  const items = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (products.data?.items ?? []).filter((item) => {
      if (status && item.product.status !== status) return false;
      if (!needle) return true;
      return `${item.product.title} ${item.product.vendor ?? ""} ${item.product.productType ?? ""} ${item.product.handle ?? ""}`
        .toLowerCase()
        .includes(needle);
    });
  }, [products.data?.items, query, status]);

  if (!store) return null;

  const data = products.data;
  const periodLabel = analyticsPeriodLabel(period);

  return (
    <div className="feature-page products-page commerce-v2-page commerce-table-page merchant-page">
      <PageHeader
        eyebrow="Commerce"
        title="Products"
        description={data ? `${formatNumber(data.pagination.total)} products · ${periodLabel}` : `Shopify product performance · ${periodLabel}`}
        actions={
          <>
            <AnalyticsPeriodSelect
              value={period}
              timeZone={timeZone}
              disabled={products.loading}
              onChange={(next) => {
                setPeriod(next);
                setPage(1);
              }}
            />
            <button
              className="secondary-button"
              type="button"
              disabled={products.loading}
              onClick={() => void Promise.all([products.reload(), media.reload(), behavior.reload()])}
            >
              {products.loading ? "Refreshing…" : "Refresh"}
            </button>
          </>
        }
      />

      {products.loading && !data ? <ProductsSkeleton /> : null}
      {products.error && !data ? (
        <StatePanel
          tone="error"
          title="Products could not be loaded."
          description={products.error}
          action={<button className="secondary-button" onClick={() => void products.reload()}>Retry</button>}
        />
      ) : null}

      {data ? <section className="merchant-stats" aria-label="Product activity on this page">
        <div><span>Shopify catalog</span><strong>{formatNumber(data.pagination.total)}</strong><small>Products in your catalog</small></div>
        <div><span>Products with sales</span><strong>{formatNumber(items.filter(item => item.current.netUnits > 0).length)}</strong><small>On this page · selected period</small></div>
        <div><span>Low stock</span><strong>{formatNumber(items.filter(item => item.product.tracksInventory !== false && Number(item.product.totalInventory ?? 0) <= 5).length)}</strong><small>On this page · 5 units or fewer</small></div>
      </section> : null}
      {data ? <MerchantBars title="Product sales in this view" note={`Net product revenue · ${data.currency} · top products on this page, in the selected period.`} points={[...items].sort((a,b) => Number(b.current.netProductRevenue) - Number(a.current.netProductRevenue)).slice(0,6).map(item => ({ label: item.product.title, value: Number(item.current.netProductRevenue) }))} /> : null}
      {data ? (
        <section className="commerce-v2-surface">
          <div className="commerce-v2-toolbar" aria-label="Product filters">

            <div className="filter-search commerce-v2-search">
              <span aria-hidden="true">⌕</span>
              <input
                aria-label="Search products on this page"
                placeholder="Search products"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <select aria-label="Product status on this page" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <div className="commerce-v2-toolbar-spacer" />
            <span className="filter-result-count">{formatNumber(items.length)} shown</span>
            <Link className="text-action" href="/app/intelligence/product-ads">Product × Ads →</Link>
          </div>

          {products.error ? (
            <div className="commerce-v2-inline-status" role="status">
              <span>Showing the last available product snapshot.</span>
              <button className="text-action" type="button" onClick={() => void products.reload()}>Retry</button>
            </div>
          ) : null}

          {behavior.error ? (
            <div className="commerce-v2-inline-status" role="status">
              <span>Storefront behavior is unavailable. Shopify commerce remains visible; Metrico does not estimate missing Pixel data.</span>
              <button className="text-action" type="button" onClick={() => void behavior.reload()}>Retry</button>
            </div>
          ) : null}

          {items.length ? (
            <div className="table-wrap commerce-v2-table-wrap">
              <table className="v1-analytics-table commerce-v2-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Revenue</th>
                    <th>Units</th>
                    <th>Inventory</th>
                    {moreMetrics ? <th>Storefront</th> : null}
                    {moreMetrics ? <th>Contribution before ads</th> : null}
                    <th>Status</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const productBehavior = behaviorByProduct.get(item.product.id)?.current;
                    return (
                      <tr key={item.product.id}>
                        <td>
                          <button className="product-row-button commerce-v2-entity" type="button" onClick={() => setSelectedProductId(item.product.id)}>
                            <span className="commerce-product-identity">
                              <ProductThumbnail src={imageByProduct.get(item.product.id)} title={item.product.title} />
                              <span className="table-primary">
                                <strong>{item.product.title}</strong>
                                <span>{[item.product.vendor, item.product.productType].filter(Boolean).join(" · ") || "Shopify product"}</span>
                              </span>
                            </span>
                          </button>
                        </td>
                        <td>
                          <div className="table-primary commerce-v2-number-cell">
                            <strong>{formatMoney(item.current.netProductRevenue, data.currency)}</strong>
                            <span>{formatChange(item.change.netProductRevenue)} vs previous</span>
                          </div>
                        </td>
                        <td>{formatNumber(item.current.netUnits)}</td>
                        <td><InventoryStatus tracked={item.product.tracksInventory !== false} total={Number(item.product.totalInventory ?? 0)} /></td>
                        {moreMetrics ? <td>
                          {productBehavior ? (
                            <div className="table-primary">
                              <strong>{formatNumber(productBehavior.sessions)} sessions</strong>
                              <span>{formatPercent(productBehavior.linkedPurchaseRate)} purchase · {formatPercent(productBehavior.addToCartRate)} cart</span>
                            </div>
                          ) : store.pixelInstallation?.status === "ACTIVE" && behavior.loading ? "…" : "—"}
                        </td> : null}
                        {moreMetrics ? <td>{item.current.contributionBeforeAds == null ? "—" : formatMoney(item.current.contributionBeforeAds, data.currency)}</td> : null}
                        <td><StatusBadge status={item.product.status} /></td>
                        <td><button className="row-action" type="button" onClick={() => setSelectedProductId(item.product.id)}>View →</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="commerce-v2-empty">
              <strong>No products match these filters.</strong>
              <span>Clear the search or status filter to restore products on this page.</span>
            </div>
          )}

          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
        </section>
      ) : null}

      <ProductQuickViewDrawer productId={selectedProductId} range={period.range} onClose={() => setSelectedProductId(null)} />
    </div>
  );
}

function ProductsSkeleton() {
  return (
    <section className="commerce-v2-surface commerce-v2-skeleton" aria-label="Loading products" aria-busy="true">
      <div className="commerce-v2-toolbar"><span /><span /><i /></div>
      <div className="commerce-v2-skeleton-table">
        {Array.from({ length: 7 }, (_, index) => <span key={index} />)}
      </div>
    </section>
  );
}

function InventoryStatus({ tracked, total }: { tracked: boolean; total: number }) {
  if (!tracked) return <StatusBadge status="UNTRACKED" tone="neutral" />;
  if (total <= 0) return <StatusBadge status="SOLD OUT" tone="danger" />;
  return <div className="table-primary"><strong>{formatNumber(total)}</strong><span>available</span></div>;
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  return (
    <div className="table-pagination commerce-v2-pagination">
      <span>{formatNumber(total)} products · page {page}{totalPages ? ` of ${totalPages}` : ""}</span>
      <div className="flex gap-2">
        <button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
