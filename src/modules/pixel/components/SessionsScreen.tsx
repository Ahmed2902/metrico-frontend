"use client";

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
const SOURCES: PixelJourneySource[] = ["META", "GOOGLE", "TIKTOK", "UTM", "REFERRER", "DIRECT", "UNKNOWN"];

type CheckoutFilter = "ALL" | "COMPLETED" | "NOT_COMPLETED";
type SessionDisplaySource = PixelJourneySource | "FACEBOOK" | "INSTAGRAM";

export function SessionsScreen({ journeys = false }: { journeys?: boolean }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [page, setPage] = useState(1);
  const [source, setSource] = useState<PixelJourneySource | "ALL">("ALL");
  const [checkout, setCheckout] = useState<CheckoutFilter>("ALL");
  const [query, setQuery] = useState("");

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
    <div className="feature-page pixel-sessions-page">
      <PageHeader
        eyebrow="Storefront"
        title={journeys ? "Journeys" : "Sessions"}
        description={journeys ? "Find a visitor in recent sessions and open their journey to explore the full sequence of retained visits." : "Inspect observed storefront visits, traffic sources, product activity and checkout progress without exposing customer identity."}
        actions={<button className="secondary-button" type="button" disabled={!installed} onClick={() => void sessions.reload()}>Refresh</button>}
      />

      <nav className="analytics-subnav storefront-local-nav" aria-label="Storefront views">
        <Link href="/app/behavior">Overview</Link>
        <Link className={!journeys ? "active" : undefined} href="/app/behavior/sessions">Sessions</Link>
        <Link className={journeys ? "active" : undefined} href="/app/behavior/journeys">Journeys</Link>
        <Link href="/app/attribution">Attribution</Link>
      </nav>

      {!installed ? <StatePanel eyebrow="STRIDE PIXEL REQUIRED" title="Install Stride Pixel before exploring sessions." description={pixel?.lastError ?? "Sessions are built from retained storefront events after the Pixel is active."} action={<Link className="primary-button" href="/app/integrations">Open Pixel setup</Link>} /> : null}

      {installed ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><strong>Observed storefront sessions</strong><span>Filter by traffic source or checkout completion.</span></div>
            <div className="v1-context-caveat"><span>Observed sequence only · not a causal attribution claim</span></div>
          </section>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>{journeys ? "Journey explorer" : "Storefront sessions"}</span><h2>{journeys ? "Find a visitor journey" : "Visitor activity"}</h2></div>
              <label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label="Search sessions on this page" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search this page" /></label>
            </div>

            <div className="inventory-filter-row" aria-label="Session filters">
              <span className="filter-label">Traffic source</span>
              <button className={source === "ALL" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeSource("ALL")}>All</button>
              {SOURCES.map((value) => <button className={source === value ? "filter-chip active" : "filter-chip"} type="button" key={value} onClick={() => changeSource(value)}>{filterSourceLabel(value)}</button>)}
              <span className="filter-divider" />
              <span className="filter-label">Checkout</span>
              <button className={checkout === "ALL" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeCheckout("ALL")}>All</button>
              <button className={checkout === "COMPLETED" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeCheckout("COMPLETED")}>Completed</button>
              <button className={checkout === "NOT_COMPLETED" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeCheckout("NOT_COMPLETED")}>Not completed</button>
            </div>

            {sessions.error ? <StatePanel tone="error" title="Pixel sessions could not be loaded." description={sessions.error} action={<button className="secondary-button" type="button" onClick={() => void sessions.reload()}>Retry</button>} />
              : sessions.loading ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
              : rows.length ? <SessionTable rows={rows} journeys={journeys} />
              : <StatePanel title="No sessions match this page." description={query ? "Search applies only to the currently loaded page. Traffic-source and checkout filters are applied by the server." : "No first-party sessions match the selected filters yet."} />}

            {sessions.data ? <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(rows.length)} shown · {formatNumber(sessions.data.pagination.total)} sessions · page {page} of {totalPages}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div> : null}
          </section>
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

function SessionTable({ rows, journeys }: { rows: PixelJourneySession[]; journeys: boolean }) {
  return <div className="table-wrap"><table><thead><tr><th>Started</th><th>Traffic path</th><th>Activity</th><th>Products</th><th>Checkout</th><th>Order link</th><th>Data quality</th><th>Visitor</th><th /></tr></thead><tbody>{rows.map((session) => {
    const sources = sessionSources(session);
    const exactTouches = session.touches.filter((touch) => touch.metaResolutionStatus === "EXACT").length;
    const firstProduct = session.products[0];
    return <tr key={session.id}>
      <td><div className="table-primary"><strong>{formatDateTime(session.startedAt)}</strong><span>{formatDuration(session.startedAt, session.endedAt)} · {formatNumber(session.eventCount)} events</span></div></td>
      <td><div className="table-primary"><strong>{sources.map(sourceLabel).join(" → ") || "Unknown"}</strong><span>{session.touches.length} touch{session.touches.length === 1 ? "" : "es"}{exactTouches ? ` · ${exactTouches} exact Meta` : ""}</span></div></td>
      <td><div className="table-primary"><strong>{formatNumber(session.pageViewCount)} pages · {formatNumber(session.productViewCount)} product views</strong><span>{formatNumber(session.addToCartCount)} add to cart · {formatNumber(session.searchCount)} searches</span></div></td>
      <td>{session.products.length ? <div className="table-primary"><strong>{firstProduct?.product?.title ?? "Unmatched product"}</strong><span>{session.products.length > 1 ? `+${session.products.length - 1} more` : firstProduct?.product ? titleCase(firstProduct.resolutionStatus) : "Could not match to Shopify product"}</span></div> : "—"}</td>
      <td><StatusBadge status={session.checkoutCompletedAt ? "COMPLETED" : session.checkoutStartedAt ? "STARTED" : "NONE"} tone={session.checkoutCompletedAt ? "good" : session.checkoutStartedAt ? "warn" : "neutral"} /></td>
      <td><StatusBadge status={session.orderLinkStatus} tone={session.orderLinkStatus === "LINKED" ? "good" : session.orderLinkStatus === "PENDING" ? "warn" : "neutral"} /></td>
      <td>{session.dataQualityFlags.length ? <StatusBadge status={`${session.dataQualityFlags.length} FLAG${session.dataQualityFlags.length === 1 ? "" : "S"}`} tone="warn" /> : <StatusBadge status="CLEAN" tone="good" />}</td>
      <td>{session.anonymousVisitorId ? <Link className="row-action" href={`/app/behavior/journeys/${encodeURIComponent(session.anonymousVisitorId)}`}>{shortId(session.anonymousVisitorId)} →</Link> : "—"}</td>
      <td>{journeys && session.anonymousVisitorId ? <Link className="row-action" href={`/app/behavior/journeys/${encodeURIComponent(session.anonymousVisitorId)}`}>Open journey →</Link> : <Link className="row-action" href={`/app/behavior/sessions/${session.id}`}>Inspect →</Link>}</td>
    </tr>;
  })}</tbody></table></div>;
}

function filterSourceLabel(source: PixelJourneySource) {
  if (source === "META") return "Meta (all surfaces)";
  return sourceLabel(source);
}

function sourceLabel(source: SessionDisplaySource) {
  if (source === "FACEBOOK") return "Facebook";
  if (source === "INSTAGRAM") return "Instagram";
  if (source === "META") return "Meta (surface unknown)";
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

function shortId(value: string) {
  return value.length <= 14 ? value : `${value.slice(0, 7)}…${value.slice(-5)}`;
}

function formatDuration(start: string, end: string) {
  const ms = Math.max(0, new Date(end).getTime() - new Date(start).getTime());
  if (!Number.isFinite(ms)) return "—";
  const minutes = ms / 60_000;
  if (minutes < 1) return `${Math.round(ms / 1000)} sec`;
  if (minutes < 60) return `${minutes.toFixed(minutes < 10 ? 1 : 0)} min`;
  return `${(minutes / 60).toFixed(1)} hr`;
}
