"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, BarList, Button, Card, ChannelChip, DataTable, Drawer, EmptyState, PerformanceChart, type Column } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getFunnel, getSession, getSessions, type Funnel, type SessionDetail, type SessionList, type SessionSummary } from "../storefront.api";
import { adChannel, count, duration, flagText, funnelSteps, percent, rateText, reached } from "../storefront.model";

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
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setFunnel(null); setError(null);
    getFunnel(storeId, { from: filters.from, to: filters.to })
      .then((d) => { if (!cancelled) setFunnel(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the storefront funnel."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);

  return (
    <div className="mx-stack" data-testid="storefront-live">
      {error ? <EmptyState title="Could not load the storefront funnel" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !funnel ? <EmptyState title="Loading…" /> : (
        <>
          <p className="mx-note" style={{ margin: 0 }} data-testid="storefront-note">Real data: what the Metrico Pixel observed on your storefront. Sessions are anonymous. This is behaviour, not ad attribution.</p>
          <FunnelView f={funnel} timeZone={timeZone} />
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

function FunnelView({ f, timeZone }: { f: Funnel; timeZone: string }) {
  const t = f.totals;
  const steps = funnelSteps(t, t.rates);
  const top = Math.max(1, t.sessions);
  const p = f.purchases;
  const sourceCols: Column<Funnel["bySource"][number]>[] = [
    { key: "s", header: "Source", render: (r) => <Source s={{ ...r }} /> },
    { key: "n", header: "Sessions", align: "end", render: (r) => count(r.sessions) },
    { key: "v", header: "Product views", align: "end", render: (r) => count(r.productViewSessions) },
    { key: "a", header: "Added to cart", align: "end", render: (r) => count(r.addToCartSessions) },
    { key: "c", header: "Started checkout", align: "end", render: (r) => count(r.checkoutStartedSessions) },
    { key: "cc", header: "Completed checkout", align: "end", render: (r) => count(r.checkoutCompletedSessions) },
    { key: "p", header: "Linked to an order", align: "end", render: (r) => count(r.purchaseSessions) },
    { key: "r", header: "Session to order", align: "end", render: (r) => rateText(r.rates.sessionToPurchase) },
  ];
  const dayCols: Column<Funnel["byDay"][number]>[] = [
    { key: "d", header: "Day", render: (r) => formatStoreDate(r.date, timeZone, { month: "short", day: "numeric" }) },
    { key: "n", header: "Sessions", align: "end", render: (r) => count(r.sessions) },
    { key: "v", header: "Product views", align: "end", render: (r) => count(r.productViewSessions) },
    { key: "a", header: "Added to cart", align: "end", render: (r) => count(r.addToCartSessions) },
    { key: "c", header: "Started checkout", align: "end", render: (r) => count(r.checkoutStartedSessions) },
    { key: "p", header: "Linked to an order", align: "end", render: (r) => count(r.purchaseSessions) },
    { key: "r", header: "Session to order", align: "end", render: (r) => rateText(r.rates.sessionToPurchase) },
  ];
  return (
    <>
      <div className="mx-grid mx-grid-2">
        <Card title="Where shoppers drop off">
          <BarList
            ariaLabel="Storefront funnel from sessions to orders"
            items={steps.map((s, i) => ({ key: s.key, label: s.label, value: s.value, display: count(s.value), sub: i === 0 ? undefined : `${s.rate === null ? "Unknown" : percent(s.rate)} of the step before · ${percent(s.value / top)} of sessions`, color: i === steps.length - 1 ? "var(--mx-chart-3)" : "var(--mx-chart-1)" }))}
          />
        </Card>
        <Card title="Rates">
          <dl className="mx-finding-meta mx-meta-natural" data-testid="funnel-rates">
            <div><dt>Product view to cart</dt><dd>{rateText(t.rates.viewToCart)}</dd></div>
            <div><dt>Cart to checkout</dt><dd>{rateText(t.rates.cartToCheckout)}</dd></div>
            <div><dt>Checkout to order</dt><dd>{rateText(t.rates.checkoutToPurchase)}</dd></div>
            <div><dt>Session to order</dt><dd>{rateText(t.rates.sessionToPurchase)}</dd></div>
            <div><dt>Checkout drop-off</dt><dd>{rateText(t.rates.checkoutDropOff)}</dd></div>
            <div><dt>Cart views</dt><dd>{count(t.cartViewSessions)}</dd></div>
            <div><dt>Completed checkout</dt><dd>{count(t.checkoutCompletedSessions)}</dd></div>
          </dl>
          <p className="mx-note" style={{ margin: 0 }}>A rate shows Unknown when the step before it had no sessions, never 0%.</p>
        </Card>
      </div>

      <Card title="Does the funnel match Shopify?">
        <dl className="mx-finding-meta mx-meta-natural" data-testid="funnel-reconciliation">
          <div><dt>Shopify orders</dt><dd>{count(p.shopifyOrders)}</dd></div>
          <div><dt>Orders with a session</dt><dd>{count(p.ordersWithSession)}</dd></div>
          <div><dt>Orders without a session</dt><dd data-testid="orders-without-session">{count(p.ordersWithoutSession)}</dd></div>
          <div><dt>Sessions linked to an order</dt><dd>{count(p.funnelPurchases)}</dd></div>
          <div><dt>Day-boundary difference</dt><dd>{count(p.boundaryDifference)}</dd></div>
          <div><dt>Coverage</dt><dd>{rateText(p.coverage)}</dd></div>
        </dl>
        <p className="mx-note" style={{ margin: 0 }} data-testid="funnel-explanation">{p.explanation}</p>
      </Card>

      {f.byDay.length >= 2 ? (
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
      <Card title="By day" padded={false}><DataTable caption="Storefront funnel by day" rows={f.byDay} rowKey={(r) => r.date} columns={dayCols} /></Card>
      <Card title="By source" padded={false}>
        <DataTable caption="Storefront funnel by source" rows={f.bySource} rowKey={(r) => r.key} columns={sourceCols} />
      </Card>
      <Card title="By device">
        <p style={{ margin: 0 }} data-testid="device-not-captured"><Badge tone="neutral">Not captured</Badge> {f.byDevice.reason}</p>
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
      {error ? <EmptyState title="Could not load sessions" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <EmptyState title="Loading…" /> : data.items.length === 0 ? <EmptyState title="No sessions match" description="Try a wider date range or clear a filter." /> : (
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
  if (!d) return <EmptyState title="Loading…" />;
  const c = d.counts;
  return (
    <div className="mx-stack" data-testid="session-drawer">
      <section aria-label="Overview">
        <h3 className="mx-section-title">Overview</h3>
        <dl className="mx-finding-meta mx-meta-natural">
          <div><dt>Session</dt><dd style={{ overflowWrap: "anywhere" }}>{d.id}</dd></div>
          <div><dt>Started</dt><dd>{when(d.startedAt, timeZone)}</dd></div>
          <div><dt>Ended</dt><dd>{when(d.endedAt, timeZone)}</dd></div>
          <div><dt>Time on site</dt><dd>{duration(d.durationSeconds)}</dd></div>
          <div><dt>How far it got</dt><dd>{reached(d)}</dd></div>
          <div><dt>Visits that counted</dt><dd>{count(d.touchCount)}</dd></div>
          <div><dt>Device</dt><dd title={d.device.reason}>Not captured</dd></div>
        </dl>
        <p className="mx-note" style={{ margin: 0 }}>{d.device.reason}</p>
      </section>

      <section aria-label="Source">
        <h3 className="mx-section-title">Where it came from</h3>
        <dl className="mx-finding-meta mx-meta-natural">
          <div><dt>Source</dt><dd><Source s={d.source} /></dd></div>
          <div><dt>Channel</dt><dd>{dash(d.source.channel)}</dd></div>
          <div><dt>Provider</dt><dd>{dash(d.source.provider)}</dd></div>
          <div><dt>Paid</dt><dd>{d.source.paid === null ? "Unknown" : d.source.paid ? "Yes" : "No"}</dd></div>
          <div><dt>Landing page</dt><dd>{dash(d.landingPath)}</dd></div>
          <div><dt>Referrer</dt><dd>{dash(d.referrerHost)}</dd></div>
        </dl>
      </section>

      <section aria-label="Outcome">
        <h3 className="mx-section-title">Outcome</h3>
        <dl className="mx-finding-meta mx-meta-natural">
          <div><dt>Product viewed</dt><dd>{d.stages.productView ? "Yes" : "No"}</dd></div>
          <div><dt>Added to cart</dt><dd>{d.stages.addToCart ? "Yes" : "No"}</dd></div>
          <div><dt>Started checkout</dt><dd>{d.stages.checkoutStarted ? "Yes" : "No"}</dd></div>
          <div><dt>Completed checkout</dt><dd>{d.stages.checkoutCompleted ? "Yes" : "No"}</dd></div>
          <div><dt>Linked to a Shopify order</dt><dd>{d.purchase.linked ? "Yes" : "No"}</dd></div>
        </dl>
        {d.purchase.orderId ? <p style={{ margin: 0 }}><Link className="mx-card-link" href={`/app/orders?orderId=${encodeURIComponent(d.purchase.orderId)}`}>Open the order</Link></p> : <p className="mx-note" style={{ margin: 0 }}>{d.purchase.linked ? "The order is linked but its id is not available." : "No order is linked to this session."}</p>}
      </section>

      <section aria-label="Activity">
        <h3 className="mx-section-title">Activity</h3>
        <dl className="mx-finding-meta mx-meta-natural">
          <div><dt>Events</dt><dd>{count(c.events)}</dd></div>
          <div><dt>Page views</dt><dd>{count(c.pageViews)}</dd></div>
          <div><dt>Product views</dt><dd>{count(c.productViews)}</dd></div>
          <div><dt>Collection views</dt><dd>{count(c.collectionViews)}</dd></div>
          <div><dt>Searches</dt><dd>{count(c.searches)}</dd></div>
          <div><dt>Add to cart</dt><dd>{count(c.addToCart)}</dd></div>
          <div><dt>Cart views</dt><dd>{count(c.cartViews)}</dd></div>
          <div><dt>Checkout steps</dt><dd>{count(c.checkoutSteps)}</dd></div>
        </dl>
      </section>

      <section aria-label="Data quality">
        <h3 className="mx-section-title">Data quality</h3>
        {d.dataQualityFlags.length ? <ul className="mx-plain" data-testid="session-flags">{d.dataQualityFlags.map((f) => <li key={f}><Badge tone="warning">{flagText(f)}</Badge></li>)}</ul> : <p className="mx-note" style={{ margin: 0 }}>No data quality flags on this session.</p>}
      </section>

      <section aria-label="Visits">
        <h3 className="mx-section-title">Visits that can earn credit</h3>
        {d.touches.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No visits were recorded for this session.</p> : (
          <ol className="mx-evidence" data-testid="session-touches">
            {d.touches.map((t) => (
              <li key={t.ordinal}>
                <span className="mx-evidence-label">Visit {t.ordinal} · {when(t.at, timeZone)}</span>
                <span className="mx-evidence-value"><Source s={t.source} /></span>
                <span className="mx-note">Basis: {t.basis ? flagText(t.basis) : "Not recorded"}</span>
                <span className="mx-note">UTM: source {t.utm.source ?? "none"} · medium {t.utm.medium ?? "none"} · campaign {t.utm.campaign ?? "none"}</span>
                <span className="mx-note">Landing page: {t.landingPath ?? "Not recorded"} · Referrer: {t.referrerHost ?? "Not recorded"}</span>
                <span className="mx-note">Click ids seen: {t.clickIdKinds.length ? t.clickIdKinds.join(", ") : "none"} (kinds only, never the value)</span>
                <span className="mx-note">Campaign {t.campaignExternalId ?? "not matched"} · Ad group {t.adGroupExternalId ?? "not matched"} · Ad {t.adExternalId ?? "not matched"}</span>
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
