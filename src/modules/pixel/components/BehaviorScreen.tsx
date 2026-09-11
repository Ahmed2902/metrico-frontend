"use client";

import Link from "next/link";
import { useState } from "react";
import { AnalyticsKpi } from "@/modules/analytics/components/AnalyticsKpi";
import { formatChange, formatPercent } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import {
  getPixelBehaviorCollections,
  getPixelBehaviorLandingPages,
  getPixelBehaviorOverview,
  getPixelBehaviorProducts,
} from "../pixel.api";
import { pixelLiveRange } from "../pixel-live-range";
import type { PixelBehaviorDimension, PixelBehaviorDimensionItem, PixelBehaviorList } from "../pixel.types";

const PAGE_SIZE = 30;

type DimensionTab = "PRODUCT" | "COLLECTION" | "LANDING_PAGE";

export function BehaviorScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [dimension, setDimension] = useState<DimensionTab>("PRODUCT");
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");

  const pixel = store?.pixelInstallation ?? null;
  const installed = pixel?.status === "ACTIVE";
  const range = pixelLiveRange(store?.ianaTimezone ?? "UTC", 30);
  const rangeKey = `${range.from}:${range.to}`;
  const overview = useApiResource(
    storeId && installed ? `pixel-behavior-overview:${storeId}:${rangeKey}` : null,
    () => getPixelBehaviorOverview(storeId!, range),
  );
  const list = useApiResource<PixelBehaviorList>(
    storeId && installed ? `pixel-behavior:${storeId}:${dimension}:${page}:${rangeKey}` : null,
    () => loadDimension(storeId!, dimension, page, range),
  );

  if (!store) return null;

  const report = overview.data;
  const quality = report?.dataQuality ?? list.data?.dataQuality;
  const current = report?.current;
  const needle = query.trim().toLowerCase();
  const items = (list.data?.items ?? []).filter((item) => dimensionLabel(item, dimension).toLowerCase().includes(needle));

  return (
    <div className="feature-page v1-meta-hierarchy behavior-live-page">
      <PageHeader
        eyebrow="First-party storefront evidence"
        title="Storefront Behavior"
        description="Live observed Shopify storefront sessions, product interaction and checkout progression from Stride Pixel."
        actions={<><Link className="primary-button" href="/app/behavior/sessions">Session explorer</Link><Link className="secondary-button" href="/app/attribution">Journey attribution</Link><Link className="secondary-button" href="/app/integrations">Pixel setup</Link><button className="secondary-button" type="button" disabled={!installed} onClick={() => void Promise.all([overview.reload(), list.reload()])}>Refresh</button></>}
      />

      {!installed ? (
        <StatePanel
          eyebrow="STRIDE PIXEL REQUIRED"
          title={!pixel ? "Install Stride Pixel to collect first-party storefront behavior." : `Stride Pixel is ${titleCase(pixel.status)}.`}
          description={pixel?.lastError ?? "Behavior analytics become available after the Shopify Web Pixel is active and eligible customer events have been materialized."}
          action={<Link className="primary-button" href="/app/integrations">Open Pixel setup</Link>}
        />
      ) : null}

      {installed ? (
        <>
          <section className="v1-context-bar behavior-live-bar">
            <div className="v1-context-main">
              <SourceBadge source="STRIDE" label="Pixel observed" />
              <strong>Live 30-day behavior · includes today</strong>
              <span>{range.from} → {range.to} · last storefront event {relativeTime(pixel?.lastEventAt)}</span>
            </div>
            <div className="v1-context-caveat">
              <StatusBadge status={quality?.state ?? "LOADING"} tone={quality?.state === "READY" ? "good" : quality?.state === "DEGRADED" ? "warn" : "neutral"} />
              <span>Rollup {relativeTime(quality?.lastRolledUpAt)}</span>
            </div>
          </section>

          {overview.error ? <StatePanel tone="error" title="Behavior overview could not be loaded." description={overview.error} action={<button className="secondary-button" type="button" onClick={() => void overview.reload()}>Retry overview</button>} /> : null}
          {overview.loading && !report ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div> : null}

          {current ? (
            <>
              <section className="v1-kpi-grid behavior-kpi-grid">
                <AnalyticsKpi source="STRIDE" sourceLabel="Pixel observed" label="Sessions" value={formatNumber(current.sessions)} change={report?.change.sessions} detail={`${formatNumber(current.pageViews)} page views`} />
                <AnalyticsKpi source="STRIDE" sourceLabel="Pixel observed" label="Product view rate" value={formatPercent(current.productViewRate)} change={report?.change.productViewRate} detail={`${formatNumber(current.productViewSessions)} sessions viewed a product`} />
                <AnalyticsKpi source="STRIDE" sourceLabel="Pixel observed" label="View → cart" value={formatPercent(current.viewToCartRate)} change={report?.change.viewToCartRate} detail={`${formatNumber(current.addToCartSessions)} sessions added to cart`} />
                <AnalyticsKpi source="STRIDE" sourceLabel="Pixel observed" label="Checkout starts" value={formatNumber(current.checkoutStartSessions)} change={report?.change.checkoutStartSessions} detail={formatPercent(current.checkoutStartRate)} />
                <AnalyticsKpi source="SHOPIFY" label="Linked purchases" value={formatNumber(current.linkedPurchaseSessions)} change={report?.change.linkedPurchaseSessions} detail={`${formatPercent(current.linkedPurchaseRate)} of observed sessions`} />
              </section>

              <div className="behavior-visual-grid">
                <section className="v1-data-surface behavior-funnel-card">
                  <div className="v1-data-toolbar"><div><span>Observed funnel</span><h2>Session progression</h2></div><SourceBadge source="STRIDE" label="Live Pixel" /></div>
                  <BehaviorFunnel current={current} />
                  <div className="behavior-card-actions"><Link className="text-action" href="/app/behavior/sessions">Inspect individual sessions →</Link></div>
                </section>

                <aside className="v1-data-surface behavior-quality-card">
                  <div className="v1-data-toolbar"><div><span>Identity resolution</span><h2>Evidence quality</h2></div><StatusBadge status={quality?.state ?? "UNKNOWN"} /></div>
                  <div className="behavior-quality-grid">
                    <QualityMetric label="Exact" value={current.exactResolutionSessions} detail="Resolved to current Shopify identity" />
                    <QualityMetric label="Partial" value={current.partialResolutionSessions} detail="Some product identity resolved" />
                    <QualityMetric label="Unresolved" value={current.unresolvedResolutionSessions} detail="Retained without deterministic identity" />
                    <QualityMetric label="Conflict" value={current.conflictResolutionSessions} detail="Conflicting evidence retained" />
                  </div>
                </aside>
              </div>
            </>
          ) : null}

          {quality?.limitations.length ? (
            <StatePanel
              tone={quality.state === "DEGRADED" ? "error" : "default"}
              eyebrow="DATA QUALITY"
              title="Behavior analytics have active limitations."
              description={quality.limitations.map(titleCase).join(" · ")}
            />
          ) : null}

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Observed dimensions</span><h2>{dimensionTitle(dimension)}</h2></div>
              <label className="v1-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${dimensionTitle(dimension).toLowerCase()}`} /></label>
            </div>

            <div className="inventory-filter-row px-4 py-3" aria-label="Behavior dimension">
              <button className={dimension === "PRODUCT" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeDimension("PRODUCT")}>Products</button>
              <button className={dimension === "COLLECTION" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeDimension("COLLECTION")}>Collections</button>
              <button className={dimension === "LANDING_PAGE" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeDimension("LANDING_PAGE")}>Landing pages</button>
            </div>

            {list.error ? <StatePanel tone="error" title={`${dimensionTitle(dimension)} could not be loaded.`} description={list.error} action={<button className="secondary-button" type="button" onClick={() => void list.reload()}>Retry</button>} />
              : list.loading ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
              : items.length ? <DimensionTable dimension={dimension} items={items} />
              : <StatePanel title={`No ${dimensionTitle(dimension).toLowerCase()} match this view.`} description={query ? "Clear the search to see the current backend page." : "This dimension has no rolled-up first-party behavior in the selected window yet."} />}

            {list.data ? <Pagination page={page} total={list.data.pagination.total} limit={list.data.pagination.limit} onPage={setPage} /> : null}
          </section>

          {report ? (
            <section className="v1-source-footer">
              <div><span>Methodology</span><strong>{report.methodology.interpretation}</strong><small>{report.methodology.purchaseTruth}</small></div>
              <div className="flex flex-wrap gap-2"><SourceBadge source="STRIDE" label="Pixel observed" /><SourceBadge source="SHOPIFY" /></div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );

  function changeDimension(next: DimensionTab) {
    setDimension(next);
    setPage(1);
    setQuery("");
  }
}

function loadDimension(storeId: string, dimension: DimensionTab, page: number, range: ReturnType<typeof pixelLiveRange>) {
  const query = { ...range, page, limit: PAGE_SIZE };
  if (dimension === "PRODUCT") return getPixelBehaviorProducts(storeId, query);
  if (dimension === "COLLECTION") return getPixelBehaviorCollections(storeId, query);
  return getPixelBehaviorLandingPages(storeId, query);
}

function BehaviorFunnel({ current }: { current: NonNullable<ReturnType<typeof useBehaviorSnapshot>> }) {
  const max = Math.max(1, current.sessions);
  const rows = [
    { label: "Sessions", value: current.sessions },
    { label: "Product views", value: current.productViewSessions },
    { label: "Add to cart", value: current.addToCartSessions },
    { label: "Checkout started", value: current.checkoutStartSessions },
    { label: "Linked purchase", value: current.linkedPurchaseSessions },
  ];

  return <div className="behavior-funnel" role="img" aria-label="Observed session progression funnel">{rows.map((row) => <div className="behavior-funnel-row" key={row.label}><div><strong>{row.label}</strong><span>{formatNumber(row.value)}</span></div><div className="behavior-funnel-track"><i style={{ width: `${Math.max(row.value > 0 ? 6 : 0, Math.min(100, (row.value / max) * 100))}%` }} /></div></div>)}</div>;
}

function useBehaviorSnapshot() {
  return null as unknown as {
    sessions: number;
    pageViews: number;
    productViewSessions: number;
    addToCartSessions: number;
    checkoutStartSessions: number;
    linkedPurchaseSessions: number;
  };
}

function QualityMetric({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <div className="behavior-quality-metric"><span>{label}</span><strong>{formatNumber(value)}</strong><small>{detail}</small></div>;
}

function DimensionTable({ dimension, items }: { dimension: DimensionTab; items: PixelBehaviorDimensionItem[] }) {
  return (
    <div className="table-wrap">
      <table className="v1-analytics-table">
        <thead><tr><th>{dimension === "PRODUCT" ? "Product" : dimension === "COLLECTION" ? "Collection" : "Landing page"}</th><th>Sessions</th><th>Views</th><th>Add-to-cart sessions</th><th>View → cart</th><th>Checkout starts</th><th>Linked purchases</th><th>Purchase rate</th><th>vs prior sessions</th><th /></tr></thead>
        <tbody>{items.map((item) => {
          const label = dimensionLabel(item, dimension);
          const href = dimension === "PRODUCT" && item.product ? `/app/products/${item.product.id}` : null;
          return (
            <tr key={item.dimensionKey}>
              <td><div className="v1-table-primary"><strong>{label}</strong><span>{dimensionIdentity(item, dimension)}</span></div></td>
              <td>{formatNumber(item.current.sessions)}</td>
              <td>{formatNumber(dimension === "COLLECTION" ? item.current.collectionViews : dimension === "LANDING_PAGE" ? item.current.pageViews : item.current.productViews)}</td>
              <td>{formatNumber(item.current.addToCartSessions)}</td>
              <td>{formatPercent(item.current.viewToCartRate)}</td>
              <td>{formatNumber(item.current.checkoutStartSessions)}</td>
              <td>{formatNumber(item.current.linkedPurchaseSessions)}</td>
              <td>{formatPercent(item.current.linkedPurchaseRate)}</td>
              <td>{formatChange(item.change.sessions)}</td>
              <td>{href ? <Link className="row-action" href={href}>Open ↗</Link> : ""}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

function dimensionTitle(dimension: PixelBehaviorDimension) {
  if (dimension === "PRODUCT") return "Products";
  if (dimension === "COLLECTION") return "Collections";
  return "Landing pages";
}

function dimensionLabel(item: PixelBehaviorDimensionItem, dimension: PixelBehaviorDimension) {
  if (dimension === "PRODUCT") return item.product?.title ?? item.productExternalId ?? item.variantExternalId ?? "Unresolved product";
  if (dimension === "COLLECTION") return item.collection?.title ?? item.collectionExternalId ?? "Unresolved collection";
  return item.landingPageUrl ?? "Redacted landing route";
}

function dimensionIdentity(item: PixelBehaviorDimensionItem, dimension: PixelBehaviorDimension) {
  if (dimension === "PRODUCT") return item.product?.shopifyProductId ?? item.productExternalId ?? item.variantExternalId ?? item.dimensionKey;
  if (dimension === "COLLECTION") return item.collection?.shopifyCollectionId ?? item.collectionExternalId ?? item.dimensionKey;
  return "Privacy-normalized route";
}

function Pagination({ page, total, limit, onPage }: { page: number; total: number; limit: number; onPage(page: number): void }) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, limit)));
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} rows · page {page} of {totalPages}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}
