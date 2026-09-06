"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDateTime, formatNumber, titleCase } from "@/shared/lib/format";
import { getPixelVisitorJourney } from "../pixel-journey.api";
import type { PixelJourneySession } from "../pixel-journey.types";

export function VisitorJourneyScreen({ anonymousVisitorId }: { anonymousVisitorId: string }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const journey = useApiResource(
    storeId ? `pixel-visitor-journey:${storeId}:${anonymousVisitorId}` : null,
    () => getPixelVisitorJourney(storeId!, anonymousVisitorId, 100),
  );

  if (!store) return null;

  if (journey.loading && !journey.data) {
    return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow="Stride Pixel · pseudonymous journey" title="Loading journey…" description="Reading retained sessions associated with the same anonymous visitor identifier." /><div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div></div>;
  }

  if (journey.error || !journey.data) {
    return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow="Stride Pixel · pseudonymous journey" title="Visitor Journey" description="Observed first-party sessions associated with one anonymous identifier." actions={<Link className="secondary-button" href="/app/behavior/sessions">Back to sessions</Link>} /><StatePanel tone="error" title="This retained visitor journey could not be loaded." description={journey.error ?? "No journey response was returned."} action={<button className="secondary-button" type="button" onClick={() => void journey.reload()}>Retry</button>} /></div>;
  }

  const data = journey.data;
  const completed = data.sessions.filter((session) => session.checkoutCompletedAt).length;
  const linked = data.sessions.filter((session) => session.orderLinkStatus === "LINKED").length;

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="Stride Pixel · pseudonymous journey"
        title={`Visitor ${shortId(data.anonymousVisitorId)}`}
        description="Chronological retained sessions that share one anonymous visitor identifier. This identifier is pseudonymous browser evidence, not a customer profile or verified person."
        actions={<><Link className="secondary-button" href="/app/behavior/sessions">Back to sessions</Link><Link className="secondary-button" href="/app/attribution">Journey attribution</Link><button className="secondary-button" type="button" onClick={() => void journey.reload()}>Refresh</button></>}
      />

      <section className="v1-context-bar">
        <div className="v1-context-main"><SourceBadge source="STRIDE" label="Observed visitor sequence" /><strong>{formatNumber(data.sessionCount)} retained sessions</strong><span>{formatDateTime(data.firstSeenAt)} → {formatDateTime(data.lastSeenAt)}</span></div>
        <div className="v1-context-caveat"><span>{data.interpretation}</span></div>
      </section>

      <section className="v1-kpi-grid">
        <JourneyKpi label="Sessions" value={formatNumber(data.sessionCount)} detail="Within retained first-party evidence" />
        <JourneyKpi label="Checkout completed" value={formatNumber(completed)} detail="Observed session checkout completions" />
        <JourneyKpi label="Linked Shopify orders" value={formatNumber(linked)} detail="Exact order-link state" />
        <JourneyKpi label="Distinct sources" value={formatNumber(new Set(data.sessions.flatMap((session) => session.touches.map((touch) => touch.source))).size)} detail="Across retained source touches" />
      </section>

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Chronological sequence</span><h2>Observed sessions</h2></div><span className="text-sm opacity-65">Oldest → newest</span></div>
        <div className="grid gap-3 p-4">
          {data.sessions.map((session, index) => <JourneySessionCard session={session} index={index + 1} key={session.id} />)}
        </div>
      </section>

      <div className="data-footnote"><strong>Privacy / interpretation:</strong> this view groups retained sessions by an anonymous visitor identifier supplied to the first-party event model. It is not enriched into customer identity and does not prove that an observed touch caused a purchase.</div>
    </div>
  );
}

function JourneySessionCard({ session, index }: { session: PixelJourneySession; index: number }) {
  const sources = compactSources(session);
  const products = session.products.map((product) => product.product?.title ?? product.shopifyProductExternalId).filter(Boolean);
  return (
    <article className="surface-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-60">Session {index}</span><h3 className="mt-1 text-lg font-semibold">{sources.map(titleCase).join(" → ") || "Unknown source"}</h3><p className="mt-1 text-sm opacity-70">{formatDateTime(session.startedAt)} · {formatDuration(session.startedAt, session.endedAt)}</p></div>
        <div className="flex flex-wrap gap-2"><StatusBadge status={session.checkoutCompletedAt ? "CHECKOUT COMPLETED" : session.checkoutStartedAt ? "CHECKOUT STARTED" : "NO CHECKOUT"} tone={session.checkoutCompletedAt ? "good" : session.checkoutStartedAt ? "warn" : "neutral"} /><StatusBadge status={session.orderLinkStatus} tone={session.orderLinkStatus === "LINKED" ? "good" : session.orderLinkStatus === "PENDING" ? "warn" : "neutral"} /></div>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-4">
        <div><span className="text-xs opacity-60">Events</span><strong className="block text-sm">{formatNumber(session.eventCount)}</strong></div>
        <div><span className="text-xs opacity-60">Product views</span><strong className="block text-sm">{formatNumber(session.productViewCount)}</strong></div>
        <div><span className="text-xs opacity-60">Add to cart</span><strong className="block text-sm">{formatNumber(session.addToCartCount)}</strong></div>
        <div><span className="text-xs opacity-60">Products</span><strong className="block truncate text-sm">{products.slice(0, 2).join(", ") || "—"}{products.length > 2 ? ` +${products.length - 2}` : ""}</strong></div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><span className="text-xs opacity-65">{session.dataQualityFlags.length ? `${session.dataQualityFlags.map(titleCase).join(" · ")}` : "No session-level conflict flags"}</span><Link className="row-action" href={`/app/behavior/sessions/${session.id}`}>Inspect session ↗</Link></div>
    </article>
  );
}

function JourneyKpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="v1-kpi"><div className="v1-kpi-head"><span>{label}</span></div><strong>{value}</strong><small>{detail}</small></article>;
}

function compactSources(session: PixelJourneySession) {
  const values: string[] = [];
  for (const touch of session.touches) if (values.at(-1) !== touch.source) values.push(touch.source);
  return values;
}

function shortId(value: string) {
  return value.length <= 22 ? value : `${value.slice(0, 10)}…${value.slice(-8)}`;
}

function formatDuration(start: string, end: string) {
  const ms = Math.max(0, new Date(end).getTime() - new Date(start).getTime());
  if (!Number.isFinite(ms)) return "—";
  const minutes = ms / 60_000;
  if (minutes < 1) return `${Math.round(ms / 1000)} sec`;
  if (minutes < 60) return `${minutes.toFixed(minutes < 10 ? 1 : 0)} min`;
  return `${(minutes / 60).toFixed(1)} hr`;
}
