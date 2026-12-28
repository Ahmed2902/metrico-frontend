"use client";

import { demoDataOn } from "@/shared/lib/demo-guard";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { getPixelBehaviorCollectionsBatch } from "@/modules/pixel/pixel.api";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodLabel,
  analyticsPeriodPreset,
  analyticsPeriodRangeKey,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getCollectionAnalytics, getOverviewAnalytics, getProductAnalytics } from "../analytics.api";
import { formatChange, formatPercent } from "../analytics.formatters";
import {
  addProductsToShopifyCollection,
  createShopifyCollection,
} from "../collection-detail.api";
import { CollectionQuickViewDrawer } from "./CollectionQuickViewDrawer";

const PAGE_SIZE = 50;
const PRODUCT_PICKER_PAGE_SIZE = 50;

type PartialCollection = { id: string; title: string };
type ColumnKey = "views" | "revenueShare" | "units" | "returnRate" | "products" | "sort";

const DEFAULT_COLUMNS: Record<ColumnKey, boolean> = {
  views: true,
  revenueShare: true,
  units: true,
  returnRate: true,
  products: true,
  sort: true,
};

export function CollectionsScreen() {
  const { store } = useSession();
  const router = useRouter();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", timeZone));
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [columns, setColumns] = useState(DEFAULT_COLUMNS);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [partialCollection, setPartialCollection] = useState<PartialCollection | null>(null);
  const [productPage, setProductPage] = useState(1);
  const [productQuery, setProductQuery] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const periodKey = analyticsPeriodRangeKey(period);

  const resource = useApiResource(
    storeId ? `collection-analytics:${storeId}:${periodKey}:${page}` : null,
    () => getCollectionAnalytics(storeId!, { ...period.range, page, limit: PAGE_SIZE }),
  );
  const overview = useApiResource(
    storeId ? `collection-overview-denominator:${storeId}:${periodKey}` : null,
    () => getOverviewAnalytics(storeId!, period.range),
  );
  const collectionIds = resource.data?.items.map((item) => item.collection.id) ?? [];
  const collectionIdsKey = collectionIds.join(",");
  const behavior = useApiResource(
    storeId && collectionIds.length && store?.pixelInstallation?.status === "ACTIVE"
      ? `collection-behavior-batch:${storeId}:${periodKey}:${collectionIdsKey}`
      : null,
    () => getPixelBehaviorCollectionsBatch(storeId!, collectionIds, period.range),
  );
  const behaviorByCollection = useMemo(
    () => new Map((behavior.data?.items ?? []).map((item) => [item.entityId, item])),
    [behavior.data?.items],
  );
  const productResource = useApiResource(
    storeId && creating ? `collection-create-products:${storeId}:${productPage}` : null,
    () => getProductAnalytics(storeId!, { days: 30, page: productPage, limit: PRODUCT_PICKER_PAGE_SIZE }),
  );

  const items = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return resource.data?.items ?? [];
    return (resource.data?.items ?? []).filter((item) => `${item.collection.title} ${item.collection.handle ?? ""}`.toLowerCase().includes(value));
  }, [query, resource.data?.items]);

  const productOptions = useMemo(() => {
    const value = productQuery.trim().toLowerCase();
    const products = productResource.data?.items ?? [];
    if (!value) return products;
    return products.filter(({ product }) => `${product.title} ${product.vendor ?? ""} ${product.productType ?? ""}`.toLowerCase().includes(value));
  }, [productQuery, productResource.data?.items]);

  if (!store) return null;
  const data = resource.data;
  const canManage = !demoDataOn() && (store.role === "OWNER" || store.role === "ADMIN");
  const storeProductRevenue = overview.data?.profitability.current.netProductRevenue ?? null;
  const periodLabel = analyticsPeriodLabel(period);

  function closeCreator() {
    setCreating(false);
    setCreateError(null);
    setPartialCollection(null);
    setProductQuery("");
    setProductPage(1);
    setSelectedProductIds([]);
  }

  function toggleProduct(productId: string) {
    setSelectedProductIds((current) => current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId]);
  }

  async function submitCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!storeId || !canManage || !cleanTitle || createPending) return;
    if (partialCollection && selectedProductIds.length === 0) {
      setCreateError("Select at least one product to retry adding products, or open the collection and manage it there.");
      return;
    }
    setCreatePending(true);
    setCreateError(null);
    try {
      if (partialCollection) {
        await addProductsToShopifyCollection(storeId, partialCollection.id, selectedProductIds);
        const collectionId = partialCollection.id;
        setTitle("");
        closeCreator();
        router.push(`/app/collections/${collectionId}`);
        void resource.reload();
        return;
      }
      const created = await createShopifyCollection(storeId, cleanTitle);
      if (selectedProductIds.length > 0) {
        try {
          await addProductsToShopifyCollection(storeId, created.collection.id, selectedProductIds);
        } catch (error) {
          setPartialCollection({ id: created.collection.id, title: created.collection.title });
          setCreateError(`The collection was created in Shopify, but the selected products could not be added. ${error instanceof Error ? error.message : "Retry adding the products or open the collection."}`);
          void resource.reload();
          return;
        }
      }
      setTitle("");
      closeCreator();
      router.push(`/app/collections/${created.collection.id}`);
      void resource.reload();
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "Collection could not be created.");
    } finally {
      setCreatePending(false);
    }
  }

  function exportCurrentPage() {
    if (!data) return;
    const header = ["Collection", "Views", "Net revenue", "Revenue share", "Net units", "Return rate", "Products", "Sort state"];
    const rows = items.map((item) => {
      const observed = behaviorByCollection.get(item.collection.id)?.current;
      const returnRate = item.current.soldUnits > 0 ? item.current.refundedUnits / item.current.soldUnits : null;
      const revenueShare = storeProductRevenue && storeProductRevenue > 0 ? item.current.netProductRevenue / storeProductRevenue : null;
      return [item.collection.title, observed?.collectionViewSessions ?? "", item.current.netProductRevenue, revenueShare ?? "", item.current.netUnits, returnRate ?? "", item.collection.productCount, item.collection.sortOrder ?? ""];
    });
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `stride-collections-${data.window.current.from}-${data.window.current.to}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="feature-page collections-page commerce-table-page">
      <PageHeader
        eyebrow="Commerce"
        title="Collections"
        description={data ? `${periodLabel} · ${formatNumber(data.pagination.total)} Shopify collections with sales, storefront views and current membership context.` : "Shopify collections with sales, storefront views and current membership context."}
        actions={
          <div className="flex flex-wrap gap-2">
            <AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={resource.loading} onChange={(next) => { setPeriod(next); setPage(1); }} />
            {canManage ? <button className="primary-button" type="button" onClick={() => creating ? closeCreator() : setCreating(true)}>{creating ? "Cancel" : "Create collection"}</button> : null}
            <button className="secondary-button" type="button" onClick={() => void Promise.all([resource.reload(), overview.reload(), behavior.reload()])}>Refresh</button>
          </div>
        }
      />

      {creating ? (
        <section className="v1-data-surface collection-creator overflow-hidden">
          <form onSubmit={submitCollection}>
            <div className="v1-data-toolbar"><div><span>{partialCollection ? "Finish setup" : "New Shopify collection"}</span><h2>{partialCollection ? partialCollection.title : "Create a collection"}</h2></div></div>
            <div className="grid gap-4 p-5">
              <label className="grid max-w-xl gap-1"><span className="text-xs font-semibold uppercase opacity-60">Collection name</span><input className="rounded-xl border border-[var(--ws-border)] bg-transparent px-3 py-2.5" value={title} disabled={Boolean(partialCollection)} maxLength={255} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Paid social winners" /></label>
              <div className="flex flex-wrap items-center justify-between gap-3"><div><strong>Choose products for this collection</strong><p className="text-xs opacity-60">Selection can span product pages.</p></div><div className="flex flex-wrap items-center gap-3"><strong>{formatNumber(selectedProductIds.length)} selected</strong><label className="v1-search min-w-[240px]"><span aria-hidden="true">⌕</span><input aria-label="Search products for collection" value={productQuery} onChange={(event) => setProductQuery(event.target.value)} placeholder="Search this product page" /></label></div></div>
              {productResource.loading && !productResource.data ? <StatePanel title="Loading products…" /> : null}
              {productResource.error ? <StatePanel tone="error" title="Products could not be loaded." description={productResource.error} /> : null}
              {productResource.data ? (
                <>
                  <div className="grid max-h-[360px] gap-2 overflow-y-auto sm:grid-cols-2">
                    {productOptions.map(({ product }) => {
                      const selected = selectedProductIds.includes(product.id);
                      return <label key={product.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${selected ? "border-[var(--ws-accent)] bg-[var(--ws-accent-soft)]" : "border-[var(--ws-border)]"}`}><input type="checkbox" aria-label={`Select ${product.title}`} checked={selected} onChange={() => toggleProduct(product.id)} /><div className="min-w-0"><strong className="block truncate text-sm"><ProductIdentity productId={product.id} title={product.title} /></strong><span className="block truncate text-xs opacity-60">{product.vendor ?? "Shopify product"}{product.totalInventory != null ? ` · ${formatNumber(product.totalInventory)} inventory` : ""}</span></div></label>;
                    })}
                  </div>
                  <div className="flex items-center justify-between"><span className="text-xs opacity-60">Page {productPage} of {productResource.data.pagination.totalPages || 1}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={productPage <= 1} onClick={() => setProductPage((value) => Math.max(1, value - 1))}>Previous</button><button className="secondary-button" type="button" disabled={!productResource.data.pagination.totalPages || productPage >= productResource.data.pagination.totalPages} onClick={() => setProductPage((value) => value + 1)}>Next</button></div></div>
                </>
              ) : null}
              {createError ? <StatePanel tone="error" title={partialCollection ? "Collection exists, but products need attention." : "Collection could not be created."} description={createError} action={partialCollection ? <Link className="secondary-button" href={`/app/collections/${partialCollection.id}`}>Open collection</Link> : undefined} /> : null}
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--ws-border)] p-4"><button className="secondary-button" type="button" onClick={closeCreator}>Cancel</button><button className="primary-button" type="submit" disabled={createPending || !title.trim() || (Boolean(partialCollection) && selectedProductIds.length === 0)}>{createPending ? "Saving…" : partialCollection ? "Retry adding products" : "Create collection"}</button></div>
          </form>
        </section>
      ) : null}

      {resource.loading && !data ? <StatePanel title="Loading collection performance…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Collection analytics could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}
      {behavior.error ? <StatePanel tone="error" eyebrow="STOREFRONT" title="Collection views are temporarily unavailable." description="Shopify sales remain visible. Metrico will not estimate collection traffic while the exact Pixel read is unavailable." /> : null}

      {data ? (
        <>
          <section className="operating-toolbar" aria-label="Collection controls">
            <div className="operating-toolbar-group">
              <div className="filter-search"><span aria-hidden="true">⌕</span><input aria-label="Search collections on this page" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search collections…" /></div>
              <span className="filter-result-count">{formatNumber(items.length)} shown · {formatNumber(data.pagination.total)} total</span>
            </div>
            <div className="operating-toolbar-group">
              <details className="table-options"><summary>Columns</summary><div className="table-options-menu">{(Object.keys(columns) as ColumnKey[]).map((key) => <label key={key}><input type="checkbox" checked={columns[key]} onChange={() => setColumns((current) => ({ ...current, [key]: !current[key] }))} />{columnLabel(key)}</label>)}</div></details>
              <button className="secondary-button" type="button" onClick={exportCurrentPage}>Export CSV</button>
            </div>
          </section>

          <section className="v1-data-surface collections-table-card commerce-primary-table">
            <div className="v1-data-toolbar">
              <div><span>Shopify + Metrico Pixel</span><h2>Collection performance</h2></div>
              <small className="filter-result-count">Revenue share can overlap across collections.</small>
            </div>
            {items.length ? (
              <div className="table-wrap">
                <table className="v1-analytics-table">
                  <thead><tr><th>Collection</th>{columns.views ? <th>Views</th> : null}<th>Net revenue</th>{columns.revenueShare ? <th>Revenue share</th> : null}{columns.units ? <th>Net units</th> : null}{columns.returnRate ? <th>Return rate</th> : null}{columns.products ? <th>Products</th> : null}{columns.sort ? <th>Sort state</th> : null}<th>Change</th><th /></tr></thead>
                  <tbody>{items.map((item) => {
                    const observed = behaviorByCollection.get(item.collection.id)?.current;
                    const returnRate = item.current.soldUnits > 0 ? item.current.refundedUnits / item.current.soldUnits : null;
                    const revenueShare = storeProductRevenue && storeProductRevenue > 0 ? item.current.netProductRevenue / storeProductRevenue : null;
                    return (
                      <tr key={item.collection.id}>
                        <td><button className="product-row-button" type="button" onClick={() => setSelectedCollectionId(item.collection.id)}><div className="product-cell"><div className="product-avatar">{item.collection.title.slice(0, 1).toUpperCase()}</div><div className="v1-table-primary"><strong>{item.collection.title}</strong><span>{item.collection.handle ? `/${item.collection.handle}` : "Shopify collection"}</span></div></div></button></td>
                        {columns.views ? <td>{observed ? <div className="v1-table-primary"><strong>{formatNumber(observed.collectionViewSessions)}</strong><span>{formatNumber(observed.sessions)} observed sessions</span></div> : store.pixelInstallation?.status === "ACTIVE" && behavior.loading ? "…" : "—"}</td> : null}
                        <td><div className="v1-table-primary"><strong>{formatMoney(item.current.netProductRevenue, data.currency)}</strong><span>{formatMoney(item.current.refunds, data.currency)} refunds</span></div></td>
                        {columns.revenueShare ? <td>{revenueShare == null ? "—" : formatPercent(revenueShare)}</td> : null}
                        {columns.units ? <td>{formatNumber(item.current.netUnits)}</td> : null}
                        {columns.returnRate ? <td>{formatPercent(returnRate)}</td> : null}
                        {columns.products ? <td>{formatNumber(item.collection.productCount)}</td> : null}
                        {columns.sort ? <td>{item.collection.sortOrder ? titleCase(item.collection.sortOrder) : "Default"}</td> : null}
                        <td>{formatChange(item.change.netProductRevenue)}</td>
                        <td><button className="row-action" type="button" onClick={() => setSelectedCollectionId(item.collection.id)}>Quick view →</button></td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
            ) : <StatePanel title="No collections match this page." description="Search applies to the currently loaded analytics page." />}
            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
          </section>
        </>
      ) : null}

      <CollectionQuickViewDrawer collectionId={selectedCollectionId} range={period.range} onClose={() => setSelectedCollectionId(null)} />
    </div>
  );
}

function columnLabel(key: ColumnKey) {
  return ({ views: "Storefront views", revenueShare: "Revenue share", units: "Net units", returnRate: "Return rate", products: "Product count", sort: "Sort state" } as Record<ColumnKey, string>)[key];
}

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  return <div className="table-pagination"><span>{formatNumber(total)} collections · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}
