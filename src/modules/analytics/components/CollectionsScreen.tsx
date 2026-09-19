"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { getCollectionAnalytics, getProductAnalytics } from "../analytics.api";
import { formatChange } from "../analytics.formatters";
import { createShopifyCollection } from "../collection-detail.api";

const PAGE_SIZE = 50;
const CREATE_PRODUCT_LIMIT = 100;

export function CollectionsScreen() {
  const { store } = useSession();
  const router = useRouter();
  const storeId = store?.id ?? null;
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const resource = useApiResource(
    storeId ? `collection-analytics:${storeId}:${page}` : null,
    () => getCollectionAnalytics(storeId!, { days: 30, page, limit: PAGE_SIZE }),
  );
  const products = useApiResource(
    storeId && creating ? `collection-create-products:${storeId}` : null,
    () => getProductAnalytics(storeId!, { days: 30, page: 1, limit: CREATE_PRODUCT_LIMIT }),
  );

  const items = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return resource.data?.items ?? [];
    return (resource.data?.items ?? []).filter((item) => `${item.collection.title} ${item.collection.handle ?? ""}`.toLowerCase().includes(value));
  }, [query, resource.data?.items]);
  const selectableProducts = useMemo(() => {
    const value = productQuery.trim().toLowerCase();
    const rows = products.data?.items ?? [];
    if (!value) return rows;
    return rows.filter((item) => `${item.product.title} ${item.product.handle ?? ""} ${item.product.vendor ?? ""}`.toLowerCase().includes(value));
  }, [productQuery, products.data?.items]);

  if (!store) return null;
  const data = resource.data;
  const canManage = store.role === "OWNER" || store.role === "ADMIN";

  function toggleProduct(productId: string) {
    setSelectedProductIds((current) => current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId]);
  }

  function closeCreate() {
    setCreating(false);
    setTitle("");
    setProductQuery("");
    setSelectedProductIds([]);
    setCreateError(null);
  }

  async function submitCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!storeId || !canManage || !cleanTitle || createPending) return;
    setCreatePending(true);
    setCreateError(null);
    try {
      const created = await createShopifyCollection(storeId, cleanTitle, selectedProductIds);
      closeCreate();
      await resource.reload();
      router.push(`/app/collections/${created.collection.id}`);
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "Collection could not be created.");
    } finally {
      setCreatePending(false);
    }
  }

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Commerce"
        title="Collections"
        description="Shopify collection performance using the current membership snapshot. Create a collection with its initial products without leaving Stride."
        actions={<div className="flex flex-wrap gap-2">{canManage ? <button className="primary-button" type="button" onClick={() => { if (creating) closeCreate(); else setCreating(true); }}>{creating ? "Cancel" : "Create collection"}</button> : null}<button className="secondary-button" type="button" onClick={() => void resource.reload()}>Refresh</button></div>}
      />

      {creating ? (
        <section className="v1-data-surface collection-create-surface">
          <form onSubmit={submitCollection}>
            <div className="collection-create-header">
              <label><span>Collection name</span><input autoFocus maxLength={255} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Fall winners" /></label>
              <div><span>Selected products</span><strong>{formatNumber(selectedProductIds.length)}</strong></div>
            </div>

            <div className="collection-product-picker">
              <div className="collection-product-picker-head"><div><strong>Add products</strong><span>The selected products are created as the collection’s initial Shopify membership.</span></div><label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label="Search products for collection" value={productQuery} onChange={(event) => setProductQuery(event.target.value)} placeholder="Search products" /></label></div>
              {products.error ? <StatePanel tone="error" title="Products could not be loaded." description={products.error} action={<button className="secondary-button" type="button" onClick={() => void products.reload()}>Retry</button>} />
                : products.loading && !products.data ? <div className="v1-table-skeleton"><i /><i /><i /><i /></div>
                : selectableProducts.length ? <div className="collection-product-list">{selectableProducts.map((item) => { const selected = selectedProductIds.includes(item.product.id); return <label className={selected ? "selected" : ""} key={item.product.id}><input type="checkbox" checked={selected} onChange={() => toggleProduct(item.product.id)} /><span><strong>{item.product.title}</strong><small>{item.product.vendor ?? item.product.productType ?? item.product.handle ?? "Shopify product"}</small></span><em>{selected ? "Added" : "Add"}</em></label>; })}</div>
                : <StatePanel title="No products match this search." />}
              {products.data && products.data.pagination.total > CREATE_PRODUCT_LIMIT ? <p className="data-footnote compact">Showing the first {CREATE_PRODUCT_LIMIT} catalog products. Use search after catalog ordering or create the collection and manage larger membership in Shopify.</p> : null}
            </div>

            <div className="collection-create-footer"><p>This writes the collection and selected membership to Shopify. Existing installations may need one reconnect to approve <code>write_products</code>.</p><button className="primary-button" type="submit" disabled={createPending || !title.trim()}>{createPending ? "Creating in Shopify…" : `Create collection${selectedProductIds.length ? ` with ${selectedProductIds.length} products` : ""}`}</button></div>
          </form>
          {createError ? <div className="p-4 pt-0"><StatePanel tone="error" title="Collection could not be created." description={createError} action={createError.toLowerCase().includes("write_products") || createError.toLowerCase().includes("reconnect") ? <Link className="secondary-button" href="/app/integrations">Reconnect Shopify</Link> : undefined} /></div> : null}
        </section>
      ) : null}

      {resource.loading && !resource.data ? <StatePanel title="Loading collection performance…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Collection analytics could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? <>
        <section className="v1-context-bar"><div className="v1-context-main"><SourceBadge source="SHOPIFY" /><strong>{data.window.current.from} → {data.window.current.to}</strong><span>Historical order performance</span></div><div className="v1-context-caveat"><span>Membership</span><strong>{data.membershipSnapshot}</strong></div></section>
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Shopify</span><h2>{formatNumber(data.pagination.total)} collections</h2></div><label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label="Search collections on this page" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search this page" /></label></div>
          {items.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Collection</th><th>Products</th><th>Net revenue</th><th>Orders</th><th>Net units</th><th>Refunds</th><th>Revenue change</th><th>Order change</th><th /></tr></thead><tbody>{items.map((item) => <tr key={item.collection.id}><td><div className="v1-table-primary"><Link href={`/app/collections/${item.collection.id}`}><strong>{item.collection.title}</strong></Link><span>{item.collection.handle ?? item.collection.shopifyCollectionId}</span></div></td><td>{formatNumber(item.collection.productCount)}</td><td>{formatMoney(item.current.netProductRevenue, data.currency)}</td><td>{formatNumber(item.current.orderCount)}</td><td>{formatNumber(item.current.netUnits)}</td><td>{formatMoney(item.current.refunds, data.currency)}</td><td>{formatChange(item.change.netProductRevenue)}</td><td>{formatChange(item.change.orderCount)}</td><td><Link className="row-action" href={`/app/collections/${item.collection.id}`}>Inspect ↗</Link></td></tr>)}</tbody></table></div> : <StatePanel title="No collections match this page." description="Search applies to the currently loaded analytics page." />}
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
        </section>
        <p className="data-footnote compact">Historical metrics use the current collection membership snapshot. Product moves between collections are not reconstructed as historical membership unless Shopify provides that fact. Methodology: {data.methodology.replaceAll("_", " ").toLowerCase()}.</p>
      </> : null}
    </div>
  );
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} collections · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}
