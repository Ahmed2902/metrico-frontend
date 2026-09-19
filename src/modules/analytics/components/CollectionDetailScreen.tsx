"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, relativeTime } from "@/shared/lib/format";
import { getCollectionAnalyticsDetail } from "../collection-detail.api";
import type { CollectionAnalyticsDetail } from "../collection-detail.types";

const PAGE_SIZE = 50;

export function CollectionDetailScreen({ collectionId }: { collectionId: string }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [page, setPage] = useState(1);
  const detail = useApiResource<CollectionAnalyticsDetail>(
    storeId ? `collection-detail:${storeId}:${collectionId}:${page}` : null,
    () => getCollectionAnalyticsDetail(storeId!, collectionId, page, PAGE_SIZE),
  );

  if (!store) return null;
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

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Commerce · Collection"
        title={collection.title}
        description={description || `Inspect the ${formatNumber(collection.productCount)} products currently synchronized in this Shopify collection.`}
        actions={<div className="flex flex-wrap gap-2"><Link className="secondary-button" href="/app/collections">Back to collections</Link><button className="secondary-button" type="button" onClick={() => void detail.reload()}>Refresh</button></div>}
      />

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

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Current membership</span><h2>Products in {collection.title}</h2></div><span className="text-sm opacity-60">{formatNumber(data.products.length)} shown · {formatNumber(data.pagination.total)} total</span></div>
        {data.products.length ? (
          <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Position</th><th>Product</th><th>Status</th><th>Vendor</th><th>Type</th><th>Inventory</th><th /></tr></thead><tbody>{data.products.map((product, index) => {
            const inventory = product.tracksInventory ? Number(product.totalInventory ?? 0) : null;
            const tone = inventory == null ? "neutral" : inventory <= 0 ? "danger" : inventory <= 5 ? "warn" : "good";
            return <tr key={product.id}><td>{product.position ?? ((data.pagination.page - 1) * data.pagination.limit) + index + 1}</td><td><div className="v1-table-primary"><strong>{product.title}</strong><span>{product.handle ?? product.shopifyProductId}</span></div></td><td><StatusBadge status={product.status} /></td><td>{product.vendor ?? "—"}</td><td>{product.productType ?? "—"}</td><td>{inventory == null ? <StatusBadge status="UNTRACKED" tone="neutral" /> : <StatusBadge status={formatNumber(inventory)} tone={tone} />}</td><td><Link className="row-action" href={`/app/products/${product.id}`}>Inspect product ↗</Link></td></tr>;
          })}</tbody></table></div>
        ) : <StatePanel title="This collection has no synchronized products on this page." description="If Shopify recently changed the collection, run a Shopify sync and refresh this page." />}
        <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">Page {data.pagination.page} of {data.pagination.totalPages}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={data.pagination.page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button><button className="secondary-button" type="button" disabled={data.pagination.page >= data.pagination.totalPages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>
      </section>

      <p className="data-footnote compact">Collection membership is Shopify current state. Stride does not reconstruct historical collection membership from today&apos;s membership list.</p>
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
