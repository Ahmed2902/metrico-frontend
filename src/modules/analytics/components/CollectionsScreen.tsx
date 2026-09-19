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
const PRODUCT_PICKER_LIMIT = 100;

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
    storeId && creating ? `collection-product-picker:${storeId}` : null,
    () => getProductAnalytics(storeId!, { days: 30, page: 1, limit: PRODUCT_PICKER_LIMIT }),
  );

  const items = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return resource.data?.items ?? [];
    return (resource.data?.items ?? []).filter((item) => `${item.collection.title} ${item.collection.handle ?? ""}`.toLowerCase().includes(value));
  }, [query, resource.data?.items]);

  const productChoices = useMemo(() => {
    const value = productQuery.trim().toLowerCase();
    const rows = products.data?.items ?? [];
    if (!value) return rows;
    return rows.filter((item) => `${item.product.title} ${item.product.vendor ?? ""} ${item.product.productType ?? ""}`.toLowerCase().includes(value));
  }, [productQuery, products.data?.items]);

  if (!store) return null;
  const data = resource.data;
  const canManage = store.role === "OWNER" || store.role === "ADMIN";

  function toggleProduct(productId: string) {
    setSelectedProductIds((current) => current.includes(productId)
      ? current.filter((id) => id !== productId)
      : [...current, productId]);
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
        description="Shopify collection performance using the current collection membership snapshot. Open a collection to inspect every synchronized member."
        actions={<div className="flex flex-wrap gap-2">{canManage ? <button className="primary-button" type="button" onClick={() => { if (creating) closeCreate(); else setCreating(true); }}>{creating ? "Cancel" : "Create collection"}</button> : null}<button className="secondary-button" type="button" onClick={() => void resource.reload()}>Refresh</button></div>}
      />

      {creating ? (
        <section className="v1-data-surface">
          <form onSubmit={submitCollection}>
            <div className="grid gap-4 p-4 lg:grid-cols-[minmax(260px,.75fr)_minmax(360px,1.25fr)]">
              <div className="surface-card p-5">
                <label><span className="mb-1 block text-xs font-semibold uppercase tracking-wide opacity-60">New Shopify collection</span><input className="w-full rounded-xl border border-[var(--ws-border)] bg-transparent px-3 py-2" autoFocus maxLength={255} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Collection title" /></label>
                <p className="mt-3 text-sm opacity-65">Stride creates this collection in Shopify. You can optionally choose products here; those memberships are written to Shopify before the new collection opens in Stride.</p>
                <div className="mt-5 rounded-xl border border-[var(--ws-border)] p-4">
                  <span className="text-xs font-semibold uppercase tracking-wide opacity-60">Selected products</span>
                  <strong className="mt-1 block text-2xl">{formatNumber(selectedProductIds.length)}</strong>
                  <small className="opacity-65">You can also create an empty collection and manage membership later in Shopify.</small>
                </div>
                <button className="primary-button mt-5 w-full" type="submit" disabled={createPending || !title.trim()}>{createPending ? "Creating in Shopify…" : selectedProductIds.length ? `Create with ${selectedProductIds.length} products` : "Create empty collection"}</button>
              </div>

              <div className="surface-card overflow-hidden">
                <div className="border-b border-[var(--ws-border)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3"><div><span className="text-xs font-semibold uppercase tracking-wide opacity-60">Products</span><strong className="mt-1 block">Choose initial collection members</strong></div>{selectedProductIds.length ? <button className="text-action" type="button" onClick={() => setSelectedProductIds([])}>Clear selection</button> : null}</div>
                  <input className="mt-3 w-full rounded-xl border border-[var(--ws-border)] bg-transparent px-3 py-2" aria-label="Search products for collection" value={productQuery} onChange={(event) => setProductQuery(event.target.value)} placeholder="Search products" />
                </div>
                {products.loading && !products.data ? <StatePanel title="Loading products…" />
                  : products.error ? <StatePanel tone="error" title="Products could not be loaded." description={products.error} action={<button className="secondary-button" type="button" onClick={() => void products.reload()}>Retry</button>} />
                  : productChoices.length ? (
                    <div className="max-h-[420px] overflow-y-auto p-2">
                      {productChoices.map((item) => {
                        const checked = selectedProductIds.includes(item.product.id);
                        return (
                          <label className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 hover:bg-[var(--ws-surface-soft)] ${checked ? "bg-[var(--ws-surface-soft)]" : ""}`} key={item.product.id}>
                            <input type="checkbox" checked={checked} onChange={() => toggleProduct(item.product.id)} />
                            <span className="min-w-0 flex-1"><strong className="block truncate">{item.product.title}</strong><small className="block truncate opacity-60">{item.product.vendor ?? "No vendor"}{item.product.productType ? ` · ${item.product.productType}` : ""}</small></span>
                            <span className="text-xs opacity-60">{item.product.tracksInventory ? `${formatNumber(Number(item.product.totalInventory ?? 0))} in stock` : "Untracked"}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : <StatePanel title="No products match this search." />}
                {products.data && products.data.pagination.total > PRODUCT_PICKER_LIMIT ? <div className="border-t border-[var(--ws-border)] px-4 py-3 text-xs opacity-65">Showing the first {PRODUCT_PICKER_LIMIT} catalog products. Use search after narrowing the catalog or manage larger collection membership in Shopify.</div> : null}
              </div>
            </div>
            <div className="border-t border-[var(--ws-border)] px-4 py-3 text-sm opacity-65">Existing installations may need one Shopify reconnect to approve the <code>write_products</code> collection-management permission.</div>
          </form>
          {createError ? <div className="p-4 pt-0"><StatePanel tone="error" title="Collection could not be created." description={createError} action={createError.toLowerCase().includes("write_products") || createError.toLowerCase().includes("reconnect") ? <Link className="secondary-button" href="/app/integrations">Reconnect Shopify</Link> : undefined} /></div> : null}
        </section>
      ) : null}

      {resource.loading && !resource.data ? <StatePanel title="Loading collection performance…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Collection analytics could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="SHOPIFY" /><strong>{data.window.current.from} → {data.window.current.to}</strong><span>Historical order performance</span></div>
            <div className="v1-context-caveat"><span>Membership</span><strong>{data.membershipSnapshot}</strong></div>
          </section>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Shopify</span><h2>{formatNumber(data.pagination.total)} collections</h2></div>
              <label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label="Search collections on this page" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search this page" /></label>
            </div>

            {items.length ? (
              <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Collection</th><th>Products</th><th>Net revenue</th><th>Orders</th><th>Net units</th><th>Refunds</th><th>Revenue change</th><th>Order change</th><th /></tr></thead><tbody>
                {items.map((item) => <tr key={item.collection.id}><td><div className="v1-table-primary"><Link href={`/app/collections/${item.collection.id}`}><strong>{item.collection.title}</strong></Link><span>{item.collection.handle ?? item.collection.shopifyCollectionId}</span></div></td><td>{formatNumber(item.collection.productCount)}</td><td>{formatMoney(item.current.netProductRevenue, data.currency)}</td><td>{formatNumber(item.current.orderCount)}</td><td>{formatNumber(item.current.netUnits)}</td><td>{formatMoney(item.current.refunds, data.currency)}</td><td>{formatChange(item.change.netProductRevenue)}</td><td>{formatChange(item.change.orderCount)}</td><td><Link className="row-action" href={`/app/collections/${item.collection.id}`}>Inspect ↗</Link></td></tr>)}
              </tbody></table></div>
            ) : <StatePanel title="No collections match this page." description="Search applies to the currently loaded analytics page." />}

            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
          </section>

          <p className="data-footnote compact">Historical metrics use the current collection membership snapshot. Product moves between collections are not backfilled as historical membership unless Shopify provides that fact. Methodology: {data.methodology.replaceAll("_", " ").toLowerCase()}.</p>
        </>
      ) : null}
    </div>
  );
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} collections · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}
