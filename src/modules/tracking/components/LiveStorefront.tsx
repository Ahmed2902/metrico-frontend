"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RowLabel, StepCell } from "./funnel-cells";
import "./funnel-cells.css";
import { Chips, Journey, StatGrid } from "./TrackingBits";
import { Badge, Button, Card, ChannelChip, DataTable, Drawer, EmptyState, PerformanceChart, type Column, LoadingState, UnknownValue, figure } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getDeviceBreakdown, getFunnel, getSession, getSessions, type DeviceBreakdown, type Funnel, type SessionDetail, type SessionList, type SessionSummary } from "../storefront.api";
import { FunnelVisual } from "./TrackingViews";
import { liveFunnelVisual } from "../tracking-views.model";
import { adChannel, count, duration, flagText, rateText, reached } from "../storefront.model";

const PAGE_SIZE = 20;

function Source({ s }: { s: SessionSummary["source"] }) {
  const ch = adChannel(s);
  return ch ? <ChannelChip channel={ch}>{s.label}</ChannelChip> : <span>{s.label}</span>;
}

/* What the Metrico Pixel saw on the storefront. Anonymous sessions: no visitor id, email, phone, IP or click-id value. This is
   observed behaviour, not provider attribution and not proof that an ad caused a purchase. */
export function LiveStorefront({ storeId, timeZone, sessionId, onSession }: { storeId: string; timeZone: string; sessionId: string | null; onSession: (id: string | null) => void }) {
  const { filters } = useSharedFilters();
  const [funnel, setFunnel] = useState<Funnel | null>(null);
  // Device is read beside the funnel. If it cannot be read (the server may not have it yet) the card keeps saying Not captured.
  const [devices, setDevices] = useState<DeviceBreakdown | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setFunnel(null); setDevices(null); setError(null);
    // Read together, so the device card never shows Not captured for a moment and then changes.
    Promise.all([getFunnel(storeId, { from: filters.from, to: filters.to }), getDeviceBreakdown(storeId, { from: filters.from, to: filters.to }).catch(() => null)])
      .then(([d, dev]) => { if (!cancelled) { setFunnel(d); setDevices(dev); } })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the storefront funnel."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);

  return (
    <div className="mx-stack" data-testid="storefront-live">
      {error ? <EmptyState title="Could not load the storefront funnel" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !funnel ? <LoadingState /> : (
        <>
          <p className="mx-note" style={{ margin: 0 }} data-testid="storefront-note">What the Metrico Pixel observed on your storefront. Sessions are anonymous. This is behaviour, not ad attribution.</p>
          <FunnelView f={funnel} devices={devices} timeZone={timeZone} />
          <SessionsView storeId={storeId} f={funnel} timeZone={timeZone} onSession={onSession} />
          <ul className="mx-plain" aria-label="About these numbers">{funnel.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
        </>
      )}
      <Drawer open={sessionId !== null} onClose={() => onSession(null)} title={sessionId ? "Session" : "Session"}>
        {sessionId ? <SessionPanel key={`${storeId}:${sessionId}`} storeId={storeId} id={sessionId} timeZone={timeZone} /> : null}
      </Drawer>
    </div>
  );
}

function FunnelView({ f, devices, timeZone }: { f: Funnel; devices: DeviceBreakdown | null; timeZone: string }) {
  const t = f.totals;
  const p = f.purchases;
  const none = <p className="mx-note mx-table-none">No visits in these dates.</p>;
  const sourceCols: Column<Funnel["bySource"][number]>[] = [
    { key: "s", header: "Source", render: (r) => <Source s={{ ...r }} /> },
    { key: "n", header: "Sessions", align: "end", render: (r) => (typeof r.sessions === "number" && typeof r.sessions === "number" ? <StepCell value={r.sessions} of={r.sessions} tone="blue" /> : count(r.sessions)) },
    { key: "v", header: "Product views", align: "end", render: (r) => (typeof r.productViewSessions === "number" && typeof r.sessions === "number" ? <StepCell value={r.productViewSessions} of={r.sessions} tone="teal" /> : count(r.productViewSessions)) },
    { key: "a", header: "Added to cart", align: "end", render: (r) => (typeof r.addToCartSessions === "number" && typeof r.sessions === "number" ? <StepCell value={r.addToCartSessions} of={r.sessions} tone="amber" /> : count(r.addToCartSessions)) },
    { key: "c", header: "Started checkout", align: "end", render: (r) => (typeof r.checkoutStartedSessions === "number" && typeof r.sessions === "number" ? <StepCell value={r.checkoutStartedSessions} of={r.sessions} tone="amber" /> : count(r.checkoutStartedSessions)) },
    { key: "cc", header: "Completed checkout", align: "end", render: (r) => (typeof r.checkoutCompletedSessions === "number" && typeof r.sessions === "number" ? <StepCell value={r.checkoutCompletedSessions} of={r.sessions} tone="amber" /> : count(r.checkoutCompletedSessions)) },
    { key: "p", header: "Linked to an order", align: "end", render: (r) => (typeof r.purchaseSessions === "number" && typeof r.sessions === "number" ? <StepCell value={r.purchaseSessions} of={r.sessions} tone="green" /> : count(r.purchaseSessions)) },
    { key: "r", header: "Session to order", align: "end", render: (r) => rateText(r.rates.sessionToPurchase) },
  ];
  const deviceCols: Column<NonNullable<Extract<Funnel["byDevice"], { state: "CAPTURED" }>["items"][number]>>[] = [
    { key: "dv", header: "Device", render: (r) => <RowLabel label={r.label} kind="device" /> },
    ...(sourceCols.slice(1) as unknown as Column<NonNullable<Extract<Funnel["byDevice"], { state: "CAPTURED" }>["items"][number]>>[]),
  ];
  const dayCols: Column<Funnel["byDay"][number]>[] = [
    { key: "d", header: "Day", render: (r) => formatStoreDate(r.date, timeZone, { month: "short", day: "numeric" }) },
    { key: "n", header: "Sessions", align: "end", render: (r) => (typeof r.sessions === "number" && typeof r.sessions === "number" ? <StepCell value={r.sessions} of={r.sessions} tone="blue" /> : count(r.sessions)) },
    { key: "v", header: "Product views", align: "end", render: (r) => (typeof r.productViewSessions === "number" && typeof r.sessions === "number" ? <StepCell value={r.productViewSessions} of={r.sessions} tone="teal" /> : count(r.productViewSessions)) },
    { key: "a", header: "Added to cart", align: "end", render: (r) => (typeof r.addToCartSessions === "number" && typeof r.sessions === "number" ? <StepCell value={r.addToCartSessions} of={r.sessions} tone="amber" /> : count(r.addToCartSessions)) },
    { key: "c", header: "Started checkout", align: "end", render: (r) => (typeof r.checkoutStartedSessions === "number" && typeof r.sessions === "number" ? <StepCell value={r.checkoutStartedSessions} of={r.sessions} tone="amber" /> : count(r.checkoutStartedSessions)) },
    { key: "p", header: "Linked to an order", align: "end", render: (r) => (typeof r.purchaseSessions === "number" && typeof r.sessions === "number" ? <StepCell value={r.purchaseSessions} of={r.sessions} tone="green" /> : count(r.purchaseSessions)) },
    { key: "r", header: "Session to order", align: "end", render: (r) => rateText(r.rates.sessionToPurchase) },
  ];
  return (
    <>
      <FunnelVisual m={liveFunnelVisual(f, devices)} />
      <div className="mx-grid mx-grid-2">
        <Card title="Rates">
          <dl className="mx-finding-meta" data-testid="funnel-rates">
            <div><dt>Product view to cart</dt><dd>{figure(rateText(t.rates.viewToCart))}</dd></div>
            <div><dt>Cart to checkout</dt><dd>{figure(rateText(t.rates.cartToCheckout))}</dd></div>
            <div><dt>Checkout to order</dt><dd>{figure(rateText(t.rates.checkoutToPurchase))}</dd></div>
            <div><dt>Session to order</dt><dd>{figure(rateText(t.rates.sessionToPurchase))}</dd></div>
            <div><dt>Checkout drop-off</dt><dd>{figure(rateText(t.rates.checkoutDropOff))}</dd></div>
            <div><dt>Cart views</dt><dd>{count(t.cartViewSessions)}</dd></div>
            <div><dt>Completed checkout</dt><dd>{count(t.checkoutCompletedSessions)}</dd></div>
          </dl>
          <p className="mx-note" style={{ margin: 0 }}>A step has no rate when the step before it had no sessions. It is not 0%.</p>
        </Card>
      </div>

      <Card title="Does the funnel match Shopify?">
        <dl className="mx-finding-meta" data-testid="funnel-reconciliation">
          <div><dt>Shopify orders</dt><dd>{count(p.shopifyOrders)}</dd></div>
          <div><dt>Orders with a session</dt><dd>{count(p.ordersWithSession)}</dd></div>
          <div><dt>Orders without a session</dt><dd data-testid="orders-without-session">{count(p.ordersWithoutSession)}</dd></div>
          <div><dt>Sessions linked to an order</dt><dd>{count(p.funnelPurchases)}</dd></div>
          <div><dt>Day-boundary difference</dt><dd>{count(p.boundaryDifference)}</dd></div>
          <div><dt>Coverage</dt><dd>{figure(rateText(p.coverage))}</dd></div>
        </dl>
        <p className="mx-note" style={{ margin: 0 }} data-testid="funnel-explanation">{p.explanation}</p>
      </Card>

      {t.sessions > 0 && f.byDay.length >= 2 ? (
        <Card title="Sessions and orders per day">
          <PerformanceChart
            title="Daily"
            dates={f.byDay.map((d) => d.date)}
            labels={f.byDay.map((d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }))}
            longLabels={f.byDay.map((d) => formatStoreDate(d.date, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
            height={220}
            metrics={[
              { key: "sessions", label: "Sessions", color: "var(--mx-chart-1)", values: f.byDay.map((d) => d.sessions), format: (n) => `${Math.round(n)} sessions`, headline: `${count(t.sessions)} sessions` },
              { key: "orders", label: "Linked to an order", color: "var(--mx-chart-3)", values: f.byDay.map((d) => d.purchaseSessions), format: (n) => `${Math.round(n)} sessions`, headline: `${count(t.purchaseSessions)} linked` },
            ]}
          />
        </Card>
      ) : null}
      <Card title="By day" padded={false}><DataTable caption="Storefront funnel by day" empty={none} rows={t.sessions === 0 ? [] : f.byDay} rowKey={(r) => r.date} columns={dayCols} /></Card>
      {f.byDevice.state === "CAPTURED" ? (
        <Card title="By device" padded={false}>
          <DataTable caption="Storefront funnel by device" rows={f.byDevice.items} rowKey={(r) => r.key} columns={deviceCols} />
          <p className="mx-note mx-cohort-note">A device with fewer than {f.byDevice.minSessions} sessions has no rates.{f.byDevice.notCaptured > 0 ? ` ${count(f.byDevice.notCaptured)} sessions have no device recorded.` : ""}</p>
        </Card>
      ) : null}
      <Card title="By source" padded={false}>
        <DataTable caption="Storefront funnel by source" empty={none} rows={f.bySource} rowKey={(r) => r.key} columns={sourceCols} />
      </Card>
    </>
  );
}

function SessionsView({ storeId, f, timeZone, onSession }: { storeId: string; f: Funnel; timeZone: string; onSession: (id: string) => void }) {
  const { filters } = useSharedFilters();
  const [page, setPage] = useState(1);
  const [channel, setChannel] = useState("");
  const [purchased, setPurchased] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [data, setData] = useState<SessionList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { setPage(1); }, [filters.from, filters.to, channel, purchased, completed]);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getSessions(storeId, { from: filters.from, to: filters.to, page, limit: PAGE_SIZE, ...(channel ? { channel } : {}), ...(purchased ? { purchased: true } : {}), ...(completed ? { checkoutCompleted: true } : {}) })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load sessions."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, page, channel, purchased, completed, attempt]);

  const channels = [...new Set(f.bySource.map((s) => s.channel).filter((c): c is string => !!c))];
  const cols: Column<SessionSummary>[] = [
    { key: "id", header: "Session", render: (s) => <button type="button" className="mx-link-button" onClick={() => onSession(s.id)}>{s.id.slice(0, 8)}</button> },
    { key: "d", header: "Started", render: (s) => formatStoreDate(s.startedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) },
    ...(data?.items.some((s) => s.device.state === "CAPTURED") ? [{ key: "dev", header: "Device", render: (s: SessionSummary) => (s.device.state === "CAPTURED" ? <RowLabel label={s.device.class === "UNKNOWN" ? "Unknown" : s.device.class.charAt(0) + s.device.class.slice(1).toLowerCase()} kind="device" /> : <span className="mx-note">Unknown</span>) }] : []),
    { key: "src", header: "Source", render: (s) => <Source s={s.source} /> },
    { key: "land", header: "Landing page", render: (s) => s.landingPath ?? <span className="mx-note">Unknown</span> },
    { key: "st", header: "Reached", render: (s) => reached(s) },
    { key: "ev", header: "Events", align: "end", render: (s) => count(s.counts.events) },
    { key: "min", header: "Time", align: "end", render: (s) => duration(s.durationSeconds) },
  ];
  const pages = data ? Math.max(1, Math.ceil(data.pagination.total / data.pagination.limit)) : 1;
  return (
    <Card title="Recent sessions" padded={false}>
      <div className="mx-row" style={{ padding: "var(--mx-space-3)" }}>
        <label className="mx-filter-field"><span>Source</span>
          <select aria-label="Session source" value={channel} onChange={(e) => setChannel(e.target.value)}>
            <option value="">All sources</option>
            {channels.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="mx-row" style={{ gap: "var(--mx-space-2)" }}><input type="checkbox" checked={completed} onChange={(e) => setCompleted(e.target.checked)} /> Completed checkout</label>
        <label className="mx-row" style={{ gap: "var(--mx-space-2)" }}><input type="checkbox" checked={purchased} onChange={(e) => setPurchased(e.target.checked)} /> Linked to an order</label>
      </div>
      {error ? <EmptyState title="Could not load sessions" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <LoadingState /> : data.items.length === 0 ? (channel || purchased || completed ? <EmptyState title="No sessions match" description="Try a wider date range or clear a filter." /> : <p className="mx-note mx-table-none">No visits in these dates.</p>) : (
        <>
          <DataTable caption="Sessions" rows={data.items} rowKey={(s) => s.id} columns={cols} />
          <div className="mx-row" style={{ padding: "var(--mx-space-3)", justifyContent: "space-between" }} data-testid="sessions-pager">
            <span className="mx-note">{count(data.pagination.total)} sessions · page {data.pagination.page} of {pages}</span>
            <span className="mx-row">
              <Button variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <Button variant="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </span>
          </div>
        </>
      )}
      <p className="mx-note mx-cohort-note">Sessions are anonymous: no names, emails, phone numbers, IP addresses or click-id values.</p>
    </Card>
  );
}

const when = (iso: string, tz: string) => formatStoreDate(iso, tz, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" });
const dash = (v: string | null | undefined) => (v ? v : <span className="mx-note">Not recorded</span>);

/** Everything the session endpoint returns, in sections. */
function SessionPanel({ storeId, id, timeZone }: { storeId: string; id: string; timeZone: string }) {
  const [d, setD] = useState<SessionDetail | null>(null);
  const [error, setError] = useState<{ message: string; missing: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setD(null); setError(null);
    getSession(storeId, id)
      .then((r) => { if (!cancelled) setD(r); })
      .catch((e: unknown) => { if (!cancelled) setError({ message: e instanceof Error ? e.message : "Could not load this session.", missing: typeof e === "object" && e !== null && (e as { status?: number }).status === 404 }); });
    return () => { cancelled = true; };
  }, [storeId, id, attempt]);
  if (error) return error.missing ? <EmptyState title="This session was not found" description="It may be outside your data retention window." /> : <EmptyState title="Could not load this session" description={error.message} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!d) return <LoadingState />;
  const c = d.counts;
  return (
    <div className="mx-stack" data-testid="session-drawer">
      <div className="mx-session-hero" data-testid="session-hero">
        <div className="mx-session-hero-main">
          <span className="mx-note">Session</span>
          <strong style={{ overflowWrap: "anywhere" }}>{d.id}</strong>
        </div>
        <span><Source s={d.source} /></span>
        {d.source.paid === null ? null : <Badge tone={d.source.paid ? "info" : "neutral"}>{d.source.paid ? "Paid visit" : "Not paid"}</Badge>}
      </div>

      <section aria-label="Overview">
        <h3 className="mx-section-title">Overview</h3>
        <StatGrid label="Session overview" items={[
          { label: "Started", value: when(d.startedAt, timeZone) },
          { label: "Ended", value: when(d.endedAt, timeZone) },
          { label: "Time on site", value: duration(d.durationSeconds) },
          { label: "How far it got", value: reached(d) },
          { label: "Visits that counted", value: count(d.touchCount) },
          d.device.state === "CAPTURED" ? { label: "Device", value: d.device.class === "UNKNOWN" ? <UnknownValue /> : d.device.class.charAt(0) + d.device.class.slice(1).toLowerCase() } : { label: "Device", value: "Not captured", tone: "muted" },
        ]} />
        {d.device.state === "CAPTURED" ? null : <p className="mx-note" style={{ margin: 0 }}>{d.device.reason}</p>}
      </section>

      <section aria-label="Source">
        <h3 className="mx-section-title">Where it came from</h3>
        <dl className="mx-kv-grid">
          <div><dt>Source</dt><dd><Source s={d.source} /></dd></div>
          <div><dt>Channel</dt><dd>{dash(d.source.channel)}</dd></div>
          <div><dt>Provider</dt><dd>{dash(d.source.provider)}</dd></div>
          <div><dt>Paid</dt><dd>{d.source.paid === null ? <UnknownValue /> : d.source.paid ? "Yes" : "No"}</dd></div>
          <div><dt>Landing page</dt><dd>{dash(d.landingPath)}</dd></div>
          <div><dt>Referrer</dt><dd>{dash(d.referrerHost)}</dd></div>
        </dl>
      </section>

      <section aria-label="Outcome">
        <h3 className="mx-section-title">Outcome</h3>
        <Journey label="How far this session got" steps={[
          { label: "Product viewed", done: d.stages.productView },
          { label: "Added to cart", done: d.stages.addToCart },
          { label: "Started checkout", done: d.stages.checkoutStarted },
          { label: "Completed checkout", done: d.stages.checkoutCompleted },
          { label: "Linked to a Shopify order", done: d.purchase.linked },
        ]} />
        {d.purchase.orderId ? <p style={{ margin: 0 }}><Link className="mx-card-link" href={`/app/orders?orderId=${encodeURIComponent(d.purchase.orderId)}`}>Open the order</Link></p> : <p className="mx-note" style={{ margin: 0 }}>{d.purchase.linked ? "The order is linked but its id is not available." : "No order was linked to this session."}</p>}
      </section>

      <section aria-label="Activity">
        <h3 className="mx-section-title">Activity</h3>
        <StatGrid label="What the shopper did" items={[
          { label: "Events", value: count(c.events) },
          { label: "Page views", value: count(c.pageViews) },
          { label: "Product views", value: count(c.productViews) },
          { label: "Collection views", value: count(c.collectionViews) },
          { label: "Searches", value: count(c.searches) },
          { label: "Add to cart", value: count(c.addToCart) },
          { label: "Cart views", value: count(c.cartViews) },
          { label: "Checkout steps", value: count(c.checkoutSteps) },
        ]} />
      </section>

      <section aria-label="Data quality">
        <h3 className="mx-section-title">Data quality</h3>
        {d.dataQualityFlags.length ? <ul className="mx-chip-list" data-testid="session-flags">{d.dataQualityFlags.map((f) => <li key={f}><Badge tone="warning">{flagText(f)}</Badge></li>)}</ul> : <p className="mx-note" style={{ margin: 0 }}>No data quality flags on this session.</p>}
      </section>

      <section aria-label="Visits">
        <h3 className="mx-section-title">Visits that can earn credit</h3>
        {d.touches.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No visits were recorded for this session.</p> : (
          <ol className="mx-stack" style={{ margin: 0, padding: 0, listStyle: "none" }} data-testid="session-touches">
            {d.touches.map((t) => (
              <li key={t.ordinal} className="mx-visit-card">
                <header>
                  <strong>Visit {t.ordinal}</strong>
                  <span className="mx-note">{when(t.at, timeZone)}</span>
                  <Source s={t.source} />
                </header>
                <span className="mx-note">Basis: {t.basis ? flagText(t.basis) : "Not recorded"}</span>
                <Chips label="Campaign tags" items={[
                  { label: "UTM source", value: t.utm.source ?? "none", muted: !t.utm.source },
                  { label: "medium", value: t.utm.medium ?? "none", muted: !t.utm.medium },
                  { label: "campaign", value: t.utm.campaign ?? "none", muted: !t.utm.campaign },
                ]} />
                <Chips label="Landing and referrer" items={[
                  { label: "Landing page", value: t.landingPath ?? "Not recorded", muted: !t.landingPath },
                  { label: "Referrer", value: t.referrerHost ?? "Not recorded", muted: !t.referrerHost },
                ]} />
                <Chips label="Ad match" items={[
                  { label: "Click ids seen", value: t.clickIdKinds.length ? t.clickIdKinds.join(", ") : "none", muted: t.clickIdKinds.length === 0 },
                  { label: "Campaign", value: t.campaignExternalId ?? "not matched", muted: !t.campaignExternalId },
                  { label: "Ad group", value: t.adGroupExternalId ?? "not matched", muted: !t.adGroupExternalId },
                  { label: "Ad", value: t.adExternalId ?? "not matched", muted: !t.adExternalId },
                ]} />
                <span className="mx-note">Click id kinds only, never the value.</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-label="Timeline">
        <h3 className="mx-section-title">Timeline</h3>
        {d.timeline.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No events.</p> : (
          <ol className="mx-timeline" aria-label="Session events" data-testid="session-timeline">
            {d.timeline.map((e, i) => (
              <li key={`${e.at}-${i}`}>
                <strong>{flagText(e.event)}</strong> <span className="mx-note">{when(e.at, timeZone)}{e.path ? ` · ${e.path}` : ""}{e.productExternalId ? ` · product ${e.productExternalId}` : ""}{e.collectionExternalId ? ` · collection ${e.collectionExternalId}` : ""}{e.quantity !== null ? ` · quantity ${e.quantity}` : ""}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
      {d.notes.length ? <ul className="mx-plain" aria-label="About this session">{d.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul> : null}
      <p className="mx-note">Anonymous session: no personal data is stored or shown.</p>
    </div>
  );
}
