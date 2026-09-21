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
import {
  addProductsToShopifyCollection,
  createShopifyCollection,
} from "../collection-detail.api";

const PAGE_SIZE = 50;
const PRODUCT_PICKER_PAGE_SIZE = 50;

type PartialCollection = {
  id: string;
  title: string;
};

export function CollectionsScreen() {
  const { store } = useSession();
  const router = useRouter();
  const storeId = store?.id ?? null;
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [partialCollection, setPartialCollection] = useState<PartialCollection | null>(null);
  const [productPage, setProductPage] = useState(1);
  const [productQuery, setProductQuery] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);

  const resource = useApiResource(
    storeId ? `collection-analytics:${storeId}:${page}` : null,
    () => getCollectionAnalytics(storeId!, { days: 30, page, limit: PAGE_SIZE }),
  );
  const productResource = useApiResource(
    storeId && creating ? `collection-create-products:${storeId}:${productPage}` : null,
    () => getProductAnalytics(storeId!, { days: 30, page: productPage, limit: PRODUCT_PICKER_PAGE_SIZE }),
  );

  const items = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return resource.data?.items ?? [];
    return (resource.data?.items ?? []).filter((item) =>
      `${item.collection.title} ${item.collection.handle ?? ""}`.toLowerCase().includes(value),
    );
  }, [query, resource.data?.items]);

  const productOptions = useMemo(() => {
    const value = productQuery.trim().toLowerCase();
    const products = productResource.data?.items ?? [];
    if (!value) return products;
    return products.filter(({ product }) =>
      `${product.title} ${product.vendor ?? ""} ${product.productType ?? ""}`.toLowerCase().includes(value),
    );
  }, [productQuery, productResource.data?.items]);

  if (!store) return null;
  const data = resource.data;
  const canManage = store.role === "OWNER" || store.role === "ADMIN";

  function closeCreator() {
    setCreating(false);
    setCreateError(null);
    setPartialCollection(null);
    setProductQuery("");
    setProductPage(1);
    setSelectedProductIds([]);
  }

  function toggleProduct(productId: string) {
    setSelectedProductIds((current) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId],
    );
  }

  async function submitCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!storeId || !canManage || !cleanTitle || createPending) return;
    if (partialCollection && selectedProductIds.length === 0) {
      setCreateError("Select at least one product to retry the membership update, or open the collection and manage it there.");
      return;
    }

    setCreatePending(true);
    setCreateError(null);

    try {
      if (partialCollection) {
        try {
          await addProductsToShopifyCollection(storeId, partialCollection.id, selectedProductIds);
        } catch (error) {
          setCreateError(
            `The collection already exists in Shopify, but the selected products still could not be added. ${error instanceof Error ? error.message : "Try again or open the collection to manage membership."}`,
          );
          return;
        }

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
          await addProductsToShopifyCollection(
            storeId,
            created.collection.id,
            selectedProductIds,
          );
        } catch (error) {
          setPartialCollection({ id: created.collection.id, title: created.collection.title });
          setCreateError(
            `The collection was created in Shopify, but the selected products could not be added. ${error instanceof Error ? error.message : "Retry the product membership or open the collection."}`,
          );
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

  return (
    <div className="feature-page collections-page">
      <PageHeader
        eyebrow="Commerce"
        title="Collections"
        description="Compare Shopify collection sales and product counts in one clean workspace. Open a collection for its synchronized members and performance detail."
        actions={(
          <div className="flex flex-wrap gap-2">
            {canManage ? (
              <button
                className="primary-button"
                type="button"
                onClick={() => {
                  if (creating) closeCreator();
                  else {
                    setCreating(true);
                    setCreateError(null);
                    setPartialCollection(null);
                  }
                }}
              >
                {creating ? "Cancel" : "Create collection"}
              </button>
            ) : null}
            <button className="secondary-button" type="button" onClick={() => void resource.reload()}>
              Refresh
            </button>
          </div>
        )}
      />

      <nav className="analytics-subnav" aria-label="Commerce workspace views">
        <Link href="/app/products">Products</Link>
        <Link className="active" href="/app/collections">Collections</Link>
        <Link href="/app/inventory">Inventory</Link>
        <Link href="/app/intelligence/product-ads">Product × Ads</Link>
      </nav>

      {creating ? (
        <section className="v1-data-surface overflow-hidden collection-creator">
          <form onSubmit={submitCollection}>
            <div className="border-b border-[var(--ws-border)] p-5">
              <div className="max-w-2xl">
                <span className="text-xs font-semibold uppercase tracking-wide opacity-60">
                  {partialCollection ? "Shopify collection created" : "New Shopify collection"}
                </span>
                <h2 className="mt-1 text-lg font-semibold">
                  {partialCollection ? "Finish adding the selected products" : "Name the collection and choose its products"}
                </h2>
                <p className="mt-1 text-sm opacity-65">
                  {partialCollection
                    ? `${partialCollection.title} already exists in Shopify. Retrying here only updates its product membership; it will not create another collection.`
                    : "One submit creates the collection in Shopify, adds the products you selected, and then opens it in Stride."}
                </p>
              </div>
              <label className="mt-4 block max-w-xl">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide opacity-60">Collection name</span>
                <input
                  className="w-full rounded-xl border border-[var(--ws-border)] bg-transparent px-3 py-2.5 disabled:cursor-not-allowed disabled:opacity-60"
                  autoFocus={!partialCollection}
                  maxLength={255}
                  value={title}
                  disabled={Boolean(partialCollection)}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Paid social winners"
                />
              </label>
            </div>

            <div className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wide opacity-60">Products</span>
                  <h3 className="mt-1 font-semibold">
                    {selectedProductIds.length
                      ? `${formatNumber(selectedProductIds.length)} selected`
                      : "Choose products for this collection"}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedProductIds.length ? (
                    <button
                      className="text-action"
                      type="button"
                      onClick={() => setSelectedProductIds([])}
                    >
                      Clear selection
                    </button>
                  ) : null}
                  <label className="v1-search min-w-[240px]">
                    <span aria-hidden="true">⌕</span>
                    <input
                      aria-label="Search products for collection"
                      value={productQuery}
                      onChange={(event) => setProductQuery(event.target.value)}
                      placeholder="Search products on this page"
                    />
                  </label>
                </div>
              </div>

              {productResource.loading && !productResource.data ? (
                <div className="mt-4"><StatePanel title="Loading products…" /></div>
              ) : null}
              {productResource.error ? (
                <div className="mt-4">
                  <StatePanel
                    tone="error"
                    title="Products could not be loaded."
                    description={productResource.error}
                    action={<button className="secondary-button" type="button" onClick={() => void productResource.reload()}>Retry</button>}
                  />
                </div>
              ) : null}

              {productResource.data ? (
                <>
                  <div className="mt-4 grid max-h-[360px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {productOptions.map(({ product }) => {
                      const selected = selectedProductIds.includes(product.id);
                      return (
                        <label
                          key={product.id}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${selected ? "border-[var(--ws-accent)] bg-[var(--ws-accent-soft)]" : "border-[var(--ws-border)] hover:bg-[var(--ws-hover)]"}`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleProduct(product.id)}
                            aria-label={`Select ${product.title}`}
                          />
                          <div className="min-w-0 flex-1">
                            <strong className="block truncate text-sm">{product.title}</strong>
                            <span className="mt-0.5 block truncate text-xs opacity-60">
                              {[product.vendor, product.productType].filter(Boolean).join(" · ") || "Shopify product"}
                              {product.totalInventory != null ? ` · ${formatNumber(product.totalInventory)} in stock` : ""}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  {!productOptions.length ? (
                    <p className="mt-4 text-sm opacity-65">No products on this page match your search.</p>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ws-border)] pt-4">
                    <span className="text-sm opacity-65">
                      Page {productResource.data.pagination.page}
                      {productResource.data.pagination.totalPages ? ` of ${productResource.data.pagination.totalPages}` : ""}
                      {` · ${formatNumber(productResource.data.pagination.total)} products`}
                    </span>
                    <div className="flex gap-2">
                      <button
                        className="secondary-button"
                        type="button"
                        disabled={productPage <= 1}
                        onClick={() => {
                          setProductPage((value) => Math.max(1, value - 1));
                          setProductQuery("");
                        }}
                      >
                        Previous
                      </button>
                      <button
                        className="secondary-button"
                        type="button"
                        disabled={!productResource.data.pagination.totalPages || productPage >= productResource.data.pagination.totalPages}
                        onClick={() => {
                          setProductPage((value) => value + 1);
                          setProductQuery("");
                        }}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ws-border)] bg-[var(--ws-selected)] px-5 py-4">
              <p className="text-sm opacity-65">
                {partialCollection
                  ? `${partialCollection.title} is already created. Retry will only add the ${formatNumber(selectedProductIds.length)} selected product${selectedProductIds.length === 1 ? "" : "s"}.`
                  : selectedProductIds.length
                    ? `${formatNumber(selectedProductIds.length)} product${selectedProductIds.length === 1 ? "" : "s"} will be added immediately after creation.`
                    : "You can create an empty collection or select products above."}
              </p>
              <div className="flex gap-2">
                <button className="secondary-button" type="button" onClick={closeCreator} disabled={createPending}>Cancel</button>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={createPending || !title.trim() || (Boolean(partialCollection) && selectedProductIds.length === 0)}
                >
                  {createPending
                    ? partialCollection ? "Adding products…" : "Creating collection…"
                    : partialCollection ? "Retry adding products" : "Create collection"}
                </button>
              </div>
            </div>
          </form>

          {createError ? (
            <div className="border-t border-[var(--ws-border)] p-4">
              <StatePanel
                tone="error"
                title={partialCollection ? "Collection exists, but products need attention." : "Collection could not be created."}
                description={createError}
                action={
                  partialCollection ? (
                    <Link className="secondary-button" href={`/app/collections/${partialCollection.id}`}>
                      Open {partialCollection.title}
                    </Link>
                  ) : createError.toLowerCase().includes("write_products") || createError.toLowerCase().includes("reconnect") ? (
                    <Link className="secondary-button" href="/app/integrations">Reconnect Shopify</Link>
                  ) : undefined
                }
              />
            </div>
          ) : null}
        </section>
      ) : null}

      {resource.loading && !resource.data ? <StatePanel title="Loading collection performance…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Collection analytics could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="SHOPIFY" /><strong>{data.window.current.from} → {data.window.current.to}</strong><span>Last 30 days</span></div>
            <div className="v1-context-caveat"><span>Collection membership</span><strong>Current Shopify snapshot</strong></div>
          </section>

          <section className="v1-data-surface collections-table-card">
            <div className="v1-data-toolbar">
              <div><span>Shopify collections</span><h2>{formatNumber(data.pagination.total)} collections</h2></div>
              <label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label="Search collections on this page" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search collections" /></label>
            </div>

            {items.length ? (
              <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Collection</th><th>Products</th><th>Net revenue</th><th>Orders</th><th>Net units</th><th>Refunds</th><th>Revenue change</th><th>Order change</th><th /></tr></thead><tbody>
                {items.map((item) => <tr key={item.collection.id}><td><div className="product-cell"><div className="product-avatar">{item.collection.title.slice(0, 1).toUpperCase()}</div><div className="v1-table-primary"><Link href={`/app/collections/${item.collection.id}`}><strong>{item.collection.title}</strong></Link><span>{item.collection.handle ? `/${item.collection.handle}` : "Shopify collection"}</span></div></div></td><td>{formatNumber(item.collection.productCount)}</td><td>{formatMoney(item.current.netProductRevenue, data.currency)}</td><td>{formatNumber(item.current.orderCount)}</td><td>{formatNumber(item.current.netUnits)}</td><td>{formatMoney(item.current.refunds, data.currency)}</td><td>{formatChange(item.change.netProductRevenue)}</td><td>{formatChange(item.change.orderCount)}</td><td><Link className="row-action" href={`/app/collections/${item.collection.id}`}>Open →</Link></td></tr>)}
              </tbody></table></div>
            ) : <StatePanel title="No collections match this page." description="Search applies to the currently loaded analytics page." />}

            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
          </section>

          <p className="data-footnote compact">Historical sales use the collection membership Shopify reports today. If products move between collections, Stride does not pretend the current membership was always true.</p>
        </>
      ) : null}
    </div>
  );
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} collections · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}
