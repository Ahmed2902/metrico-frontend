"use client";

import "@/shared/styles/merchant-pages.css";
import { MerchantBars } from "@/shared/components/analytics/MerchantCharts";
import { SessionDetailScreen } from "./SessionDetailScreen";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDateTime, formatNumber, titleCase } from "@/shared/lib/format";
import { getPixelSessions } from "../pixel-journey.api";
import type { PixelJourneySession, PixelJourneySource, PixelSessionTouch } from "../pixel-journey.types";

const PAGE_SIZE = 50;
const SOURCES: PixelJourneySource[] = ["TIKTOK", "UTM", "REFERRER", "DIRECT", "UNKNOWN"];

type CheckoutFilter = "ALL" | "COMPLETED" | "NOT_COMPLETED";
type SessionDisplaySource = PixelJourneySource | "FACEBOOK" | "INSTAGRAM";

export function SessionsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [page, setPage] = useState(1);
  const [source, setSource] = useState<PixelJourneySource | "ALL">("ALL");
  const [checkout, setCheckout] = useState<CheckoutFilter>("ALL");
  const [query, setQuery] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const pixel = store?.pixelInstallation ?? null;
  const installed = pixel?.status === "ACTIVE";
  const sessions = useApiResource(
    storeId && installed ? `pixel-sessions:${storeId}:${page}:${source}:${checkout}` : null,
    () => getPixelSessions(storeId!, {
      page,
      limit: PAGE_SIZE,
      source: source === "ALL" ? undefined : source,
      checkoutCompleted: checkout === "ALL" ? undefined : checkout === "COMPLETED",
    }),
  );

  if (!store) return null;

  const needle = query.trim().toLowerCase();
  const rows = (sessions.data?.items ?? []).filter((session) => {
    if (!needle) return true;
    return sessionSearchText(session).includes(needle);
  });
  const totalPages = sessions.data ? Math.max(1, Math.ceil(sessions.data.pagination.total / sessions.data.pagination.limit)) : 1;

  return (
    <div className="feature-page pixel-sessions-page merchant-page">
      <PageHeader
        eyebrow="Storefront"
        title="Sessions"
        description="See where visitors came from, what they explored and whether they checked out."
        actions={<button className="secondary-button" type="button" disabled={!installed} onClick={() => void sessions.reload()}>Refresh</button>}
      />



      {!installed ? <StatePanel eyebrow="METRICO PIXEL REQUIRED" title="Install Metrico Pixel before exploring sessions." description={pixel?.lastError ?? "Sessions are built from retained storefront events after the Pixel is active."} action={<Link className="primary-button" href="/app/integrations">Open Pixel setup</Link>} /> : null}

      {installed ? (
        <>
          <section className="merchant-stats" aria-label="Current page activity">
            <div><span>Visits on this page</span><strong>{formatNumber(rows.length)}</strong><small>Latest observed sessions</small></div>
            <div><span>Explored products</span><strong>{formatNumber(rows.filter(row => row.productViewCount > 0).length)}</strong><small>Visits with a product view</small></div>
            <div><span>Completed checkout</span><strong>{formatNumber(rows.filter(row => row.checkoutCompletedAt).length)}</strong><small>Storefront checkout events</small></div>
          </section>
          <div className="merchant-chart-grid">
            <MerchantBars title="Activity during these visits" note="Visits on this page. Stages may overlap; these are observed actions, not unique customers." points={[{ label: "Viewed a product", value: rows.filter(row => row.productViewCount > 0).length }, { label: "Added to cart", value: rows.filter(row => row.addToCartCount > 0).length }, { label: "Started checkout", value: rows.filter(row => row.checkoutStartedAt).length }, { label: "Completed checkout", value: rows.filter(row => row.checkoutCompletedAt).length }]} />
            <MerchantBars title="Visit activity" note="Events collected from the visits shown below." points={[{ label: "Page views", value: rows.reduce((n,row) => n + row.pageViewCount, 0) }, { label: "Product views", value: rows.reduce((n,row) => n + row.productViewCount, 0) }, { label: "Cart additions", value: rows.reduce((n,row) => n + row.addToCartCount, 0) }]} />
          </div>
          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Storefront sessions</span><h2>Visitor activity</h2></div>
              <label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label="Search sessions on this page" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search this page" /></label>
            </div>

            <div className="merchant-filters" aria-label="Session filters">
              <label>Traffic source<select aria-label="Traffic source" value={source} onChange={event => changeSource(event.target.value as PixelJourneySource | "ALL")}><option value="ALL">All sources</option>{SOURCES.map(value => <option key={value} value={value}>{filterSourceLabel(value)}</option>)}</select></label>
              <label>Checkout<select aria-label="Checkout progress" value={checkout} onChange={event => changeCheckout(event.target.value as CheckoutFilter)}><option value="ALL">All visits</option><option value="COMPLETED">Completed checkout</option><option value="NOT_COMPLETED">No completed checkout</option></select></label>
              <p>Checkout events and Shopify order links are shown separately.</p>
            </div>
            {sessions.error ? <StatePanel tone="error" title="Pixel sessions could not be loaded." description={sessions.error} action={<button className="secondary-button" type="button" onClick={() => void sessions.reload()}>Retry</button>} />
              : sessions.loading ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
              : rows.length ? <SessionTable rows={rows} onSelect={setSelectedSessionId} />
              : <StatePanel title="No sessions match this page." description={query ? "Search applies only to the currently loaded page. Traffic-source and checkout filters are applied by the server." : "No first-party sessions match the selected filters yet."} />}

            {sessions.data ? <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(rows.length)} shown · {formatNumber(sessions.data.pagination.total)} sessions · page {page} of {totalPages}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div> : null}
          </section>
          {rows[0] ? <section className="merchant-detail-region" aria-label="Selected visit details"><SessionDetailScreen sessionId={rows.find(row => row.id === selectedSessionId)?.id ?? rows[0].id} embedded /></section> : null}
        </>
      ) : null}
    </div>
  );

  function changeSource(next: PixelJourneySource | "ALL") {
    setSource(next);
    setPage(1);
  }

  function changeCheckout(next: CheckoutFilter) {
    setCheckout(next);
    setPage(1);
  }
}

