"use client";

import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { marketingFeatures } from "@/shared/config/features";
import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDateTime, formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getPixelSession } from "../pixel-journey.api";
import type { PixelJourneySession, PixelSessionTouch } from "../pixel-journey.types";

export function SessionDetailScreen({ sessionId, embedded = false }: { sessionId: string; embedded?: boolean }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const session = useApiResource(
    storeId ? `pixel-session:${storeId}:${sessionId}` : null,
    () => getPixelSession(storeId!, sessionId),
  );

  if (!store) return null;

  if (session.loading && !session.data) {
    return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow="Storefront session" title="Loading session…" description="Reading the observed storefront visit and traffic timeline." /><div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div></div>;
  }

  if (session.error || !session.data) {
    return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow="Storefront session" title="Session Explorer" description="Observed first-party storefront session detail." actions={<Link className="secondary-button" href="/app/behavior/sessions">Back to sessions</Link>} /><StatePanel tone="error" title="This session could not be loaded." description={session.error ?? "No session response was returned."} action={<button className="secondary-button" type="button" onClick={() => void session.reload()}>Retry</button>} /></div>;
  }

  const data = session.data;
  const sourcePath = compactSources(data).map(sourceLabel).join(" → ") || "Unknown";

  return (
    <div className="feature-page v1-meta-hierarchy pixel-session-detail">
      <PageHeader
        eyebrow="Storefront session"
        title={`Session ${shortId(data.browserSessionId)}`}
        description="Observed storefront activity, traffic sources, product interactions and checkout progress for one privacy-bounded browser session."
        actions={<>{!embedded ? <Link className="secondary-button" href="/app/behavior/sessions">Back to sessions</Link> : null}{!embedded && data.anonymousVisitorId ? <Link className="secondary-button" href={`/app/behavior/journeys/${encodeURIComponent(data.anonymousVisitorId)}`}>Visitor journey</Link> : null}<button className="secondary-button" type="button" onClick={() => void session.reload()}>Refresh</button></>}
      />

      <section className="v1-context-bar">
        <div className="v1-context-main"><SourceBadge source="STRIDE" label="Observed session" /><strong>{sourcePath}</strong><span>{formatDateTime(data.startedAt)} → {formatDateTime(data.endedAt)}</span></div>
        <div className="v1-context-caveat"><StatusBadge status={data.orderLinkStatus} tone={data.orderLinkStatus === "LINKED" ? "good" : data.orderLinkStatus === "PENDING" ? "warn" : "neutral"} /><span>Retention expires {formatDateTime(data.retentionExpiresAt)}</span></div>
      </section>

      <section className="v1-kpi-grid">
        <SessionKpi label="Events" value={formatNumber(data.eventCount)} detail={`${formatNumber(data.pageViewCount)} page views`} />
        <SessionKpi label="Product views" value={formatNumber(data.productViewCount)} detail={`${formatNumber(data.products.length)} observed products`} />
        <SessionKpi label="Add to cart" value={formatNumber(data.addToCartCount)} detail={`${formatNumber(data.removeFromCartCount)} remove events`} />
        <SessionKpi label="Checkout" value={data.checkoutCompletedAt ? "Completed" : data.checkoutStartedAt ? "Started" : "Not started"} detail={data.checkoutCompletedAt ? formatDateTime(data.checkoutCompletedAt) : data.checkoutStartedAt ? formatDateTime(data.checkoutStartedAt) : "No checkout event"} />
        <SessionKpi label="Duration" value={formatDuration(data.startedAt, data.endedAt)} detail={`${formatNumber(data.touches.length)} traffic touch${data.touches.length === 1 ? "" : "es"}`} />
      </section>

      <div className="v1-overview-grid">
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Traffic path</span><h2>Observed touches</h2></div><SourceBadge source="STRIDE" label="First-party touch" /></div>
          {data.touches.length ? <div className="v1-evidence-list session-touch-list" role="region" aria-label="Observed traffic touches" tabIndex={0}>{data.touches.map((touch) => <TouchRow touch={touch} key={touch.id} />)}</div> : <StatePanel title="No traffic touches are attached to this session." />}
        </section>

        <aside className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Shopify purchase</span><h2>Checkout & order link</h2></div><SourceBadge source="SHOPIFY" /></div>
          <div className="v1-evidence-list">
            <div><strong>Checkout started</strong><span>{formatDateTime(data.checkoutStartedAt)}</span></div>
            <div><strong>Checkout completed</strong><span>{formatDateTime(data.checkoutCompletedAt)}</span></div>
            <div><strong>Order link</strong><span>{titleCase(data.orderLinkStatus)}</span></div>
            <div><strong>Processed by Metrico</strong><span>{formatDateTime(data.materializedAt)}</span></div>
          </div>
          {data.order ? <div className="mt-4 rounded-xl border border-[var(--v3-border)] p-4"><div className="flex items-center justify-between gap-3"><strong>{data.order.name}</strong><StatusBadge status={data.order.isTest ? "TEST" : data.order.cancelledAt ? "CANCELLED" : "VALID ORDER"} tone={data.order.isTest || data.order.cancelledAt ? "warn" : "good"} /></div><div className="mt-2 text-sm opacity-75">{formatMoney(data.order.currentTotalAmount, data.order.currencyCode)} · {formatDateTime(data.order.shopifyCreatedAt)}</div></div> : null}
        </aside>
      </div>

      {data.dataQualityFlags.length ? <StatePanel tone="error" eyebrow="SESSION DATA QUALITY" title="This session contains matching issues." description={data.dataQualityFlags.map(titleCase).join(" · ")} /> : <StatePanel tone="success" eyebrow="SESSION DATA QUALITY" title="No session-level matching conflicts were found." description="Individual ad or Shopify entities can still be unmatched; their status is shown below." />}

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Product matching</span><h2>Product interactions</h2></div><SourceBadge source="SHOPIFY" label="Shopify product" /></div>
        {data.products.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Product / variant</th><th>Match</th><th>Views</th><th>Add to cart</th><th>Remove</th><th>First observed</th><th /></tr></thead><tbody>{data.products.map((product) => <tr key={product.id}><td><div className="v1-table-primary"><strong><ProductIdentity productId={product.product?.id} title={product.product?.title ?? "Unmatched product"} /></strong><span>{product.variant?.title ?? (product.product ? "Variant not matched" : "Could not match this activity to a Shopify product")}</span></div></td><td><StatusBadge status={resolutionLabel(product.resolutionStatus)} tone={resolutionTone(product.resolutionStatus)} /></td><td>{formatNumber(product.viewCount)}</td><td>{formatNumber(product.addToCartCount)}</td><td>{formatNumber(product.removeFromCartCount)}</td><td>{formatDateTime(product.firstSeenAt)}</td><td>{product.product ? <Link className="row-action" href={`/app/products/${product.product.id}`}>Product →</Link> : ""}</td></tr>)}</tbody></table></div> : <StatePanel title="No product interactions were observed for this session." />}
      </section>

      {data.collections.length ? <section className="v1-data-surface"><div className="v1-data-toolbar"><div><span>Collection matching</span><h2>Collection interactions</h2></div><SourceBadge source="SHOPIFY" label="Shopify collection" /></div><div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Collection</th><th>Match</th><th>Views</th><th>First observed</th><th>Last observed</th></tr></thead><tbody>{data.collections.map((collection) => <tr key={collection.id}><td><div className="v1-table-primary"><strong>{collection.collection?.title ?? "Unmatched collection"}</strong><span>{collection.collection?.handle ? `/${collection.collection.handle}` : "Could not match to a Shopify collection"}</span></div></td><td><StatusBadge status={resolutionLabel(collection.resolutionStatus)} tone={resolutionTone(collection.resolutionStatus)} /></td><td>{formatNumber(collection.viewCount)}</td><td>{formatDateTime(collection.firstSeenAt)}</td><td>{formatDateTime(collection.lastSeenAt)}</td></tr>)}</tbody></table></div></section> : null}

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Event timeline</span><h2>Session activity</h2></div><span className="text-sm opacity-65">Privacy-bounded event readout</span></div>
        {data.timeline.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Time</th><th>Event</th><th>Page / activity</th><th>Quantity</th><th>Order</th></tr></thead><tbody>{data.timeline.map((event) => <tr key={event.eventId}><td>{formatDateTime(event.eventAt)}</td><td><StatusBadge status={event.eventName} tone={event.eventName === "CHECKOUT_COMPLETED" ? "good" : event.eventName === "ADD_TO_CART" ? "info" : "neutral"} /></td><td><div className="v1-table-primary"><strong>{timelineIdentity(event)}</strong><span>{safePath(event.pageUrl)}</span></div></td><td>{event.quantity == null ? "—" : formatNumber(event.quantity)}</td><td>{event.shopifyOrderExternalId ? "Order observed" : "—"}</td></tr>)}</tbody></table></div> : <StatePanel title="The session event timeline is empty." />}
      </section>
    </div>
  );
}

