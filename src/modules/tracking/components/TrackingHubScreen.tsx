"use client";

import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Badge, BarList, Card, ChannelMark, DataTable, Donut, DsPageHeader, Drawer, EmptyState, PerformanceChart, ScoreRing, Tabs, Value, type Column } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useSession } from "@/modules/session/SessionProvider";
import { LiveEventDelivery } from "./LiveEventDelivery";
import type { FunnelRow, PlatformDelivery, SessionDetail, SessionRow, TrackingDetail } from "@/modules/demo-data/types";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const egp = (n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`;
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const TABS = ["delivery", "funnel", "attribution"] as const;
const HEALTH = { healthy: ["success", "Healthy"], attention: ["warning", "Needs attention"], delayed: ["warning", "Delayed"] } as const;
const COLORS = ["var(--mx-chart-1)", "var(--mx-chart-2)", "var(--mx-chart-3)"];
const CH_COLOR = { meta: "var(--mx-chart-1)", tiktok: "var(--mx-chart-4)", google: "var(--mx-chart-2)" } as Record<string, string>;
const sourceChannel = (src: string) => (/meta|facebook|instagram/i.test(src) ? "meta" : /tiktok/i.test(src) ? "tiktok" : /google/i.test(src) ? "google" : null);

export function TrackingHubScreen() {
  const { store } = useSession();
  const [dataSource] = useDataSource(store?.id);
  return dataSource === "live" && store?.id ? <LiveTrackingScreen key={store.id} storeId={store.id} /> : <DemoTrackingHubScreen />;
}

/** Tracking on the store's real data. Event delivery is live; the storefront funnel and attribution views have no real-data source yet. */
function LiveTrackingScreen({ storeId }: { storeId: string }) {
  const { timeZone } = useSharedFilters();
  return (
    <div className="mx-page" data-testid="tracking-screen">
      <DsPageHeader title="Tracking" description="Do your purchase signals reach the ad platforms?" actions={<ScenarioSwitch live />} />
      <LiveEventDelivery storeId={storeId} timeZone={timeZone} />
      <p className="mx-note" data-testid="tracking-live-note">The storefront funnel and attribution views are not available on real data yet. Switch the Data selector back to a demo store to see them as a preview.</p>
    </div>
  );
}

function DemoTrackingHubScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { timeZone } = useSharedFilters();
  const tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as (typeof TABS)[number]) : "delivery";
  const sessionId = params.get("sessionId");
  const tracking = useAreaData<TrackingDetail>("tracking", (c, r) => c.trackingDetail(r));
  const sessions = useAreaData<SessionRow[]>("tracking", (c, r) => c.sessions(r));
  const link = (href: string) => carryFilters(href, params);
  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) { if (v === null) next.delete(k); else next.set(k, v); }
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  const t = tracking.data;

  const funnelCols = (title: string): Column<FunnelRow>[] => [
    { key: "l", header: title, render: (r) => r.label },
    { key: "s", header: "Sessions", align: "end", render: (r) => n0(r.sessions) },
    { key: "v", header: "Product views", align: "end", render: (r) => n0(r.productViews) },
    { key: "a", header: "Added to cart", align: "end", render: (r) => n0(r.addToCart) },
    { key: "c", header: "Checkout", align: "end", render: (r) => n0(r.checkout) },
    { key: "p", header: "Purchases", align: "end", render: (r) => n0(r.purchases) },
    { key: "r", header: "Conversion", align: "end", render: (r) => (r.sessions ? pct(r.purchases / r.sessions) : <Value state={{ kind: "unknown" }} />) },
  ];
  const sessionCols: Column<SessionRow>[] = [
    { key: "id", header: "Session", render: (s) => <button type="button" className="mx-link-button" onClick={() => update({ sessionId: s.id })}>{s.id}</button> },
    { key: "d", header: "Date", render: (s) => formatStoreDate(s.date, timeZone) },
    { key: "dev", header: "Device", render: (s) => s.device },
    { key: "src", header: "Source", render: (s) => s.source },
    { key: "land", header: "Landing page", render: (s) => s.landing },
    { key: "st", header: "Reached", render: (s) => ["Landed", "Product", "Cart", "Checkout", "Purchase"][s.steps - 1] },
    { key: "min", header: "Minutes", align: "end", render: (s) => s.durationMinutes },
  ];

  return (
    <div className="mx-page" data-testid="tracking-screen">
      <DsPageHeader title="Tracking" description="Do your purchase signals reach the ad platforms, and where do shoppers drop off?" preview actions={<ScenarioSwitch live />} />
      {tracking.error ? <EmptyState title="Could not load Tracking" description={tracking.error} /> : !t ? <EmptyState title="Loading…" /> : (
        <Tabs
          active={tab}
          onChange={(id) => update({ tab: id === "delivery" ? null : id, sessionId: null })}
          tabs={[
            {
              id: "delivery", label: "Event delivery",
              content: (
                <div className="mx-stack">
                  <div className="mx-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
                    {t.delivery.map((p) => <PlatformCard key={p.platform} p={p} />)}
                  </div>
                  <Card title="Purchase events sent per day">
                    <PerformanceChart
                      title="Daily"
                      dates={t.delivery[0]!.daily.map((d) => d.date)}
                      labels={t.delivery[0]!.daily.map((d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }))}
                      longLabels={t.delivery[0]!.daily.map((d) => formatStoreDate(d.date, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
                      metrics={t.delivery.map((p) => ({ key: p.platform, label: p.label, color: CH_COLOR[p.platform] ?? "var(--mx-chart-1)", values: p.daily.map((d) => d.sent), format: (n) => `${Math.round(n)} events`, headline: `${n0(p.sent)} events`, note: `${n0(p.accepted)} accepted · ${n0(p.failed)} failed in this period` }))}
                    />
                    <p className="mx-visually-hidden">Purchase events sent to each platform on each day of the period.</p>
                  </Card>
                  <p className="mx-note">Events are sent by your storefront and server for each Shopify purchase. The gap is orders that never became an event.</p>
                </div>
              ),
            },
            {
              id: "funnel", label: "Storefront funnel",
              content: (
                <div className="mx-stack">
                  <FunnelVisual t={t} />
                  <Card title="Sessions to purchase" padded={false}>
                    <DataTable caption="Storefront funnel" rows={[{ label: "All sessions", ...t.funnel.total }]} rowKey={(r) => r.label} columns={funnelCols("Segment")} />
                  </Card>
                  <Card title="By device" padded={false}><DataTable caption="Funnel by device" rows={t.funnel.byDevice} rowKey={(r) => r.label} columns={funnelCols("Device")} /></Card>
                  <Card title="By source" padded={false}><DataTable caption="Funnel by source" rows={t.funnel.bySource} rowKey={(r) => r.label} columns={funnelCols("Source")} /></Card>
                  <Card title="Recent sessions" padded={false}>
                    {sessions.data ? <DataTable caption="Sessions" rows={sessions.data} rowKey={(s) => s.id} columns={sessionCols} /> : <EmptyState title="Loading…" />}
                    <p className="mx-note mx-cohort-note">Sessions are anonymous: no names, emails, addresses or IP addresses.</p>
                  </Card>
                </div>
              ),
            },
            {
              id: "attribution", label: "Attribution",
              content: (
                <div className="mx-stack">
                  <div className="mx-grid mx-grid-2">
                    <Card title="Where orders come from">
                      <Donut
                        ariaLabel={`Orders by first-party source: ${t.attribution.bySource.map((r) => `${r.source} ${r.orders}`).join(", ")}`}
                        centerValue={n0(t.attribution.bySource.reduce((x, r) => x + r.orders, 0))}
                        centerLabel="orders"
                        size={150}
                        thickness={19}
                        segments={t.attribution.bySource.map((r, i) => ({ label: r.source, value: r.orders, color: CH_COLOR[sourceChannel(r.source) ?? ""] ?? ["#98a2b3", "var(--mx-chart-3)", "#c6ccd6"][i % 3]!, display: n0(r.orders) }))}
                      />
                    </Card>
                    <Card title="Your orders vs the platforms">
                      <BarList
                        ariaLabel="First-party orders compared with platform-reported conversions"
                        items={t.attribution.compare.flatMap((r) => [
                          { key: `${r.channel}-fp`, label: `${r.channel}: your orders`, value: r.firstPartyOrders, display: n0(r.firstPartyOrders), color: "var(--mx-chart-3)", leading: <ChannelMark channel={sourceChannel(r.channel) ?? "shopify"} size={22} /> },
                          { key: `${r.channel}-pl`, label: `${r.channel}: platform-reported`, value: r.platformReported, display: n0(r.platformReported), color: CH_COLOR[sourceChannel(r.channel) ?? ""] ?? "var(--mx-chart-1)" },
                        ])}
                      />
                    </Card>
                  </div>
                  <Card title="Orders by first-party source" padded={false}>
                    <DataTable caption="Orders by source" rows={t.attribution.bySource} rowKey={(r) => r.source} columns={[
                      { key: "s", header: "Source", render: (r) => r.source },
                      { key: "o", header: "Orders", align: "end", render: (r) => n0(r.orders) },
                      { key: "r", header: "Revenue", align: "end", render: (r) => <Value state={{ kind: "number", value: r.revenue, source: "shopify" }} format={egp} /> },
                      { key: "a", header: "Tied to an ad", render: (r) => (r.attributed ? "Yes" : "No: not attributed to an ad") },
                    ]} />
                  </Card>
                  <Card title="Paths to purchase" padded={false}>
                    <DataTable caption="Paths to purchase" rows={t.attribution.paths} rowKey={(r) => r.path} columns={[
                      { key: "p", header: "First touch → purchase", render: (r) => r.path },
                      { key: "o", header: "Orders", align: "end", render: (r) => n0(r.orders) },
                      { key: "m", header: "Type", render: (r) => (r.multiTouch ? "Multi-touch" : "Single touch") },
                    ]} />
                  </Card>
                  <Card title="Your orders vs what the platforms report" padded={false}>
                    <DataTable caption="First-party orders compared with platform-reported conversions" rows={t.attribution.compare} rowKey={(r) => r.channel} columns={[
                      { key: "c", header: "Platform", render: (r) => r.channel },
                      { key: "f", header: "First-party orders", align: "end", render: (r) => n0(r.firstPartyOrders) },
                      { key: "p", header: "Platform-reported", align: "end", render: (r) => n0(r.platformReported) },
                      { key: "d", header: "Difference", align: "end", render: (r) => (r.difference === null ? <Value state={{ kind: "unknown" }} /> : `${r.difference > 0 ? "+" : ""}${(r.difference * 100).toFixed(0)}%`) },
                    ]} />
                    <p className="mx-note mx-cohort-note">Platforms count on their own rules (windows, views, modelled conversions), so their numbers rarely match your orders. Platform-reported numbers are never mixed into your revenue.</p>
                  </Card>
                </div>
              ),
            },
          ]}
        />
      )}
      <Drawer open={sessionId !== null} onClose={() => update({ sessionId: null })} title={sessionId ? `Session ${sessionId}` : "Session"}>
        {sessionId ? <SessionDrawer id={sessionId} timeZone={timeZone} link={link} /> : null}
      </Drawer>
    </div>
  );
}

function FunnelVisual({ t }: { t: TrackingDetail }) {
  const f = t.funnel.total;
  const steps = [["Sessions", f.sessions], ["Product views", f.productViews], ["Added to cart", f.addToCart], ["Reached checkout", f.checkout], ["Purchases", f.purchases]] as const;
  const top = Math.max(1, f.sessions);
  return (
    <div className="mx-grid mx-grid-2">
      <Card title="Where shoppers drop off">
        <BarList
          ariaLabel="Storefront funnel from sessions to purchases"
          items={steps.map(([label, v], i) => ({ key: label, label, value: v, display: n0(v), sub: i === 0 ? undefined : `${pct(v / top)} of sessions`, color: i === steps.length - 1 ? "var(--mx-chart-3)" : "var(--mx-chart-1)" }))}
        />
      </Card>
      <Card title="Sessions by device and source">
        <Donut
          ariaLabel={`Sessions by device: ${t.funnel.byDevice.map((r) => `${r.label} ${r.sessions}`).join(", ")}`}
          centerValue={n0(f.sessions)}
          centerLabel="sessions"
          size={140}
          thickness={18}
          segments={t.funnel.byDevice.map((r, i) => ({ label: r.label, value: r.sessions, color: ["var(--mx-chart-1)", "var(--mx-chart-4)", "var(--mx-chart-2)"][i % 3]!, display: n0(r.sessions) }))}
        />
        <div style={{ marginBlockStart: "var(--mx-space-4)" }}>
          <BarList ariaLabel="Sessions by source" items={t.funnel.bySource.map((r) => { const ch = sourceChannel(r.label); return { key: r.label, label: r.label, value: r.sessions, display: n0(r.sessions), color: ch ? CH_COLOR[ch] : "#98a2b3", leading: ch ? <ChannelMark channel={ch} size={20} /> : undefined }; })} />
        </div>
      </Card>
    </div>
  );
}

function PlatformCard({ p }: { p: PlatformDelivery }) {
  const [tone, label] = HEALTH[p.health];
  return (
    <section className="mx-ai-card" aria-label={p.label} data-platform={p.platform} data-health={p.health}>
      <div className="mx-platform-head">
        <ChannelMark channel={p.platform} size={30} />
        <div className="mx-finding-head"><h3>{p.label}</h3><Badge tone={tone}>{label}</Badge></div>
        {p.sent > 0 ? <ScoreRing value={Math.round((p.accepted / p.sent) * 100)} label="accepted" tone={p.accepted / p.sent >= 0.97 ? "success" : "warning"} size={76} /> : null}
      </div>
      {p.healthNote ? <p className="mx-note">{p.healthNote}</p> : null}
      <dl className="mx-finding-meta">
        <div><dt>Sent</dt><dd>{n0(p.sent)}</dd></div>
        <div><dt>Accepted</dt><dd>{n0(p.accepted)}</dd></div>
        <div><dt>Failed</dt><dd>{n0(p.failed)}</dd></div>
      </dl>
      <dl className="mx-finding-meta">
        <div><dt>Shopify orders</dt><dd>{n0(p.shopifyOrders)}</dd></div>
        <div><dt>Orders without an event</dt><dd>{p.gapPct === null ? <Value state={{ kind: "unknown" }} /> : pct(p.gapPct)}</dd></div>
        <div><dt>{p.matchQualityLabel}</dt><dd><Value state={p.matchQuality} format={(n) => (p.platform === "google" ? pct(n) : n.toFixed(1))} /></dd></div>
      </dl>
      <p className="mx-note" data-testid={`failure-${p.platform}`}>{p.lastFailure ? `Last failure: ${p.lastFailure}` : "No failures in this period"}</p>
    </section>
  );
}

function SessionDrawer({ id, timeZone, link }: { id: string; timeZone: string; link: (h: string) => string }) {
  const { data, loading } = useAreaData<SessionDetail | null>("tracking", (c, r) => c.sessionDetail(r, id));
  if (loading) return <EmptyState title="Loading…" />;
  if (!data) return <EmptyState title="This session is not in the demo data" description="Open the storefront funnel to pick a session." action={<Link className="mx-card-link" href={link("/app/tracking?tab=funnel")}>Back to the funnel</Link>} />;
  return (
    <div className="mx-stack" data-testid="session-drawer">
      <dl className="mx-finding-meta">
        <div><dt>Date</dt><dd>{formatStoreDate(data.date, timeZone)}</dd></div>
        <div><dt>Device</dt><dd>{data.device}</dd></div>
        <div><dt>Source</dt><dd>{data.source}</dd></div>
        <div><dt>Order</dt><dd>{data.order ?? "None"}</dd></div>
      </dl>
      <ol className="mx-timeline" aria-label="Session events">
        {data.events.map((e) => <li key={e.step}><strong>{e.step}</strong> <span className="mx-note">{e.time} store time · {e.page}</span></li>)}
      </ol>
      {data.purchaseEventSent ? <Badge tone="success">Purchase event sent to the ad platforms</Badge> : <p className="mx-note">No purchase in this session.</p>}
      <p className="mx-note">Anonymous session: no personal data is stored or shown.</p>
    </div>
  );
}
