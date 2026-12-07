"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, BarList, Button, Card, ChannelChip, ChannelMark, DataTable, EmptyState, PerformanceChart, ScoreRing, StackedBar, type Column } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getDeliveryHealth, type DeliveryHealth, type ProviderFilter, type ProviderHealth } from "../delivery-health.api";
import { ALERT_TEXT, IDENTIFIER_LABEL, STATE_LABEL, acceptedChange, count, eventLabel, gapSegments, isLive, percent, rateText, reasonList, toInvestigate } from "../delivery-health.model";

const CHANNEL_KEY = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;
const CHANNEL_COLOR = { META: "var(--mx-chart-1)", TIKTOK: "var(--mx-chart-4)", GOOGLE_ADS: "var(--mx-chart-2)" } as const;

/* Did the purchase signal reach each ad platform? Counts of Metrico's delivery records. Delivery is not attribution. */
export function LiveEventDelivery({ storeId, timeZone }: { storeId: string; timeZone: string }) {
  const { filters } = useSharedFilters();
  const [provider, setProvider] = useState<ProviderFilter>("ALL");
  const [data, setData] = useState<DeliveryHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getDeliveryHealth(storeId, { from: filters.from, to: filters.to, provider, compare: true })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load event delivery."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, provider, attempt]);

  return (
    <div className="mx-stack" data-testid="event-delivery-live">
      <div className="mx-row">
        <label className="mx-filter-field"><span>Platform</span>
          <select aria-label="Delivery platform" value={provider} onChange={(e) => setProvider(e.target.value as ProviderFilter)}>
            <option value="ALL">All platforms</option><option value="META">Meta</option><option value="TIKTOK">TikTok</option><option value="GOOGLE_ADS">Google Ads (Beta)</option>
          </select>
        </label>
      </div>
      {error ? <EmptyState title="Could not load event delivery" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <EmptyState title="Loading…" /> : (
        <>
          <p className="mx-note" data-testid="delivery-not-attribution" style={{ margin: 0 }}>Real data: Metrico&apos;s own delivery records. <strong>Delivery is not attribution.</strong> A platform accepting a purchase is not proof it matched a person or credited an ad.</p>
          <div className="mx-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }} data-testid="delivery-summary">
            {data.providers.map((p) => <SummaryCard key={p.provider} p={p} />)}
          </div>
          <DailyPurchases d={data} timeZone={timeZone} />
          <h2 className="mx-section-title" style={{ margin: 0 }}>Details by platform</h2>
          {data.providers.map((p) => <ProviderCard key={p.provider} p={p} d={data} timeZone={timeZone} />)}
          <ul className="mx-plain" aria-label="About these numbers">{data.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
        </>
      )}
    </div>
  );
}

/** The same at-a-glance card the demo shows: platform, state, how much was accepted, and how many orders have no event. */
function SummaryCard({ p }: { p: ProviderHealth }) {
  const state = STATE_LABEL[p.state];
  const c = p.purchases, g = p.purchaseGap;
  const sent = c.accepted + c.failed;
  const live = isLive(p.state);
  return (
    <section className="mx-ai-card" aria-label={`${p.displayLabel} summary`} data-platform={p.provider} data-state={p.state}>
      <div className="mx-platform-head">
        <ChannelMark channel={CHANNEL_KEY[p.provider]} size={30} />
        <div className="mx-finding-head"><h3>{p.displayLabel}</h3><Badge tone={state.tone}>{state.text}</Badge></div>
        {live && sent > 0 ? <ScoreRing value={Math.round((c.accepted / sent) * 100)} label="accepted" tone={c.accepted / sent >= 0.97 ? "success" : "warning"} size={76} /> : null}
      </div>
      <p className="mx-note">{state.explain}</p>
      {live ? (
        <>
          <dl className="mx-finding-meta">
            <div><dt>Sent</dt><dd>{count(sent)}</dd></div>
            <div><dt>Accepted</dt><dd>{count(c.accepted)}</dd></div>
            <div><dt>Failed</dt><dd>{count(c.failed)}</dd></div>
          </dl>
          <dl className="mx-finding-meta">
            <div><dt>Shopify orders</dt><dd>{g.state === "UNKNOWN" ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : count(g.shopifyOrders)}</dd></div>
            <div><dt>Orders without an event</dt><dd>{g.state === "UNKNOWN" ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : rateText(g.unexplainedGapRate)}</dd></div>
            <div><dt>{p.match.label}</dt><dd>{p.match.state === "KNOWN" ? "See details" : <span className="mx-unknown" data-value-state="unknown">Unknown</span>}</dd></div>
          </dl>
        </>
      ) : null}
    </section>
  );
}

/** Purchase events per day for every platform that has a daily series, with the same platform tabs as the demo. */
function DailyPurchases({ d, timeZone }: { d: DeliveryHealth; timeZone: string }) {
  const series = d.providers.map((p) => ({ p, days: p.series.filter((s) => s.eventName === "PURCHASE") })).filter((x) => x.days.length >= 2);
  if (series.length === 0) return null;
  const dates = [...new Set(series.flatMap((x) => x.days.map((s) => s.date)))].sort();
  const at = (days: ProviderHealth["series"], date: string) => days.find((s) => s.date === date);
  return (
    <Card title="Purchase events sent per day">
      <PerformanceChart
        title="Daily"
        dates={dates}
        labels={dates.map((x) => formatStoreDate(x, timeZone, { month: "short", day: "numeric" }))}
        longLabels={dates.map((x) => formatStoreDate(x, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
        metrics={series.map(({ p, days }) => {
          const sent = days.reduce((n, s) => n + s.accepted + s.failed, 0);
          const failed = days.reduce((n, s) => n + s.failed, 0);
          return { key: p.provider, label: p.displayLabel, color: CHANNEL_COLOR[p.provider], values: dates.map((x) => { const s = at(days, x); return s ? s.accepted + s.failed : 0; }), format: (n: number) => `${Math.round(n)} events`, headline: `${count(sent)} events`, note: `${count(sent - failed)} accepted · ${count(failed)} failed in this period` };
        })}
      />
    </Card>
  );
}

function ProviderCard({ p, d, timeZone }: { p: ProviderHealth; d: DeliveryHealth; timeZone: string }) {
  const state = STATE_LABEL[p.state];
  const prev = d.previous?.providers.find((x) => x.provider === p.provider);
  const change = acceptedChange(p.purchases, prev?.purchases);
  const c = p.purchases, g = p.purchaseGap;
  const days = p.series.filter((s) => s.eventName === "PURCHASE");
  const unexplained = toInvestigate(g);
  const events: Column<ProviderHealth["events"][number]>[] = [
    { key: "e", header: "Event", render: (e) => eventLabel(e.eventName) },
    { key: "a", header: "Accepted", align: "end", render: (e) => (e.supported ? count(e.accepted) : <span className="mx-note">Not supported by this platform</span>) },
    { key: "f", header: "Failed", align: "end", render: (e) => (e.supported ? count(e.failed) : "") },
    { key: "i", header: "In flight", align: "end", render: (e) => (e.supported ? count(e.inFlight) : "") },
    { key: "r", header: "Acceptance rate", align: "end", render: (e) => (e.supported ? rateText(e.acceptanceRate) : "") },
  ];
  return (
    <Card title={<span className="mx-row"><ChannelChip channel={CHANNEL_KEY[p.provider]}>{p.displayLabel}</ChannelChip> <span data-testid={`state-${p.provider}`}><Badge tone={state.tone}>{state.text}</Badge></span></span>}>
      <div className="mx-stack" data-testid={`delivery-${p.provider}`} data-state={p.state}>
        <p className="mx-note" style={{ margin: 0 }}>{state.explain}</p>
        {isLive(p.state) && p.alerts.length ? (
          <ul className="mx-plain" role="alert" data-testid={`alerts-${p.provider}`}>
            {p.alerts.map((a) => <li key={a}><strong>{ALERT_TEXT[a].title}.</strong> {ALERT_TEXT[a].detail}{a === "CREDENTIAL_RECONNECT_REQUIRED" ? <> <Link className="mx-card-link" href="/app/integrations">Open Connections</Link></> : null}</li>)}
          </ul>
        ) : null}

        <section aria-label="Purchase events">
          <dl className="mx-finding-meta" data-testid={`purchases-${p.provider}`}>
            <div><dt>Accepted</dt><dd>{count(c.accepted)}</dd></div>
            <div><dt>Failed</dt><dd>{count(c.failed)}</dd></div>
            <div><dt>Waiting or retrying</dt><dd>{count(c.inFlight)}</dd></div>
            <div><dt>Not sent on purpose</dt><dd>{count(c.skipped)}</dd></div>
            <div><dt>Acceptance rate</dt><dd data-testid={`acceptance-${p.provider}`}>{rateText(c.acceptanceRate)}</dd></div>
            <div><dt>Failure rate</dt><dd data-testid={`failure-${p.provider}`}>{rateText(c.failureRate)}</dd></div>
            <div><dt>Delivered late (over {d.lateAfterHours} hours)</dt><dd>{count(c.late)}</dd></div>
            <div><dt>Overdue</dt><dd>{count(c.overdue)}</dd></div>
            <div><dt>Duplicates removed</dt><dd><span className="mx-unknown" data-value-state="unknown" title={c.deduplicated.reason}>Unknown</span></dd></div>
          </dl>
          {change ? <p className="mx-kpi-delta" data-direction={change.direction} style={{ margin: 0 }}>{change.direction === "up" ? "▲ " : change.direction === "down" ? "▼ " : "– "}Accepted purchases {change.text}</p> : null}
          {c.failed ? <p className="mx-note" style={{ margin: 0 }} data-testid={`failed-reasons-${p.provider}`}>Why they failed: {reasonList(c.failedByReason)}</p> : null}
          {c.skipped ? <p className="mx-note" style={{ margin: 0 }} data-testid={`skipped-reasons-${p.provider}`}>Why some were not sent: {reasonList(c.skippedByReason)}</p> : null}
          <p className="mx-note" style={{ margin: 0 }}>{c.deduplicated.reason}</p>
        </section>

        <section aria-label="Shopify orders against accepted purchases" data-testid={`gap-${p.provider}`}>
          <h3 className="mx-section-title" style={{ margin: 0 }}>Shopify orders and accepted purchases</h3>
          {g.state === "UNKNOWN" ? <p className="mx-note" style={{ margin: 0 }}>No Shopify orders in this period, so there is nothing to compare.</p> : (
            <>
              <StackedBar ariaLabel={`${g.shopifyOrders} Shopify orders: ${gapSegments(g).map((s) => `${s.value} ${s.label.toLowerCase()}`).join(", ")}`} segments={gapSegments(g).map((s) => ({ label: s.label, value: s.value, color: s.color, display: count(s.value) }))} />
              <p style={{ margin: 0 }} data-testid={`gap-text-${p.provider}`}>{count(g.accepted)} of {count(g.shopifyOrders)} Shopify orders were accepted ({rateText(g.gapRate === null ? null : 1 - g.gapRate)}). <strong>{count(unexplained)} to investigate</strong> ({rateText(g.unexplainedGapRate)}): failed or never queued. Orders not sent on purpose are not a problem.</p>
              <p className="mx-note" style={{ margin: 0 }}>{g.basis}</p>
            </>
          )}
        </section>

        <section aria-label="Identifiers sent" data-testid={`match-${p.provider}`}>
          <h3 className="mx-section-title" style={{ margin: 0 }}>{p.match.label}</h3>
          <p className="mx-note" style={{ margin: 0 }}>{p.match.note}</p>
          {p.match.state === "KNOWN" ? (
            <BarList ariaLabel="Share of delivered purchase events that carried each identifier" max={1} items={(Object.keys(IDENTIFIER_LABEL) as (keyof typeof IDENTIFIER_LABEL)[]).map((k) => ({ key: k, label: IDENTIFIER_LABEL[k], value: p.match.coverage[k] ?? 0, display: p.match.coverage[k] === null ? "Unknown" : percent(p.match.coverage[k]!), color: CHANNEL_COLOR[p.provider] }))} />
          ) : <p className="mx-note" style={{ margin: 0 }}>Unknown: no delivered purchase has been measured yet.</p>}
        </section>

        {days.length >= 2 ? (
          <PerformanceChart
            title="Purchases per day"
            dates={days.map((s) => s.date)}
            labels={days.map((s) => formatStoreDate(s.date, timeZone, { month: "short", day: "numeric" }))}
            longLabels={days.map((s) => formatStoreDate(s.date, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
            height={220}
            metrics={[
              { key: "accepted", label: "Accepted", color: CHANNEL_COLOR[p.provider], values: days.map((s) => s.accepted), format: (n) => `${Math.round(n)} purchases`, headline: `${count(c.accepted)} accepted` },
              { key: "failed", label: "Failed", color: "var(--mx-danger)", values: days.map((s) => s.failed), format: (n) => `${Math.round(n)} purchases`, headline: `${count(c.failed)} failed` },
            ]}
          />
        ) : null}

        <DataTable caption={`${p.displayLabel} events`} rows={p.events} rowKey={(e) => e.eventName} columns={events} />
      </div>
    </Card>
  );
}
