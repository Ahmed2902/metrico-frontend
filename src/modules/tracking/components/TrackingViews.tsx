"use client";

import Link from "next/link";
import { Badge, BarList, Card, ChannelMark, DataTable, Donut, PerformanceChart, ScoreRing, Value } from "@/shared/design-system";
import { GaugeCard } from "@/shared/design-system/kit";
import "./funnel-board.css";
import { formatStoreDate } from "@/shared/lib/store-time";
import { CH_COLOR, isDevicesModel, sourceChannel, type AttributionModel, type DeliveryChartModel, type DevicesModel, type FunnelVisualModel, type PlatformCardModel } from "../tracking-views.model";

/* The Tracking cards and charts. The demo store and the real store both render through these, so they look the same. Unknown and Not set up are states of
   the same card, not a different page. */

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const orUnknown = (n: number | null) => (n === null ? <Value state={{ kind: "unknown" }} /> : n0(n));

export function PlatformCard({ p }: { p: PlatformCardModel }) {
  const ring = p.setUp && p.sent !== null && p.sent > 0 && p.accepted !== null ? p.accepted / p.sent : null;
  return (
    <section className="mx-ai-card" aria-label={p.label} data-platform={p.platform} data-set-up={p.setUp} data-health={p.health}>
      <div className="mx-platform-head">
        <ChannelMark channel={p.platform} size={30} />
        <div className="mx-finding-head"><h3>{p.label}</h3><Badge tone={p.badge.tone}>{p.badge.text}</Badge></div>
        {ring !== null ? <ScoreRing value={Math.round(ring * 100)} label="accepted" tone={ring >= 0.97 ? "success" : "warning"} size={76} /> : null}
      </div>
      {p.note && p.setUp ? <p className="mx-note">{p.note}</p> : null}
      {/* Nothing is sent, so there is nothing to count: the badge and the link say it all. */}
      {!p.setUp ? null : <><dl className="mx-finding-meta">
        <div><dt>Sent</dt><dd>{orUnknown(p.sent)}</dd></div>
        <div><dt>Accepted</dt><dd>{orUnknown(p.accepted)}</dd></div>
        <div><dt>Failed</dt><dd>{orUnknown(p.failed)}</dd></div>
      </dl>
      <dl className="mx-finding-meta">
        <div><dt>Shopify orders</dt><dd>{orUnknown(p.shopifyOrders)}</dd></div>
        <div><dt>Orders without an event</dt><dd>{p.gapRate === null ? <Value state={{ kind: "unknown" }} /> : pct(p.gapRate)}</dd></div>
        <div><dt>{p.matchLabel}</dt><dd>{p.match.kind === "number" ? p.match.text : <Value state={{ kind: "unknown" }} />}</dd></div>
      </dl></>}
      <p className="mx-note" data-testid={`failure-${p.platform}`}>{!p.setUp ? "Nothing is sent to this platform yet." : p.lastFailure ? `${p.failureLabel}: ${p.lastFailure}` : "No failures in this period"}</p>
      {p.action ? <Link className="mx-card-link" href={p.action.href}>{p.action.label}</Link> : null}
    </section>
  );
}

export function PlatformGrid({ cards }: { cards: PlatformCardModel[] }) {
  return (
    <div className="mx-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))" }}>
      {cards.map((p) => <PlatformCard key={p.platform} p={p} />)}
    </div>
  );
}

