"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDateTime, formatNumber, titleCase } from "@/shared/lib/format";
import { getPixelSessions } from "../pixel-journey.api";
import type { PixelJourneySession, PixelJourneySource } from "../pixel-journey.types";
import { getPixelStatus } from "../pixel.api";

const PAGE_SIZE = 50;
const SOURCES: PixelJourneySource[] = ["META", "GOOGLE", "TIKTOK", "UTM", "REFERRER", "DIRECT", "UNKNOWN"];

type CheckoutFilter = "ALL" | "COMPLETED" | "NOT_COMPLETED";

export function SessionsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [page, setPage] = useState(1);
  const [source, setSource] = useState<PixelJourneySource | "ALL">("ALL");
  const [checkout, setCheckout] = useState<CheckoutFilter>("ALL");
  const [query, setQuery] = useState("");

  const status = useApiResource(storeId ? `pixel-status:${storeId}` : null, () => getPixelStatus(storeId!));
  const installed = status.data?.status === "ACTIVE";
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
  const rows = useMemo(() => (sessions.data?.items ?? []).filter((session) => {
    if (!needle) return true;
    return sessionSearchText(session).includes(needle);
  }), [needle, sessions.data?.items]);
  const totalPages = sessions.data ? Math.max(1, Math.ceil(sessions.data.pagination.total / sessions.data.pagination.limit)) : 1;

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="Stride Pixel · pseudonymous first-party evidence"
        title="Session Explorer"
        description="Inspect materialized storefront sessions, source touches, Shopify entity resolution and checkout/order-link state. Browser and visitor identifiers remain pseudonymous and are not treated as customer identity."
        actions={<><Link className="secondary-button" href="/app/behavior">Behavior analytics</Link><Link className="secondary-button" href="/app/attribution">Journey attribution</Link><button className="secondary-button" type="button" disabled={!installed} onClick={() => void sessions.reload()}>Refresh</button></>}
      />

      {status.loading && !status.data ? <StatePanel eyebrow="STRIDE PIXEL" title="Reading Pixel installation state…" /> : null}
      {status.error ? <StatePanel tone="error" title="Pixel status could not be loaded." description={status.error} action={<button className="secondary-button" type="button" onClick={() => void status.reload()}>Retry</button>} /> : null}
      {status.data && !installed ? <StatePanel eyebrow="STRIDE PIXEL REQUIRED" title="Install Stride Pixel before exploring sessions." description={status.data.lastError ?? "Sessions are built from retained storefront events after the Pixel is active."} action={<Link className="primary-button" href="/app/integrations">Open Pixel setup</Link>} /> : null}

      {installed ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="STRIDE" label="Pixel session read model" /><strong>Pseudonymous session evidence</strong><span>Filter by source or checkout completion without joining to customer identity.</span></div>
            <div className="v1-context-caveat"><span>Observed sequence only · no causal attribution implied</span></div>
          </section>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Materialized sessions</span><h2>Observed storefront activity</h2></div>
              <label className="v1-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search IDs, products, ads, landing page" /></label>
            </div>

            <div className="inventory-filter-row px-4 py-3" aria-label="Session filters">
              <span className="filter-label">Source</span>
              <button className={source === "ALL" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeSource("ALL")}>All</button>
              {SOURCES.map((value) => <button className={source === value ? "filter-chip active" : "filter-chip"} type="button" key={value} onClick={() => changeSource(value)}>{titleCase(value)}</button>)}
              <span className="filter-divider" />
              <span className="filter-label">Checkout</span>
              <button className={checkout === "ALL" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeCheckout("ALL")}>All</button>
              <button className={checkout === "COMPLETED" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeCheckout("COMPLETED")}>Completed</button>
              <button className={checkout === "NOT_COMPLETED" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeCheckout("NOT_COMPLETED")}>Not completed</button>
            </div>

            {sessions.error ? <StatePanel tone="error" title="Pixel sessions could not be loaded." description={sessions.error} action={<button className="secondary-button" type="button" onClick={() => void sessions.reload()}>Retry</button>} />
              : sessions.loading ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
              : rows.length ? <SessionTable rows={rows} />
              : <StatePanel title="No sessions match this view." description={query ? "The search only filters the current backend page. Clear it or change the source/checkout filters." : "No materialized first-party sessions match these backend filters yet."} />}

            {sessions.data ? <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(sessions.data.pagination.total)} sessions · page {page} of {totalPages}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div> : null}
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

