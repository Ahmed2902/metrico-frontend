"use client";

import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { AnalyticsRange } from "@/modules/analytics/analytics.types";
import { AnalyticsKpi } from "@/modules/analytics/components/AnalyticsKpi";
import { formatChange, formatPercent } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { AnalyticsPeriodSelect, applyAnalyticsPeriodToParams, analyticsPeriodFromSearchParams } from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { PageHeader } from "@/shared/components/ui/PageHeader";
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
import type {
  PixelBehaviorDimension,
  PixelBehaviorDimensionItem,
  PixelBehaviorList,
  PixelBehaviorMetrics,
  PixelBehaviorUnderstanding,
  PixelFunnelDropStage,
} from "../pixel.types";

const PAGE_SIZE = 30;

type DimensionTab = "PRODUCT" | "COLLECTION" | "LANDING_PAGE";

export function BehaviorScreen() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [dimension, setDimension] = useState<DimensionTab>("PRODUCT");
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");

  const pixel = store?.pixelInstallation ?? null;
  const installed = pixel?.status === "ACTIVE";
  const timeZone = store?.ianaTimezone ?? "UTC";
  const requestedPeriod = analyticsPeriodFromSearchParams(searchParams, timeZone);
  const hasExactScope = Boolean(searchParams.get("from") && searchParams.get("to"));
  const hasDayScope = searchParams.get("days") !== null;
  const scopedEvidenceWindow = hasExactScope || hasDayScope;
  const range = hasExactScope
    ? requestedPeriod.range
    : hasDayScope
      ? pixelLiveRange(timeZone, requestedPeriod.range.days ?? 30)
      : pixelLiveRange(timeZone, 30);
  const rangeKey = `${range.from ?? ""}:${range.to ?? ""}:${range.days ?? ""}`;
  const decisionsHref = scopedEvidenceWindow ? dateScopedHref("/app/intelligence", range) : "/app/intelligence";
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
  const understanding = report?.understanding;
  const needle = query.trim().toLowerCase();
  const items = (list.data?.items ?? []).filter((item) => dimensionSearchText(item, dimension).includes(needle));
  const unresolvedVisible = dimension === "PRODUCT" ? items.filter((item) => !item.product).length : 0;

  return (
    <div className="feature-page behavior-live-page">
      <PageHeader
        eyebrow="Storefront"
        title="Storefront"
        description="See how shoppers move from session to product, cart, checkout and purchase — and where the biggest drop-offs happen."
        actions={<><AnalyticsPeriodSelect value={requestedPeriod} timeZone={timeZone} disabled={overview.loading || list.loading} onChange={next => { setPage(1); const params = applyAnalyticsPeriodToParams(new URLSearchParams(searchParams.toString()), next); router.replace(`/app/behavior?${params}`); }} />
          <Link className="secondary-button" href="/app/integrations">Pixel setup</Link>
          <button className="secondary-button" type="button" disabled={!installed} onClick={() => void Promise.all([overview.reload(), list.reload()])}>Refresh</button>
        </>}
      />

      <nav className="analytics-subnav storefront-local-nav" aria-label="Storefront views">
        <Link className="active" href="/app/behavior">Overview</Link>
        <Link href="/app/behavior/sessions">Sessions</Link>
        <Link href="/app/attribution">Attribution</Link>
      </nav>

      {!installed ? (
        <StatePanel
          eyebrow="METRICO PIXEL REQUIRED"
          title={!pixel ? "Install Metrico Pixel to collect first-party storefront behavior." : `Metrico Pixel is ${titleCase(pixel.status)}.`}
          description={pixel?.lastError ?? "Storefront intelligence becomes available after the Shopify Web Pixel is active and eligible customer events have been materialized."}
          action={<Link className="primary-button" href="/app/integrations">Open Pixel setup</Link>}
        />
      ) : null}

      {installed ? (
        <>
          <section className="v1-context-bar behavior-live-bar">
            <div className="v1-context-main">
              <strong>{scopedEvidenceWindow ? "Scoped storefront behavior" : "Live 30-day storefront behavior"}</strong>
              <span>{range.from} → {range.to} · last event {relativeTime(pixel?.lastEventAt)}</span>
            </div>
            <div className="v1-context-caveat">
              <StatusBadge status={quality?.state ?? "LOADING"} tone={quality?.state === "READY" ? "good" : quality?.state === "DEGRADED" ? "warn" : "neutral"} />
              <span>Updated {relativeTime(quality?.lastRolledUpAt)}</span>
            </div>
          </section>

          {overview.error ? <StatePanel tone="error" title="Storefront overview could not be loaded." description={overview.error} action={<button className="secondary-button" type="button" onClick={() => void overview.reload()}>Retry overview</button>} /> : null}
          {overview.loading && !report ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div> : null}

          {current ? (
            <>
              <section className="v1-kpi-grid behavior-kpi-grid behavior-kpi-grid-seven">
                <AnalyticsKpi source="STRIDE" sourceLabel="Pixel observed" label="Sessions" value={formatNumber(current.sessions)} change={report?.change.sessions} detail={`${formatNumber(current.pageViews)} page views`} />
                <AnalyticsKpi source="STRIDE" sourceLabel="Pixel observed" label="Product view rate" value={formatPercent(current.productViewRate)} change={report?.change.productViewRate} detail={`${formatNumber(current.productViewSessions)} sessions viewed a product`} />
                <AnalyticsKpi source="STRIDE" sourceLabel="Pixel observed" label="Add-to-cart rate" value={formatPercent(current.addToCartRate)} change={report?.change.addToCartRate} detail={`${formatNumber(current.addToCartSessions)} sessions added to cart`} />
                <AnalyticsKpi source="STRIDE" sourceLabel="Pixel observed" label="Checkout reach" value={formatPercent(current.checkoutStartRate)} change={report?.change.checkoutStartRate} detail={`${formatNumber(current.checkoutStartSessions)} sessions started checkout`} />
                <AnalyticsKpi source="SHOPIFY" label="Purchase conversion" value={formatPercent(current.linkedPurchaseRate)} change={report?.change.linkedPurchaseRate} detail={`${formatNumber(current.linkedPurchaseSessions)} linked purchases`} />
                <AnalyticsKpi source="STRIDE" sourceLabel="Pixel + Shopify" label="Cart abandonment" value={formatPercent(understanding?.current.cartAbandonmentRate ?? null)} change={null} detail={understanding ? `${formatNumber(Math.max(0, current.cartViewSessions - current.cartViewPurchaseSessions))} of ${formatNumber(current.cartViewSessions)} cart-view sessions did not purchase` : "Interpretation unavailable"} />
                <AnalyticsKpi source="STRIDE" sourceLabel="Pixel + Shopify" label="Checkout abandonment" value={formatPercent(understanding?.current.checkoutAbandonmentRate ?? null)} change={null} detail={understanding ? `${formatNumber(Math.max(0, current.checkoutStartSessions - understanding.current.checkoutStartPurchaseSessions))} of ${formatNumber(current.checkoutStartSessions)} checkout starts did not purchase` : "Interpretation unavailable"} />
              </section>

              <div className="behavior-visual-grid behavior-visual-grid-funnel-first">
                <section className="v1-data-surface behavior-funnel-card behavior-flow-card">
                  <div className="v1-data-toolbar"><div><span>Sessions funnel</span><h2>Where shoppers drop out</h2></div><Link className="text-action" href="/app/behavior/sessions">Inspect sessions →</Link></div>
                  <BehaviorFunnel current={current} />
                </section>

                <aside className="v1-data-surface behavior-quality-card">
                  <div className="v1-data-toolbar"><div><span>Data matching</span><h2>Matching coverage</h2></div><StatusBadge status={quality?.state ?? "UNKNOWN"} /></div>
                  <div className="behavior-quality-grid">
                    <QualityMetric label="Matched" value={current.exactResolutionSessions} detail="Resolved to a Shopify product" />
                    <QualityMetric label="Partial" value={current.partialResolutionSessions} detail="Some product identity resolved" />
                    <QualityMetric label="Unmatched" value={current.unresolvedResolutionSessions} detail="Pixel identity is not present in the synced Shopify catalog" />
                    <QualityMetric label="Conflict" value={current.conflictResolutionSessions} detail="Conflicting product evidence" />
                  </div>
                </aside>
              </div>

              {report ? <FunnelDiagnosis current={current} comparison={report.comparison} understanding={understanding} decisionsHref={decisionsHref} /> : null}
            </>
          ) : null}

          {quality?.limitations.length ? (
            <StatePanel
              tone={quality.state === "DEGRADED" ? "error" : "default"}
              eyebrow="DATA QUALITY"
              title="Storefront data has active limitations."
              description={quality.limitations.map(titleCase).join(" · ")}
            />
          ) : null}

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Storefront breakdown</span><h2>{dimensionTitle(dimension)}</h2></div>
              <label className="v1-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${dimensionTitle(dimension).toLowerCase()}`} /></label>
            </div>

            <div className="inventory-filter-row" aria-label="Behavior dimension">
              <button className={dimension === "PRODUCT" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeDimension("PRODUCT")}>Products</button>
              <button className={dimension === "COLLECTION" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeDimension("COLLECTION")}>Collections</button>
              <button className={dimension === "LANDING_PAGE" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeDimension("LANDING_PAGE")}>Landing pages</button>
            </div>

            {unresolvedVisible > 0 ? (
              <div className="analytics-note" role="status">
                {unresolvedVisible} visible product row{unresolvedVisible === 1 ? "" : "s"} contain a Shopify product/variant identity that is not currently resolved to the synced catalog. This is Pixel → Shopify catalog resolution, not advertising mapping. Catalog sync automatically queues matching sessions for repair when that Shopify identity becomes available.
              </div>
            ) : null}

            {list.error ? <StatePanel tone="error" title={`${dimensionTitle(dimension)} could not be loaded.`} description={list.error} action={<button className="secondary-button" type="button" onClick={() => void list.reload()}>Retry</button>} />
              : list.loading ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
              : items.length ? <DimensionTable dimension={dimension} items={items} />
              : <StatePanel title={`No ${dimensionTitle(dimension).toLowerCase()} match this view.`} description={query ? "Clear the search to see the current backend page." : "This view has no rolled-up storefront behavior in the selected window yet."} />}

            {list.data ? <Pagination page={page} total={list.data.pagination.total} limit={list.data.pagination.limit} onPage={setPage} /> : null}
          </section>

          {report ? (
            <p className="data-footnote compact">
              {report.methodology.interpretation} {report.methodology.purchaseTruth} {report.methodology.cartViewFunnel}
              {understanding ? ` ${understanding.methodology.checkoutAbandonment} ${understanding.methodology.interpretation}` : ""}
            </p>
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

function loadDimension(storeId: string, dimension: DimensionTab, page: number, range: AnalyticsRange) {
  const query = { ...range, page, limit: PAGE_SIZE };
  if (dimension === "PRODUCT") return getPixelBehaviorProducts(storeId, query);
  if (dimension === "COLLECTION") return getPixelBehaviorCollections(storeId, query);
  return getPixelBehaviorLandingPages(storeId, query);
}

function dateScopedHref(path: string, range: AnalyticsRange) {
  const params = new URLSearchParams();
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
  }
  if (range.days != null) params.set("days", String(range.days));
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

function BehaviorFunnel({ current }: { current: PixelBehaviorMetrics }) {
  const stages = [
    { label: "Sessions", value: current.sessions },
    { label: "Viewed product", value: current.productViewSessions },
    { label: "Added to cart", value: current.addToCartSessions },
    { label: "Reached checkout", value: current.checkoutStartSessions },
    { label: "Purchased", value: current.linkedPurchaseSessions },
  ];
  const base = Math.max(1, stages[0].value);

  return (
    <div className="behavior-flow-funnel" role="group" aria-label="Storefront sessions funnel">
      {stages.map((stage, index) => {
        const totalRate = Math.max(0, Math.min(1, stage.value / base));
        const previous = index === 0 ? stage.value : stages[index - 1].value;
        const stepRate = previous > 0 ? Math.max(0, Math.min(1, stage.value / previous)) : 0;
        return (
          <div className="behavior-flow-stage" key={stage.label}>
            <strong>{formatNumber(stage.value)}</strong>
            <div className="behavior-flow-channel" aria-hidden="true"><i style={{ height: `${Math.max(stage.value > 0 ? 14 : 4, totalRate * 84)}%` }} /></div>
            <b>{formatPercent(totalRate)}</b>
            <span>{stage.label}</span>
            {index > 0 ? <small>{formatPercent(stepRate)} of previous step</small> : <small>All observed sessions</small>}
          </div>
        );
      })}
    </div>
  );
}

function FunnelDiagnosis({ current, comparison, understanding, decisionsHref }: { current: PixelBehaviorMetrics; comparison: PixelBehaviorMetrics; understanding?: PixelBehaviorUnderstanding; decisionsHref: string }) {
  if (!understanding) {
    return (
      <StatePanel
        eyebrow="CONVERSION INSIGHT"
        title="Funnel interpretation is not available yet."
        description="Metrico waits for enough storefront data before calling out abandonment and the largest funnel drop."
      />
    );
  }

  const leakStage = understanding.current.largestFunnelDropStage;
  const leakRate = understanding.current.largestFunnelDropRate;

  return (
    <section className="v1-data-surface">
      <div className="v1-data-toolbar"><div><span>Conversion insight</span><h2>Where conversion is leaking</h2></div><Link className="text-action" href={decisionsHref}>Open decisions →</Link></div>
      <div className="behavior-diagnosis-grid grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <DiagnosisMetric label="Cart abandonment" value={formatPercent(understanding.current.cartAbandonmentRate)} change={understanding.changePoints.cartAbandonmentRate} detail="Cart-view sessions without a linked Shopify purchase" />
        <DiagnosisMetric label="Checkout abandonment" value={formatPercent(understanding.current.checkoutAbandonmentRate)} change={understanding.changePoints.checkoutAbandonmentRate} detail="Checkout starts without a same-session linked Shopify purchase" />
        <DiagnosisMetric label="Largest funnel leak" value={funnelDropStageLabel(leakStage)} change={understanding.changePoints.largestFunnelDropRate} detail={leakRate === null ? "Not enough valid stage data" : `${formatPercent(leakRate)} observed stage drop`} />
        <DiagnosisMetric label="Session → purchase" value={formatPercent(current.linkedPurchaseRate)} change={pointChange(current.linkedPurchaseRate, comparison.linkedPurchaseRate)} detail="Shopify-linked purchase sessions" inverseChange />
      </div>
    </section>
  );
}

function DiagnosisMetric({ label, value, change, detail, inverseChange = false }: { label: string; value: string; change: number | null; detail: string; inverseChange?: boolean }) {
  const worsening = change !== null && (inverseChange ? change < 0 : change > 0);
  return (
    <div className="rounded-xl border border-[var(--v2-border)] bg-[var(--v2-surface-soft)] p-4">
      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--v2-text-muted)]">{label}</span>
      <div className="mt-2 flex items-baseline justify-between gap-3"><strong className="text-xl text-[var(--v2-text)]">{value}</strong>{change === null ? null : <small className={worsening ? "font-semibold text-red-600" : "font-semibold text-emerald-700"}>{formatPointChange(change)}</small>}</div>
      <small className="mt-2 block leading-5 text-[var(--v2-text-muted)]">{detail}</small>
    </div>
  );
}

function funnelDropStageLabel(stage: PixelFunnelDropStage | null) {
  if (stage === "SESSION_TO_PRODUCT") return "Session → product";
  if (stage === "PRODUCT_TO_CART") return "Product → cart";
  if (stage === "CART_TO_CHECKOUT") return "Cart → checkout";
  if (stage === "CHECKOUT_TO_PURCHASE") return "Checkout → purchase";
  return "—";
}

function pointChange(current: number | null, comparison: number | null) {
  return current === null || comparison === null ? null : current - comparison;
}

function formatPointChange(value: number) {
  const points = value * 100;
  return `${points > 0 ? "+" : ""}${points.toFixed(1)}pp`;
}

function QualityMetric({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <div className="behavior-quality-metric"><span>{label}</span><strong>{formatNumber(value)}</strong><small>{detail}</small></div>;
}

function DimensionTable({ dimension, items }: { dimension: DimensionTab; items: PixelBehaviorDimensionItem[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>{dimension === "PRODUCT" ? "Product" : dimension === "COLLECTION" ? "Collection" : "Landing page"}</th><th>Sessions</th><th>Views</th><th>Add-to-cart</th><th>View → cart</th><th>Checkout starts</th><th>Purchases</th><th>Purchase rate</th><th>vs prior sessions</th><th /></tr></thead>
        <tbody>{items.map((item) => {
          const label = dimensionLabel(item, dimension);
          const href = dimension === "PRODUCT" && item.product ? `/app/products/${item.product.id}` : null;
          return (
            <tr key={item.dimensionKey}>
              <td><div className="table-primary"><strong><ProductIdentity productId={item.product?.id} title={label} /></strong><span title={dimensionRawIdentity(item, dimension) ?? undefined}>{dimensionIdentity(item, dimension)}</span></div></td>
              <td>{formatNumber(item.current.sessions)}</td>
              <td>{formatNumber(dimension === "COLLECTION" ? item.current.collectionViews : dimension === "LANDING_PAGE" ? item.current.pageViews : item.current.productViews)}</td>
              <td>{formatNumber(item.current.addToCartSessions)}</td>
              <td>{formatPercent(item.current.viewToCartRate)}</td>
              <td>{formatNumber(item.current.checkoutStartSessions)}</td>
              <td>{formatNumber(item.current.linkedPurchaseSessions)}</td>
              <td>{formatPercent(item.current.linkedPurchaseRate)}</td>
              <td>{formatChange(item.change.sessions)}</td>
              <td>{href ? <Link className="row-action" href={href}>Open →</Link> : ""}</td>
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

function dimensionSearchText(item: PixelBehaviorDimensionItem, dimension: PixelBehaviorDimension) {
  return [dimensionLabel(item, dimension), dimensionRawIdentity(item, dimension) ?? ""].join(" ").toLowerCase();
}

function dimensionLabel(item: PixelBehaviorDimensionItem, dimension: PixelBehaviorDimension) {
  if (dimension === "PRODUCT") return item.product?.title ?? "Unresolved Shopify product";
  if (dimension === "COLLECTION") return item.collection?.title ?? "Unresolved Shopify collection";
  return item.landingPageUrl ?? "Redacted landing route";
}

function dimensionIdentity(item: PixelBehaviorDimensionItem, dimension: PixelBehaviorDimension) {
  if (dimension === "PRODUCT") {
    if (!item.product) {
      const identity = compactShopifyIdentity(item.variantExternalId ?? item.productExternalId);
      return identity ? `${identity} · not present in the synced catalog yet` : "Pixel event did not contain a resolvable Shopify product identity";
    }
    return [item.product.status ? titleCase(item.product.status) : null, item.product.handle ? `/${item.product.handle}` : null].filter(Boolean).join(" · ") || "Matched Shopify product";
  }
  if (dimension === "COLLECTION") {
    if (!item.collection) {
      const identity = compactShopifyIdentity(item.collectionExternalId);
      return identity ? `${identity} · not present in the synced catalog yet` : "Pixel event did not contain a resolvable Shopify collection identity";
    }
    return item.collection.handle ? `/${item.collection.handle}` : "Matched Shopify collection";
  }
  return "Privacy-normalized landing route";
}

function dimensionRawIdentity(item: PixelBehaviorDimensionItem, dimension: PixelBehaviorDimension) {
  if (dimension === "PRODUCT") return item.variantExternalId ?? item.productExternalId;
  if (dimension === "COLLECTION") return item.collectionExternalId;
  return item.landingPageUrl;
}

function compactShopifyIdentity(value: string | null) {
  if (!value) return null;
  const match = value.match(/^gid:\/\/shopify\/(ProductVariant|Product|Collection)\/(.+)$/);
  if (!match) return value;
  return `${match[1]} ${match[2]}`;
}

function Pagination({ page, total, limit, onPage }: { page: number; total: number; limit: number; onPage(page: number): void }) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, limit)));
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} rows · page {page} of {totalPages}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}
