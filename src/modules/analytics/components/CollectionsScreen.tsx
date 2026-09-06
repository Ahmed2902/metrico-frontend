"use client";

import { useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { getCollectionAnalytics } from "../analytics.api";
import { formatChange } from "../analytics.formatters";

const PAGE_SIZE = 50;

export function CollectionsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const resource = useApiResource(
    storeId ? `collection-analytics:${storeId}:${page}` : null,
    () => getCollectionAnalytics(storeId!, { days: 30, page, limit: PAGE_SIZE }),
  );
  const items = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return resource.data?.items ?? [];
    return (resource.data?.items ?? []).filter((item) => `${item.collection.title} ${item.collection.handle ?? ""}`.toLowerCase().includes(value));
  }, [query, resource.data?.items]);

  if (!store) return null;
  const data = resource.data;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Commerce · collections"
        title="Collection intelligence"
        description="Historical Shopify order cohorts rolled up through current collection membership. The current-membership limitation stays explicit rather than pretending Stride reconstructed historical merchandising."
        actions={<button className="secondary-button" type="button" onClick={() => void resource.reload()}>Refresh</button>}
      />

      {resource.loading ? <StatePanel title="Building collection performance…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Collection analytics could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="SHOPIFY" /><strong>{data.window.current.from} → {data.window.current.to}</strong><span>{data.methodology.replaceAll("_", " ").toLowerCase()}</span></div>
            <div className="v1-context-caveat"><span>Membership snapshot</span><strong>{data.membershipSnapshot}</strong></div>
          </section>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Shopify collections</span><h2>{formatNumber(data.pagination.total)} collections</h2></div>
              <label className="v1-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search collections" /></label>
            </div>

            {items.length ? (
              <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Collection</th><th>Products</th><th>Net revenue</th><th>Orders</th><th>Net units</th><th>Refunds</th><th>Revenue change</th><th>Order change</th></tr></thead><tbody>
                {items.map((item) => <tr key={item.collection.id}><td><div className="v1-table-primary"><strong>{item.collection.title}</strong><span>{item.collection.handle ?? item.collection.shopifyCollectionId}</span></div></td><td>{formatNumber(item.collection.productCount)}</td><td>{formatMoney(item.current.netProductRevenue, data.currency)}</td><td>{formatNumber(item.current.orderCount)}</td><td>{formatNumber(item.current.netUnits)}</td><td>{formatMoney(item.current.refunds, data.currency)}</td><td>{formatChange(item.change.netProductRevenue)}</td><td>{formatChange(item.change.orderCount)}</td></tr>)}
              </tbody></table></div>
            ) : <StatePanel title="No collections match this page." />}

            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
          </section>

          <StatePanel eyebrow="METHODOLOGY" title="Historical metrics use current collection membership." description="If a product moved between collections during the selected period, Stride does not claim to know the old membership unless Shopify provides a historical membership fact. This view therefore labels the snapshot as CURRENT." />
        </>
      ) : null}
    </div>
  );
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} collections · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}
