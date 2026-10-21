"use client";

import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { getPixelBehaviorCollection, getPixelBehaviorCollectionSources } from "@/modules/pixel/pixel.api";
import { useSession } from "@/modules/session/SessionProvider";
import { RankedBars } from "@/shared/components/analytics/RankedBars";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getCollectionPerformance, getUnifiedDecisions, unifiedRangeKey } from "../analytics.api";
import { formatPercent } from "../analytics.formatters";
import type { AnalyticsRange } from "../analytics.types";
import { getCollectionAnalyticsDetail } from "../collection-detail.api";

const FOCUSABLE_SELECTOR = "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])";

export function CollectionQuickViewDrawer({ collectionId, range, onClose }: { collectionId: string | null; range: AnalyticsRange; onClose(): void }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const decisionScope = { ...range, provider: "ALL" as const };
  const decisionsHref = intelligenceHref(range);
  const storefrontHref = behaviorHref(range);
  const performance = useApiResource(
    storeId && collectionId ? `collection-performance:${storeId}:${collectionId}:${JSON.stringify(range)}` : null,
    () => getCollectionPerformance(storeId!, collectionId!, range),
  );
  const membership = useApiResource(
    storeId && collectionId ? `collection-membership-quick:${storeId}:${collectionId}` : null,
    () => getCollectionAnalyticsDetail(storeId!, collectionId!, 1, 50),
  );
  const behavior = useApiResource(
    storeId && collectionId && store?.pixelInstallation?.status === "ACTIVE" ? `collection-behavior:${storeId}:${collectionId}:${JSON.stringify(range)}` : null,
    () => getPixelBehaviorCollection(storeId!, collectionId!, range),
  );
  const sources = useApiResource(
    storeId && collectionId && store?.pixelInstallation?.status === "ACTIVE" ? `collection-sources:${storeId}:${collectionId}:${JSON.stringify(range)}` : null,
    () => getPixelBehaviorCollectionSources(storeId!, collectionId!, range),
  );
  const intelligence = useApiResource(
    storeId && collectionId ? `collection-decisions:${storeId}:${collectionId}:${unifiedRangeKey(decisionScope)}` : null,
    () => getUnifiedDecisions(storeId!, decisionScope),
  );

  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!collectionId) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    const raf = window.requestAnimationFrame(() => closeRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onCloseRef.current(); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter((element) => element.tabIndex !== -1);
      if (!focusable.length) { event.preventDefault(); dialogRef.current.focus(); return; }
      const first = focusable[0]!;
      const last = focusable.at(-1)!;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [collectionId]);

  const decisions = useMemo(() => (intelligence.data?.recommendations ?? [])
    .filter((item) => item.entityType === "COLLECTION" && item.entityId === collectionId && (item.lifecycleState === "OPEN" || item.lifecycleState === "REVIEWED"))
    .slice(0, 3), [collectionId, intelligence.data?.recommendations]);
  const inventoryPreview = useMemo(() => (membership.data?.products ?? [])
    .filter((product) => product.tracksInventory)
    .sort((a, b) => Number(a.totalInventory ?? 0) - Number(b.totalInventory ?? 0))
    .slice(0, 6), [membership.data?.products]);

  if (!collectionId || !store) return null;
  const data = performance.data;
  const collection = membership.data?.collection;
  const title = data?.collection.title ?? collection?.title ?? "Collection";
  const returnRate = data?.current.soldUnits ? data.current.refundedUnits / data.current.soldUnits : null;
  const membershipPageSize = membership.data?.pagination.limit ?? 50;
  const membershipTotal = membership.data?.pagination.total ?? collection?.productCount ?? 0;
  const membershipBounded = membershipTotal > membershipPageSize;

  return (
    <>
      <button className="stride-detail-drawer-backdrop" type="button" aria-label="Close collection details" onClick={onClose} />
      <aside className="stride-detail-drawer" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="collection-quick-title" tabIndex={-1}>
        <header className="stride-detail-drawer-header">
          <div><span className="drawer-eyebrow">Collection quick view</span><h2 id="collection-quick-title">{title}</h2><p>Sales, storefront conversion, top products, traffic sources and a bounded inventory preview.</p></div>
          <button ref={closeRef} className="drawer-close-button" type="button" aria-label="Close collection details" onClick={onClose}>×</button>
        </header>
        <div className="stride-detail-drawer-body">
          {performance.loading && !data ? <StatePanel title="Loading collection performance…" /> : null}
          {performance.error ? <StatePanel tone="error" title="Collection performance could not be loaded." description={performance.error} action={<button className="secondary-button" onClick={() => void performance.reload()}>Retry</button>} /> : null}
          {data ? (
            <>
              <section className="drawer-product-heading"><div className="drawer-product-avatar">{title.slice(0, 1).toUpperCase()}</div><div><div className="flex flex-wrap items-center gap-2"><strong>{title}</strong><StatusBadge status={collection?.sortOrder ?? "SHOPIFY ORDER"} tone="neutral" /></div><span>{formatNumber(collection?.productCount ?? 0)} current products · membership is today&apos;s Shopify snapshot</span></div></section>

              <section className="drawer-kpi-grid">
                <DrawerKpi label="Net revenue" value={formatMoney(data.current.netProductRevenue, data.currency)} detail={`${formatNumber(data.current.orderCount)} orders`} />
                <DrawerKpi label="Net units" value={formatNumber(data.current.netUnits)} detail={`${formatNumber(data.current.refundedUnits)} refunded`} />
                <DrawerKpi label="Return rate" value={formatPercent(returnRate)} detail="Refunded units ÷ sold units" />
                <DrawerKpi label="Storefront views" value={behavior.data ? formatNumber(behavior.data.current.collectionViewSessions) : behavior.loading ? "…" : "Unavailable"} detail={behavior.data ? `${formatPercent(behavior.data.current.linkedPurchaseRate)} observed purchase rate` : "Requires Metrico Pixel"} />
              </section>

              <section className="drawer-section"><div className="drawer-section-head"><div><span>Sales trend</span><h3>Net collection revenue</h3></div><small>Current membership applied to the selected period</small></div>{data.daily.length ? <SimpleLineChart labels={data.daily.map((point) => point.date)} series={[{ key: "revenue", label: "Net revenue", values: data.daily.map((point) => point.netProductRevenue), tone: "commerce" }]} yLabel={data.currency} /> : <p className="drawer-muted-copy">No collection revenue was returned for this period.</p>}</section>

              <section className="drawer-section"><div className="drawer-section-head"><div><span>Top products</span><h3>Members by net revenue</h3></div><small>Current collection membership</small></div>{data.topProducts.length ? <RankedBars items={data.topProducts.map((item) => ({ label: item.product.title, productId: item.product.id, value: item.netRevenue, displayValue: formatMoney(item.netRevenue, data.currency), meta: `${formatNumber(item.netUnits)} net units`, tone: "commerce" }))} /> : <p className="drawer-muted-copy">No member product revenue was returned for this period.</p>}</section>

              <section className="drawer-section"><div className="drawer-section-head"><div><span>Traffic</span><h3>First-touch sources</h3></div><Link className="text-action" href="/app/attribution">Attribution →</Link></div>{sources.error ? <StatePanel tone="error" title="Collection traffic sources could not be loaded." description={sources.error} /> : sources.data?.items.length ? <RankedBars items={sources.data.items.slice(0, 7).map((item) => ({ label: sourceLabel(item.source), value: item.sessions, displayValue: formatNumber(item.sessions), meta: "sessions", tone: item.source === "FACEBOOK" || item.source === "INSTAGRAM" || item.source === "META" ? "paid" : "info" }))} /> : <p className="drawer-muted-copy">{sources.loading ? "Loading first-touch sources…" : "No observed source breakdown is available for this collection."}</p>}</section>

              <section className="drawer-section"><div className="drawer-section-head"><div><span>Inventory preview</span><h3>Lowest stock on loaded membership page</h3></div><Link className="text-action" href="/app/inventory">Inventory →</Link></div>{membership.error ? <StatePanel tone="error" title="Collection membership could not be loaded." description={membership.error} /> : inventoryPreview.length ? <><p className="drawer-muted-copy">{membershipBounded ? `Preview is limited to the first ${formatNumber(membershipPageSize)} current members; it is not a collection-wide ranking.` : "All current members fit on this membership page."} Open Inventory for collection-wide inventory analysis.</p><div className="drawer-mapped-list">{inventoryPreview.map((product) => <article className="drawer-mapped-row" key={product.id}><div><strong><ProductIdentity productId={product.id} title={product.title} /></strong><span>{product.vendor ?? "Shopify product"}</span></div><div><strong>{formatNumber(Number(product.totalInventory ?? 0))}</strong><span>current inventory</span></div></article>)}</div></> : <p className="drawer-muted-copy">{membership.loading ? "Loading member inventory…" : "No tracked member inventory is available on this loaded membership page."}</p>}</section>

              <section className="drawer-section"><div className="drawer-section-head"><div><span>Decisions</span><h3>What needs action</h3></div><Link className="text-action" href={decisionsHref}>All decisions →</Link></div>{intelligence.error ? <StatePanel tone="error" title="Collection decisions could not be loaded." description={intelligence.error} /> : decisions.length ? <div className="v3-attention-list">{decisions.map((decision) => <Link className="v3-attention-row" href={decisionsHref} key={decision.occurrenceKey}><span>{titleCase(decision.category)}</span><div><strong>{decision.title}</strong><small>{decision.decisionMessage}</small></div><StatusBadge status={decision.decisionAction} tone={decision.severity === "HIGH" || decision.severity === "CRITICAL" ? "danger" : decision.severity === "MEDIUM" ? "warn" : "neutral"} /></Link>)}</div> : <p className="drawer-muted-copy">{intelligence.loading ? "Checking decisions for this period…" : "No current collection-specific decision is open for this period."}</p>}</section>

              <div className="drawer-footer-actions"><Link className="secondary-button" href={storefrontHref}>Storefront</Link><Link className="primary-button" href={`/app/collections/${collectionId}`}>Open full collection</Link></div>
            </>
          ) : null}
        </div>
      </aside>
    </>
  );
}

function intelligenceHref(range: AnalyticsRange) {
  const params = new URLSearchParams({ provider: "ALL" });
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
  }
  if (range.days != null) params.set("days", String(range.days));
  return `/app/intelligence?${params.toString()}`;
}

function behaviorHref(range: AnalyticsRange) {
  const params = new URLSearchParams();
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
  } else if (range.days != null) {
    params.set("days", String(range.days));
  }
  const query = params.toString();
  return query ? `/app/behavior?${query}` : "/app/behavior";
}

function DrawerKpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="drawer-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function sourceLabel(source: string) {
  if (source === "FACEBOOK") return "Facebook";
  if (source === "INSTAGRAM") return "Instagram";
  if (source === "META") return "Meta (surface unknown)";
  if (source === "REFERRER") return "Referring site";
  if (source === "UTM") return "Campaign link";
  return titleCase(source);
}