function TouchRow({ touch }: { touch: PixelSessionTouch }) {
  return <div><strong>#{touch.ordinal} · {sourceLabel(touch.source)}</strong><span>{formatDateTime(touch.eventAt)} · {touch.metaAd?.name ?? touch.utmCampaign ?? safeHost(touch.referrerUrl) ?? safePath(touch.landingPageUrl) ?? "Observed touch"} · {resolutionLabel(touch.metaResolutionStatus)}</span>{Boolean(marketingFeatures.meta) && touch.metaAd ? <Link className="row-action" href={`/app/ads/ads/${touch.metaAd.id}`}>Inspect Meta ad →</Link> : null}</div>;
}

function SessionKpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="v1-kpi"><div className="v1-kpi-head"><span>{label}</span></div><strong>{value}</strong><small>{detail}</small></article>;
}

function compactSources(data: PixelJourneySession) {
  const values: string[] = [];
  for (const touch of data.touches) if (values.at(-1) !== touch.source) values.push(touch.source);
  return values;
}

function sourceLabel(source: string) {
  if (["META", "GOOGLE", "GOOGLE_ADS", "FACEBOOK", "INSTAGRAM"].includes(source)) return "Other source";
  if (source === "REFERRER") return "Referring site";
  if (source === "UTM") return "Campaign link";
  return titleCase(source);
}