function SessionTable({ rows, onSelect }: { rows: PixelJourneySession[]; onSelect(id: string): void }) {
  return <div className="table-wrap"><table className="merchant-table"><thead><tr><th>Visit</th><th>Source & activity</th><th>Products explored</th><th>Checkout</th><th /></tr></thead><tbody>{rows.map(session => {
    const firstProduct = session.products[0];
    const outcome = session.checkoutCompletedAt ? "Completed" : session.checkoutStartedAt ? "Started" : session.addToCartCount ? "Added to cart" : "Browsing";
    return <tr key={session.id}>
      <td><strong>{formatDateTime(session.startedAt)}</strong><small>{formatDuration(session.startedAt, session.endedAt)} · {formatNumber(session.eventCount)} events</small></td>
      <td><strong>{sessionSources(session).map(sourceLabel).join(" → ") || "Unknown"}</strong><small>{formatNumber(session.pageViewCount)} pages · {formatNumber(session.productViewCount)} product views · {formatNumber(session.addToCartCount)} cart additions</small></td>
      <td>{firstProduct ? <><ProductIdentity productId={firstProduct.product?.id} title={firstProduct.product?.title ?? "Unmatched product"} /><small>{session.products.length > 1 ? `+${session.products.length - 1} more products` : ""}</small></> : <span className="merchant-muted">No product viewed</span>}</td>
      <td><StatusBadge status={outcome} tone={session.checkoutCompletedAt ? "good" : "neutral"} /><small>{session.orderLinkStatus === "LINKED" ? "Shopify order linked" : "No Shopify order linked"}</small></td>
      <td><button className="row-action" onClick={() => onSelect(session.id)}>Show visit below</button><small>{session.dataQualityFlags.length ? `${session.dataQualityFlags.length} quality notes` : "No quality notes"}</small></td>
    </tr>;
  })}</tbody></table></div>;
}

function filterSourceLabel(source: PixelJourneySource) {
  if (source === "META") return "Other source";
  return sourceLabel(source);
}

function sourceLabel(source: SessionDisplaySource) {
  if (source === "FACEBOOK") return "Other source";
  if (source === "INSTAGRAM") return "Other source";
  if (source === "META" || source === "GOOGLE") return "Other source";
  if (source === "REFERRER") return "Referring site";
  if (source === "UTM") return "Campaign link";
  return titleCase(source);
}

function sessionSources(session: PixelJourneySession) {
  const values: SessionDisplaySource[] = [];
  for (const touch of session.touches) {
    const source = displayTouchSource(touch);
    if (values.at(-1) !== source) values.push(source);
  }
  return values;
}

function displayTouchSource(touch: PixelSessionTouch): SessionDisplaySource {
  const utmSource = touch.utmSource?.trim().toLowerCase() ?? "";
  const utmMedium = touch.utmMedium?.trim().toLowerCase() ?? "";
  const referrer = touch.referrerUrl?.trim().toLowerCase() ?? "";
  const instagram = utmSource === "instagram" || utmSource === "ig" || utmSource === "instagram.com" || referrer.includes("instagram.com");
  const facebook = utmSource === "facebook" || utmSource === "fb" || utmSource === "facebook.com" || utmSource === "fb.com" || referrer.includes("facebook.com") || referrer.includes("fb.com");

  if (touch.source === "META") {
    if (instagram) return "INSTAGRAM";
    if (facebook) return "FACEBOOK";
    return "META";
  }

  const paidUtm = touch.source === "UTM" && (utmMedium === "cpc" || utmMedium === "ppc" || utmMedium === "paid_social" || utmMedium === "paid-social" || utmMedium === "paidsocial" || utmMedium.includes("paid"));
  if (paidUtm && instagram) return "INSTAGRAM";
  if (paidUtm && facebook) return "FACEBOOK";

  return touch.source;
}

function sessionSearchText(session: PixelJourneySession) {
  return [
    session.id,
    session.browserSessionId,
    session.anonymousVisitorId,
    session.landingPageUrl,
    session.shopifyOrderExternalId,
    ...session.touches.flatMap((touch) => [touch.source, sourceLabel(displayTouchSource(touch)), touch.referrerUrl, touch.utmSource, touch.metaAdExternalId, touch.metaAd?.name, touch.utmCampaign]),
    ...session.products.flatMap((product) => [product.shopifyProductExternalId, product.shopifyVariantExternalId, product.product?.title, product.variant?.title, product.variant?.sku]),
    ...session.collections.flatMap((collection) => [collection.shopifyCollectionExternalId, collection.collection?.title]),
  ].filter(Boolean).join(" ").toLowerCase();
}

function formatDuration(start: string, end: string) {
  const ms = Math.max(0, new Date(end).getTime() - new Date(start).getTime());
  if (!Number.isFinite(ms)) return "—";
  const minutes = ms / 60_000;
  if (minutes < 1) return `${Math.round(ms / 1000)} sec`;
  if (minutes < 60) return `${minutes.toFixed(minutes < 10 ? 1 : 0)} min`;
  return `${(minutes / 60).toFixed(1)} hr`;
}