export function DeliveryChartCard({ chart, timeZone }: { chart: DeliveryChartModel; timeZone: string }) {
  return (
    <Card title="Purchase events sent per day">
      {chart.metrics.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>Nothing is being sent to an ad platform yet, so there is nothing to chart.</p>
        : chart.dates.length < 2 ? <p className="mx-note" style={{ margin: 0 }}>Not enough days in this period to draw a chart.</p> : (
          <>
            <PerformanceChart
              title="Daily"
              dates={chart.dates}
              labels={chart.dates.map((d) => formatStoreDate(d, timeZone, { month: "short", day: "numeric" }))}
              longLabels={chart.dates.map((d) => formatStoreDate(d, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
              metrics={chart.metrics.map((m) => ({ key: m.key, label: m.label, color: m.color, values: m.values, format: (n) => `${Math.round(n)} events`, headline: `${n0(m.sent)} events`, note: `${n0(m.accepted)} accepted · ${n0(m.failed)} failed in this period` }))}
            />
            <p className="mx-visually-hidden">Purchase events sent to each platform on each day of the period.</p>
          </>
        )}
    </Card>
  );
}

export function FunnelVisual({ m }: { m: FunnelVisualModel }) {
  const top = Math.max(1, m.totalSessions);
  return (
    <div className="mx-visitviews">
      <Card title="Where shoppers drop off">
        <BarList
          ariaLabel="Storefront funnel from sessions to purchases"
          items={m.steps.map((s, i) => ({ key: s.label, label: s.label, value: s.value, display: n0(s.value), sub: i === 0 || m.totalSessions === 0 ? undefined : `${pct(s.value / top)} of sessions`, color: i === m.steps.length - 1 ? "var(--mx-chart-3)" : "var(--mx-chart-1)" }))}
        />
      </Card>
      <Card title="Sessions by device">
        {isDevicesModel(m.devices) ? <DeviceBreakdownView d={m.devices} /> : Array.isArray(m.devices) ? (
          <Donut
            ariaLabel={`Sessions by device: ${m.devices.map((r) => `${r.label} ${r.sessions}`).join(", ")}`}
            centerValue={n0(m.totalSessions)}
            centerLabel="sessions"
            size={140}
            thickness={18}
            segments={m.devices.map((r, i) => ({ label: r.label, value: r.sessions, color: ["var(--mx-chart-1)", "var(--mx-chart-4)", "var(--mx-chart-2)"][i % 3]!, display: n0(r.sessions) }))}
          />
        ) : (
          <p style={{ margin: 0 }} data-testid="device-not-captured"><Badge tone="neutral">Not captured</Badge> Device: <Value state={{ kind: "unknown" }} /> <span className="mx-note">{m.devices.reason}</span></p>
        )}
      </Card>
      <Card title="Sessions by source">
          {m.sources.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No sessions in this period.</p> : (
            <BarList ariaLabel="Sessions by source" items={m.sources.map((r) => { const ch = sourceChannel(r.label); return { key: r.label, label: r.label, value: r.sessions, display: n0(r.sessions), color: ch ? CH_COLOR[ch] : "#98a2b3", leading: ch ? <ChannelMark channel={ch} size={20} /> : undefined }; })} />
          )}
      </Card>
    </div>
  );
}

/** Sources that are not an ad platform have their own colours, so none repeats a platform's. */
const OTHER_SOURCE: Record<string, string> = { organic: "var(--mx-chart-3)", direct: "var(--mx-text-muted)", email: "var(--mx-chart-6)" };

export function AttributionView({ m }: { m: AttributionModel }) {
  const total = m.sources.reduce((x, r) => x + r.orders, 0);
  const known = m.compare.filter((r) => r.firstParty !== null && r.platform !== null);
  return (
    <div className="mx-stack">
      <div className="mx-grid mx-grid-2">
        <Card title="Where orders come from">
          {m.sources.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No attributed orders in this period yet. Orders appear once the pixel has seen the visit that led to them.</p> : (
            <GaugeCard
              ariaLabel={`Orders by first-party source: ${m.sources.map((r) => `${r.label} ${r.orders}`).join(", ")}`}
              centerValue={n0(total)} centerLabel="orders" formatValue={n0}
              items={m.sources.map((r) => ({ key: r.key, label: r.label, value: r.orders, share: total > 0 ? (r.orders / total) * 100 : null, display: n0(r.orders), color: CH_COLOR[sourceChannel(r.label) ?? ""] ?? OTHER_SOURCE[r.label.toLowerCase()] ?? "var(--mx-chart-5)" }))}
            />
          )}
        </Card>
        <Card title="Your orders vs the platforms">
          {known.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No platform has reported purchases for this period, so there is nothing to compare yet.</p> : (
            <BarList
              ariaLabel="First-party orders compared with platform-reported conversions"
              items={known.flatMap((r) => [
                { key: `${r.key}-fp`, label: `${r.label}: your orders`, value: r.firstParty as number, display: n0(r.firstParty as number), color: "var(--mx-chart-3)", leading: <ChannelMark channel={r.channel ?? "shopify"} size={22} /> },
                { key: `${r.key}-pl`, label: `${r.label}: platform-reported`, value: r.platform as number, display: n0(r.platform as number), color: (r.channel && CH_COLOR[r.channel]) || "var(--mx-chart-1)" },
              ])}
            />
          )}
        </Card>
      </div>
      <Card title="Orders by first-party source" padded={false}>
        <DataTable caption="Orders by source" rows={m.sources} rowKey={(r) => r.key} columns={[
          { key: "s", header: "Source", render: (r) => r.label },
          { key: "o", header: "Orders", align: "end", render: (r) => n0(r.orders) },
          { key: "r", header: "Revenue", align: "end", render: (r) => (r.revenue === null ? <Value state={{ kind: "unknown" }} /> : <Value state={{ kind: "number", value: r.revenue, source: "shopify" }} format={m.money} />) },
          { key: "a", header: "Tied to an ad", render: (r) => (r.tiedToAd === null ? <Value state={{ kind: "unknown" }} /> : r.tiedToAd ? "Yes" : "No: not attributed to an ad") },
        ]} />
      </Card>
      <Card title="Paths to purchase" padded={m.paths.state === "plan"}>
        {m.paths.state === "plan" ? (
          <div className="mx-stack" data-testid="paths-plan-required">
            <p style={{ margin: 0 }}><Badge tone="info">{m.paths.plan} plan</Badge> Paths to purchase need the {m.paths.plan} plan.</p>
            <p className="mx-note" style={{ margin: 0 }}>Your orders and sources above are not affected.</p>
            <Link className="mx-card-link" href="/app/settings">See plans</Link>
          </div>
        ) : m.paths.rows.length === 0 ? <p className="mx-note" style={{ margin: 0, padding: "var(--mx-space-4)" }}>No paths yet. Paths appear once orders have more than one recorded visit.</p> : (
          <DataTable caption="Paths to purchase" rows={m.paths.rows} rowKey={(r) => r.path} columns={[
            { key: "p", header: "First touch → purchase", render: (r) => r.path },
            { key: "o", header: "Orders", align: "end", render: (r) => n0(r.orders) },
            { key: "m", header: "Type", render: (r) => (r.multiTouch ? "Multi-touch" : "Single touch") },
          ]} />
        )}
      </Card>
      <Card title="Your orders vs what the platforms report" padded={false}>
        <DataTable caption="First-party orders compared with platform-reported conversions" rows={m.compare} rowKey={(r) => r.key} columns={[
          { key: "c", header: "Platform", render: (r) => <>{r.label}{!r.connected ? <> <Badge tone="neutral">Not connected</Badge></> : null}</> },
          { key: "f", header: "First-party orders", align: "end", render: (r) => orUnknown(r.firstParty) },
          { key: "p", header: "Platform-reported", align: "end", render: (r) => orUnknown(r.platform) },
          { key: "d", header: "Difference", align: "end", render: (r) => (r.difference === null ? <Value state={{ kind: "unknown" }} /> : `${r.difference > 0 ? "+" : ""}${(r.difference * 100).toFixed(0)}%`) },
        ]} />
        <p className="mx-note mx-cohort-note">Platforms count on their own rules (windows, views, modelled conversions), so their numbers rarely match your orders. Platform-reported numbers are never mixed into your revenue.</p>
      </Card>
    </div>
  );
}

const DEVICE_COLORS = ["var(--mx-chart-1)", "var(--mx-chart-4)", "var(--mx-chart-2)", "var(--mx-chart-3)"];

/* Sessions by device from the server's breakdown. Sessions from before capture began are their own "Not captured" row and are never in the chart, never an
   Unknown device and never 0. No conversion rate is worked out here. */
function DeviceBreakdownView({ d }: { d: DevicesModel }) {
  if (d.empty) return <p className="mx-note" style={{ margin: 0 }} data-testid="device-breakdown">No sessions in this period.</p>;
  if (d.onlyNotCaptured) {
    return (
      <p style={{ margin: 0 }} data-testid="device-breakdown" data-state="not-captured-yet"><Badge tone="neutral">Not captured</Badge> <span className="mx-note">Not captured yet. Device data starts with new visits. {d.notCaptured ? `${n0(d.notCaptured.sessions)} ${d.notCaptured.sessions === 1 ? "session in this period is" : "sessions in this period are"} from before it began.` : ""}</span></p>
    );
  }
  const shown = d.rows.filter((r) => r.sessions > 0);
  const withDevice = d.rows.reduce((s, r) => s + r.sessions, 0);
  type Row = { key: string; label: string; sessions: number; linked: number; muted?: boolean };
  const rows: Row[] = [...d.rows, ...(d.notCaptured ? [{ key: "not-captured", label: "Not captured", sessions: d.notCaptured.sessions, linked: d.notCaptured.linked, muted: true }] : [])];
  return (
    <div className="mx-stack mx-devices" data-testid="device-breakdown" data-state="captured">
      <Donut
        ariaLabel={`Sessions by device: ${shown.map((r) => `${r.label} ${r.sessions}`).join(", ")}`}
        centerValue={n0(withDevice)}
        centerLabel="sessions"
        size={140}
        thickness={18}
        segments={shown.map((r, i) => ({ label: r.label, value: r.sessions, color: DEVICE_COLORS[i % DEVICE_COLORS.length]!, display: n0(r.sessions) }))}
      />
      <DataTable
        caption="Sessions by device"
        rows={rows}
        rowKey={(r) => r.key}
        columns={[
          { key: "d", header: "Device", render: (r: Row) => (r.muted ? <span className="mx-note">{r.label}</span> : r.label) },
          { key: "s", header: "Sessions", align: "end", render: (r: Row) => n0(r.sessions) },
          { key: "l", header: "Linked to an order", align: "end", render: (r: Row) => n0(r.linked) },
        ]}
      />
      {d.notCaptured ? <p className="mx-note" style={{ margin: 0 }} data-testid="device-not-captured-note">Not captured: sessions from before device capture began. They are not counted in the chart and are not an Unknown device.</p> : null}
    </div>
  );
}