function resolutionLabel(status: string) {
  if (status === "EXACT") return "Matched";
  if (status === "PARTIAL") return "Partially matched";
  if (status === "CONFLICT") return "Conflict";
  if (status === "UNRESOLVED") return "Unmatched";
  return titleCase(status);
}

function resolutionTone(status: string) {
  if (status === "EXACT") return "good" as const;
  if (status === "PARTIAL") return "warn" as const;
  if (status === "CONFLICT") return "danger" as const;
  return "neutral" as const;
}

function formatDuration(start: string, end: string) {
  const milliseconds = Math.max(0, new Date(end).getTime() - new Date(start).getTime());
  if (!Number.isFinite(milliseconds)) return "—";
  const minutes = milliseconds / 60_000;
  if (minutes < 1) return `${Math.round(milliseconds / 1000)} sec`;
  if (minutes < 60) return `${minutes.toFixed(minutes < 10 ? 1 : 0)} min`;
  return `${(minutes / 60).toFixed(1)} hr`;
}

function shortId(value: string) {
  return value.length <= 18 ? value : `${value.slice(0, 9)}…${value.slice(-6)}`;
}

function safePath(value: string | null | undefined) {
  if (!value) return "—";
  try {
    const url = new URL(value);
    return `${url.pathname}${url.search}`;
  } catch {
    return value.length > 80 ? `${value.slice(0, 77)}…` : value;
  }
}

function safeHost(value: string | null | undefined) {
  if (!value) return null;
  try { return new URL(value).hostname; } catch { return null; }
}

function timelineIdentity(event: { productExternalId: string | null; variantExternalId: string | null; collectionExternalId: string | null; pageUrl: string | null }) {
  if (event.variantExternalId) return "Variant activity";
  if (event.productExternalId) return "Product activity";
  if (event.collectionExternalId) return "Collection activity";
  return safePath(event.pageUrl);
}
