"use client";

import { demoDataOn } from "@/shared/lib/demo-guard";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { formatNumber, relativeTime } from "@/shared/lib/format";
import { getProductAnalytics } from "../analytics.api";
import {
  addProductsToShopifyCollection,
  getCollectionAnalyticsDetail,
} from "../collection-detail.api";
import type { CollectionAnalyticsDetail } from "../collection-detail.types";

const PAGE_SIZE = 50;
const PICKER_LIMIT = 100;

export function CollectionDetailScreen({ collectionId }: { collectionId: string }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [page, setPage] = useState(1);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addNotice, setAddNotice] = useState<string | null>(null);
  const detail = useApiResource<CollectionAnalyticsDetail>(
    storeId ? `collection-detail:${storeId}:${collectionId}:${page}` : null,
    () => getCollectionAnalyticsDetail(storeId!, collectionId, page, PAGE_SIZE),
  );
  const products = useApiResource(
    storeId && pickerOpen ? `collection-product-picker:${storeId}` : null,
    () => getProductAnalytics(storeId!, { days: 30, page: 1, limit: PICKER_LIMIT }),
  );

  if (!store) return null;
  const canManage = !demoDataOn() && (store.role === "OWNER" || store.role === "ADMIN");

  if (detail.loading && !detail.data) {
    return <div className="feature-page"><PageHeader eyebrow="Commerce · Collection" title="Loading collection…" description="Reading current Shopify collection membership." /><StatePanel title="Loading collection products…" /></div>;
  }
  if (detail.error || !detail.data) {
    return <div className="feature-page"><PageHeader eyebrow="Commerce · Collection" title="Collection" description="Current Shopify collection membership." actions={<Link className="secondary-button" href="/app/collections">Back to collections</Link>} /><StatePanel tone="error" title="Collection could not be loaded." description={detail.error ?? "The collection is unavailable."} action={<button className="secondary-button" type="button" onClick={() => void detail.reload()}>Retry</button>} /></div>;
  }

  const data = detail.data;
  const collection = data.collection;
  const tracked = data.products.filter((product) => product.tracksInventory);
  const lowOrOut = tracked.filter((product) => Number(product.totalInventory ?? 0) <= 5).length;
  const description = plainText(collection.descriptionHtml);
  const currentPageIds = new Set(data.products.map((product) => product.id));
  const pickerNeedle = pickerQuery.trim().toLowerCase();
  const pickerItems = (products.data?.items ?? []).filter((item) => {
    if (currentPageIds.has(item.product.id)) return false;
    if (!pickerNeedle) return true;
    return `${item.product.title} ${item.product.vendor ?? ""} ${item.product.productType ?? ""}`.toLowerCase().includes(pickerNeedle);
  });

  function toggleProduct(productId: string) {
    setSelectedProductIds((current) => current.includes(productId)
      ? current.filter((id) => id !== productId)
      : [...current, productId]);
  }

  async function addSelectedProducts() {
    if (!storeId || !canManage || selectedProductIds.length === 0) return;
    setAdding(true);
    setAddError(null);
    setAddNotice(null);
    try {
      const result = await addProductsToShopifyCollection(storeId, collectionId, selectedProductIds);
      setSelectedProductIds([]);
      setPickerOpen(false);
      setPage(1);
      await detail.reload();
      setAddNotice(result.added === 0 ? "Those products were already in the collection." : `${formatNumber(result.added)} product${result.added === 1 ? "" : "s"} added to Shopify.`);
    } catch (error) {
      setAddError(errorMessage(error, "Products could not be added to this collection"));
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Commerce · Collection"
        title={collection.title}
        description={description || `Inspect the ${formatNumber(collection.productCount)} products currently synchronized in this Shopify collection.`}
        actions={<div className="flex flex-wrap gap-2"><Link className="secondary-button" href="/app/collections">Back to collections</Link>{canManage ? <button className="primary-button" type="button" onClick={() => { setPickerOpen((value) => !value); setAddError(null); setAddNotice(null); }}>Add products</button> : null}<button className="secondary-button" type="button" onClick={() => void detail.reload()}>Refresh</button></div>}
      />

      {addError ? <StatePanel tone="error" title="Collection was not changed." description={addError} /> : null}
      {addNotice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Shopify collection</span><strong>{addNotice}</strong></div></div> : null}

      <section className="v1-context-bar">
        <div className="v1-context-main"><SourceBadge source="SHOPIFY" /><strong>{collection.handle ? `/${collection.handle}` : collection.shopifyCollectionId}</strong><span>{formatNumber(collection.productCount)} current products</span></div>
        <div className="v1-context-caveat"><span>Membership snapshot</span><strong>{data.membershipSnapshot}</strong>{collection.shopifyUpdatedAt ? <span>updated {relativeTime(collection.shopifyUpdatedAt)}</span> : null}</div>
      </section>

      <section className="analytics-kpi-grid">
        <CollectionKpi label="Products" value={formatNumber(collection.productCount)} detail="Current synchronized membership" />
        <CollectionKpi label="Inventory tracked on page" value={formatNumber(tracked.length)} detail={`Current page of ${formatNumber(data.pagination.total)} products`} />
        <CollectionKpi label="Low / out on page" value={formatNumber(lowOrOut)} detail="Tracked total inventory ≤ 5 on this page" />
        <CollectionKpi label="Sort order" value={collection.sortOrder ?? "Shopify default"} detail="Provider collection ordering" />
      </section>

      {pickerOpen && canManage ? (
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Manage membership</span><h2>Add products to {collection.title}</h2></div><SourceBadge source="SHOPIFY" /></div>
          <div className="filter-bar">
            <div className="filter-search"><span aria-hidden="true">⌕</span><input aria-label="Search products to add" placeholder="Search the first 100 products" value={pickerQuery} onChange={(event) => setPickerQuery(event.target.value)} /></div>
            <span className="filter-result-count">{formatNumber(selectedProductIds.length)} selected</span>
          </div>
          {products.loading && !products.data ? <StatePanel title="Loading products…" /> : products.error ? <StatePanel tone="error" title="Products could not be loaded." description={products.error} action={<button className="secondary-button" onClick={() => void products.reload()}>Retry</button>} /> : pickerItems.length ? (
            <div className="max-h-96 overflow-auto border-y border-[var(--ws-border)]">
              {pickerItems.map((item) => {
                const checked = selectedProductIds.includes(item.product.id);
                return <label className="flex cursor-pointer items-center justify-between gap-4 border-b border-[var(--ws-border)] px-4 py-3 last:border-b-0" key={item.product.id}><div className="flex min-w-0 items-center gap-3"><input type="checkbox" checked={checked} onChange={() => toggleProduct(item.product.id)} /><div className="table-primary"><strong><ProductIdentity productId={item.product.id} title={item.product.title} /></strong><span>{item.product.vendor ?? "No vendor"}{item.product.productType ? ` · ${item.product.productType}` : ""}</span></div></div><StatusBadge status={item.product.status} /></label>;
              })}
            </div>
          ) : <StatePanel title="No products match this picker." description="Products already visible on the current collection page are hidden from this list. The backend also ignores duplicate memberships safely." />}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4"><p className="text-sm opacity-65">This writes the membership to Shopify first, then updates Metrico&apos;s local collection membership.</p><div className="flex gap-2"><button className="secondary-button" type="button" disabled={adding} onClick={() => { setPickerOpen(false); setSelectedProductIds([]); }}>Cancel</button><button className="primary-button" type="button" disabled={adding || selectedProductIds.length === 0} onClick={() => void addSelectedProducts()}>{adding ? "Adding…" : `Add ${selectedProductIds.length || ""} selected`}</button></div></div>
        </section>
      ) : null}

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Current membership</span><h2>Products in {collection.title}</h2></div><span className="text-sm opacity-60">{formatNumber(data.products.length)} shown · {formatNumber(data.pagination.total)} total</span></div>
        {data.products.length ? (
          <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Position</th><th>Product</th><th>Status</th><th>Vendor</th><th>Type</th><th>Inventory</th><th /></tr></thead><tbody>{data.products.map((product, index) => {
            const inventory = product.tracksInventory ? Number(product.totalInventory ?? 0) : null;
            const tone = inventory == null ? "neutral" : inventory <= 0 ? "danger" : inventory <= 5 ? "warn" : "good";
            return <tr key={product.id}><td>{product.position ?? ((data.pagination.page - 1) * data.pagination.limit) + index + 1}</td><td><div className="v1-table-primary"><strong><ProductIdentity productId={product.id} title={product.title} /></strong><span>{product.handle ?? product.shopifyProductId}</span></div></td><td><StatusBadge status={product.status} /></td><td>{product.vendor ?? "—"}</td><td>{product.productType ?? "—"}</td><td>{inventory == null ? <StatusBadge status="UNTRACKED" tone="neutral" /> : <StatusBadge status={formatNumber(inventory)} tone={tone} />}</td><td><Link className="row-action" href={`/app/business?tab=products&productId=${product.id}`}>Inspect product ↗</Link></td></tr>;
          })}</tbody></table></div>
        ) : <StatePanel title="This collection has no synchronized products on this page." description="If Shopify recently changed the collection, run a Shopify sync and refresh this page." />}
        <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">Page {data.pagination.page} of {data.pagination.totalPages}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={data.pagination.page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button><button className="secondary-button" type="button" disabled={data.pagination.page >= data.pagination.totalPages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>
      </section>

      <p className="data-footnote compact">Collection membership is Shopify current state. Metrico does not reconstruct historical collection membership from today&apos;s membership list.</p>
    </div>
  );
}

function CollectionKpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="analytics-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function plainText(html: string | null) {
  if (!html) return "";
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