function SessionTable({ rows }: { rows: PixelJourneySession[] }) {
  return <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Started</th><th>Source path</th><th>Activity</th><th>Products</th><th>Checkout</th><th>Order link</th><th>Identity quality</th><th>Visitor</th><th /></tr></thead><tbody>{rows.map((session) => {
    const sources = sessionSources(session);
    const exactTouches = session.touches.filter((touch) => touch.metaResolutionStatus === "EXACT").length;
    return <tr key={session.id}>
      <td><div className="v1-table-primary"><strong>{formatDateTime(session.startedAt)}</strong><span>{formatDuration(session.startedAt, session.endedAt)} · {formatNumber(session.eventCount)} events</span></div></td>
      <td><div className="v1-table-primary"><strong>{sources.map(titleCase).join(" → ") || "Unknown"}</strong><span>{session.touches.length} touch{session.touches.length === 1 ? "" : "es"}{exactTouches ? ` · ${exactTouches} exact Meta` : ""}</span></div></td>
      <td><div className="v1-table-primary"><strong>{formatNumber(session.pageViewCount)} pages · {formatNumber(session.productViewCount)} product views</strong><span>{formatNumber(session.addToCartCount)} add to cart · {formatNumber(session.searchCount)} searches</span></div></td>
      <td>{session.products.length ? <div className="v1-table-primary"><strong>{session.products[0]?.product?.title ?? session.products[0]?.shopifyProductExternalId ?? "Observed product"}</strong><span>{session.products.length > 1 ? `+${session.products.length - 1} more` : titleCase(session.products[0]?.resolutionStatus)}</span></div> : "—"}</td>
      <td><StatusBadge status={session.checkoutCompletedAt ? "COMPLETED" : session.checkoutStartedAt ? "STARTED" : "NONE"} tone={session.checkoutCompletedAt ? "good" : session.checkoutStartedAt ? "warn" : "neutral"} /></td>
      <td><StatusBadge status={session.orderLinkStatus} tone={session.orderLinkStatus === "LINKED" ? "good" : session.orderLinkStatus === "PENDING" ? "warn" : "neutral"} /></td>
      <td>{session.dataQualityFlags.length ? <StatusBadge status={`${session.dataQualityFlags.length} FLAG${session.dataQualityFlags.length === 1 ? "" : "S"}`} tone="warn" /> : <StatusBadge status="CLEAN" tone="good" />}</td>
      <td>{session.anonymousVisitorId ? <Link className="row-action" href={`/app/behavior/journeys/${encodeURIComponent(session.anonymousVisitorId)}`}>{shortId(session.anonymousVisitorId)} ↗</Link> : "—"}</td>
      <td><Link className="row-action" href={`/app/behavior/sessions/${session.id}`}>Inspect ↗</Link></td>
    </tr>;
  })}</tbody></table></div>;
}

function sessionSources(session: PixelJourneySession) {
  const values: PixelJourneySource[] = [];
  for (const touch of session.touches) if (values.at(-1) !== touch.source) values.push(touch.source);
  return values;
}

function sessionSearchText(session: PixelJourneySession) {
  return [
    session.id,
    session.browserSessionId,
    session.anonymousVisitorId,
    session.landingPageUrl,
    session.shopifyOrderExternalId,
    ...session.touches.flatMap((touch) => [touch.source, touch.metaAdExternalId, touch.metaAd?.name, touch.utmCampaign]),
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
