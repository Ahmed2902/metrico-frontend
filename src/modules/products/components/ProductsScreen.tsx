"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  getProductAnalytics,
  getCollectionAnalytics,
} from "@/modules/analytics/analytics.api";
import { useSession } from "@/modules/session/SessionProvider";
import { getProductMedia } from "@/modules/products/product-media.api";
import { useApiResource } from "@/shared/hooks/useApiResource";
import {
  WorkspacePage,
  MetricStrip,
  ReportPanel,
  PaginationControls,
  useReportPeriod,
} from "@/shared/components/merchant/Workspace";
import { MerchantBars } from "@/shared/components/analytics/MerchantCharts";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { ProductQuickViewDrawer } from "./ProductQuickViewDrawer";
export function ProductsScreen() {
  const { store } = useSession();
  const report = useReportPeriod();
  const params = useSearchParams();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [collection, setCollection] = useState(
    params.get("collectionId") ?? "",
  );
  const [selected, setSelected] = useState<string | null>(null);
  const collectionFromUrl = params.get("collectionId");
  useEffect(() => {
    setCollection(collectionFromUrl ?? "");
    setPage(1);
  }, [collectionFromUrl]);
  const products = useApiResource(
    store
      ? `products:${store.id}:${report.key}:${collection}:${page}:${query}:${status}`
      : null,
    () =>
      getProductAnalytics(store!.id, {
        ...report.range,
        page,
        limit: 50,
        collectionId: collection || undefined,
        search: query.trim() || undefined,
        status: status || undefined,
      }),
  );
  const collections = useApiResource(
    store ? `catalog-collections:${store.id}:${report.key}` : null,
    () => getCollectionAnalytics(store!.id, { ...report.range, limit: 100 }),
  );
  const ids = products.data?.items.map((item) => item.product.id) ?? [];
  const media = useApiResource(
    store && ids.length ? `catalog-media:${store.id}:${ids.join(",")}` : null,
    () => getProductMedia(store!.id, ids),
  );
  const images = new Map(
    media.data?.items.map((item) => [item.productId, item.imageUrl]),
  );
  const data = products.data;
  const items = data?.items ?? [];
  const selling = items
    .filter((item) => item.current.netProductRevenue > 0)
    .sort((a, b) => b.current.netProductRevenue - a.current.netProductRevenue)
    .slice(0, 3);
  if (!store) return null;
  const money = (value: number) =>
    formatMoney(value, data?.currency ?? store.currencyCode);
  return (
    <WorkspacePage
      title="Products"
      description="Your catalog, product sales and stock in one view."
      actions={report.control}
    >
      {products.error ? (
        <StatePanel
          tone="error"
          title="Products could not be loaded."
          description={products.error}
          action={
            <button
              className="secondary-button"
              onClick={() => void products.reload()}
            >
              Retry
            </button>
          }
        />
      ) : null}
      {data ? (
        <>
          <MetricStrip
            items={[
              {
                label: "Products",
                value: formatNumber(data.pagination.total),
                detail: collection ? "In this collection" : "In your catalog",
              },
              {
                label: "With sales on this page",
                value: formatNumber(
                  items.filter((i) => i.current.netUnits > 0).length,
                ),
                tone: "info",
              },
              {
                label: "Low stock on this page",
                value: formatNumber(
                  items.filter(
                    (i) =>
                      i.product.tracksInventory &&
                      i.product.totalInventory != null &&
                      i.product.totalInventory <= 5,
                  ).length,
                ),
                tone: "warning",
              },
            ]}
          />
          {selling.length ? (
            <div className="report-grid report-grid-wide">
              <ReportPanel title="Top seller on this page">
                <div className="report-summary-row">
                  <ProductIdentity
                    productId={selling[0]!.product.id}
                    title={selling[0]!.product.title}
                    imageUrl={images.get(selling[0]!.product.id)}
                  />
                  <div>
                    <strong>
                      {money(selling[0]!.current.netProductRevenue)}
                    </strong>
                    <small>{selling[0]!.current.netUnits} units sold</small>
                  </div>
                </div>
              </ReportPanel>
              <MerchantBars
                title="Product sales"
                note="Top sellers on this page"
                points={selling.map((i) => ({
                  label: i.product.title,
                  value: i.current.netProductRevenue,
                }))}
                format={money}
              />
            </div>
          ) : null}
        </>
      ) : null}
      <ReportPanel title="Catalog">
        <div className="report-toolbar">
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search products"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Collection"
            value={collection}
            onChange={(e) => {
              setCollection(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All collections</option>
            {collections.data?.items.map((i) => (
              <option key={i.collection.id} value={i.collection.id}>
                {i.collection.title}
              </option>
            ))}
          </select>
          <select
            aria-label="Product status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
        {products.loading && !data ? (
          <p className="report-empty">Loading products…</p>
        ) : (
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="num">Net sales</th>
                  <th className="num">Units</th>
                  <th className="num">Stock</th>
                  <th>Status</th>
                  <th>Quick view</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.product.id}>
                    <td>
                      <Link
                        href={`/app/products/classic/${i.product.id}?${new URLSearchParams({ from: report.range.from ?? "", to: report.range.to ?? "" })}`}
                      >
                        <ProductIdentity
                          productId={i.product.id}
                          title={i.product.title}
                          imageUrl={images.get(i.product.id)}
                        />
                      </Link>
                      <small>{i.product.vendor ?? i.product.productType}</small>
                    </td>
                    <td className="num">
                      {money(i.current.netProductRevenue)}
                    </td>
                    <td className="num">{formatNumber(i.current.netUnits)}</td>
                    <td
                      className="num"
                      style={
                        i.product.totalInventory != null &&
                        i.product.totalInventory <= 5
                          ? { color: "var(--ui-warning)" }
                          : undefined
                      }
                    >
                      {i.product.tracksInventory === false
                        ? "Untracked"
                        : i.product.totalInventory == null
                          ? "—"
                          : formatNumber(i.product.totalInventory)}
                    </td>
                    <td>
                      <StatusBadge status={i.product.status} />
                    </td>
                    <td>
                      <button
                        className="secondary-button"
                        onClick={() => setSelected(i.product.id)}
                      >
                        Quick view
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data && !items.length ? (
              <p className="report-empty">No products match these filters.</p>
            ) : null}
          </div>
        )}
        {data ? (
          <PaginationControls
            page={page}
            pages={data.pagination.totalPages}
            total={data.pagination.total}
            onChange={setPage}
            busy={products.loading}
          />
        ) : null}
      </ReportPanel>
      <ProductQuickViewDrawer
        productId={selected}
        range={report.range}
        onClose={() => setSelected(null)}
      />
    </WorkspacePage>
  );
}
