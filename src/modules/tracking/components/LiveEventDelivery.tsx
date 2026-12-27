"use client";

import { useDemoShown } from "@/shared/design-system/demo-shown";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, BarList, Button, Card, ChannelChip, DataTable, EmptyState, StackedBar, type Column, LoadingState } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { LiveEventSharing } from "./EventSharingCard";
import { useSession } from "@/modules/session/SessionProvider";
import { getDeliveryHealth, type DeliveryHealth, type ProviderHealth } from "../delivery-health.api";
import { DeliveryChartCard, PlatformGrid } from "./TrackingViews";
import { Chips, StatGrid } from "./TrackingBits";
import { liveChart, livePlatformCard } from "../tracking-views.model";
import { ALERT_TEXT, IDENTIFIER_LABEL, STATE_LABEL, acceptedChange, count, eventLabel, gapSegments, isLive, percent, rateText, reasonChips, toInvestigate } from "../delivery-health.model";

const CHANNEL_KEY = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;
const CHANNEL_COLOR = { META: "var(--mx-chart-1)", TIKTOK: "var(--mx-chart-4)", GOOGLE_ADS: "var(--mx-chart-2)" } as const;

/* Did the purchase signal reach each ad platform? Counts of Metrico's delivery records. Delivery is not attribution. */
export function LiveEventDelivery({ storeId, timeZone }: { storeId: string; timeZone: string }) {
  const { store } = useSession();
  const demo = useDemoShown();
  const canEdit = store?.role === "OWNER" || store?.role === "ADMIN";
  const { filters } = useSharedFilters();
  const [data, setData] = useState<DeliveryHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getDeliveryHealth(storeId, { from: filters.from, to: filters.to, compare: true })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load event delivery."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);

  return (
    <div className="mx-stack" data-testid="event-delivery-live">
      {error ? <EmptyState title="Could not load event delivery" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <LoadingState /> : (
        <>
          <p className="mx-note" data-testid="delivery-not-attribution" style={{ margin: 0 }}>Real data: Metrico&apos;s own delivery records. <strong>Delivery is not attribution.</strong> A platform accepting a purchase is not proof it matched a person or credited an ad.</p>
          <PlatformGrid cards={data.providers.map(livePlatformCard)} />
          <DeliveryChartCard chart={liveChart(data)} timeZone={timeZone} />
          {data.providers.filter((p) => p.state !== "NO_DESTINATION").map((p) => <ProviderCard key={p.provider} p={p} d={data} />)}
          <ul className="mx-plain" aria-label="About these numbers">{data.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
        </>
      )}
      {/* Who sends the events is a setting of the real store, so the demo has none. */}
      {demo ? null : <LiveEventSharing storeId={storeId} canEdit={canEdit} />}
    </div>
  );
}

function ProviderCard({ p, d }: { p: ProviderHealth; d: DeliveryHealth }) {
  const state = STATE_LABEL[p.state];
  const prev = d.previous?.providers.find((x) => x.provider === p.provider);
  const change = acceptedChange(p.purchases, prev?.purchases);
  const c = p.purchases, g = p.purchaseGap;
  const unexplained = toInvestigate(g);
  const events: Column<ProviderHealth["events"][number]>[] = [
    { key: "e", header: "Event", render: (e) => eventLabel(e.eventName) },
    { key: "a", header: "Accepted", align: "end", render: (e) => (e.supported ? count(e.accepted) : <span className="mx-note">Not supported by this platform</span>) },
    { key: "f", header: "Failed", align: "end", render: (e) => (e.supported ? count(e.failed) : "") },
    { key: "i", header: "In flight", align: "end", render: (e) => (e.supported ? count(e.inFlight) : "") },
    { key: "r", header: "Acceptance rate", align: "end", render: (e) => (e.supported ? rateText(e.acceptanceRate) : "") },
  ];
  return (
    <Card title={<span className="mx-row">Details: <ChannelChip channel={CHANNEL_KEY[p.provider]}>{p.displayLabel}</ChannelChip> <span data-testid={`state-${p.provider}`}><Badge tone={state.tone}>{state.text}</Badge></span></span>}>
      <div className="mx-stack" data-testid={`delivery-${p.provider}`} data-state={p.state}>
        <p className="mx-note" style={{ margin: 0 }}>{state.explain}</p>
        {isLive(p.state) && p.alerts.length ? (
          <ul className="mx-plain" role="alert" data-testid={`alerts-${p.provider}`}>
            {p.alerts.map((a) => <li key={a}><strong>{ALERT_TEXT[a].title}.</strong> {ALERT_TEXT[a].detail}{a === "CREDENTIAL_RECONNECT_REQUIRED" ? <> <Link className="mx-card-link" href="/app/integrations">Open Connections</Link></> : null}</li>)}
          </ul>
        ) : null}

        <section aria-label="Purchase events">
          <div data-testid={`purchases-${p.provider}`} className="mx-stack">
            <StatGrid label="Purchase events" items={[
              { label: "Accepted", value: count(c.accepted), tone: "good" },
              { label: "Failed", value: count(c.failed), tone: c.failed ? "bad" : undefined },
              { label: "Waiting or retrying", value: count(c.inFlight), tone: c.inFlight ? "warn" : undefined },
              { label: "Not sent on purpose", value: count(c.skipped), tone: "muted" },
              { label: "Acceptance rate", value: rateText(c.acceptanceRate), testid: `acceptance-${p.provider}` },
              { label: "Failure rate", value: rateText(c.failureRate), testid: `failure-${p.provider}` },
            ]} />
            <Chips label="Timing and duplicates" items={[
              { label: `Delivered late (over ${d.lateAfterHours} hours)`, value: count(c.late), muted: c.late === 0 },
              { label: "Overdue", value: count(c.overdue), muted: c.overdue === 0 },
              { label: "Duplicates removed", value: <span className="mx-unknown" data-value-state="unknown" title={c.deduplicated.reason}>Unknown</span> },
            ]} />
          </div>
          {change ? <p className="mx-kpi-delta" data-direction={change.direction} style={{ margin: 0 }}>{change.direction === "up" ? "▲ " : change.direction === "down" ? "▼ " : "– "}Accepted purchases {change.text}</p> : null}
          {c.failed ? <div data-testid={`failed-reasons-${p.provider}`} className="mx-stack" style={{ gap: "var(--mx-space-1)" }}><span className="mx-note">Why they failed</span><Chips label="Why they failed" items={reasonChips(c.failedByReason)} /></div> : null}
          {c.skipped ? <div data-testid={`skipped-reasons-${p.provider}`} className="mx-stack" style={{ gap: "var(--mx-space-1)" }}><span className="mx-note">Why some were not sent</span><Chips label="Why some were not sent" items={reasonChips(c.skippedByReason)} /></div> : null}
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

        <DataTable caption={`${p.displayLabel} events`} rows={p.events} rowKey={(e) => e.eventName} columns={events} />
      </div>
    </Card>
  );
}
