"use client";

import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Badge, Card, ChartFrame, ChartLegend, DataTable, DsPageHeader, Drawer, EmptyState, LineChart, Tabs, Value, type Column, type LineSeries } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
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
const DASH = [undefined, "6 4", "2 3"];

export function TrackingHubScreen() {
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
      <DsPageHeader title="Tracking" description="Do your purchase signals reach the ad platforms, and where do shoppers drop off?" preview actions={<ScenarioSwitch />} />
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
                  <ChartFrame
                    title="Purchase events sent per day"
                    summary="Purchase events sent to each platform on each day of the period."
                    legend={<ChartLegend series={t.delivery.map((p, i) => ({ name: p.label, color: COLORS[i]!, dash: DASH[i], values: [] }))} />}
                  >
                    <LineChart
                      labels={t.delivery[0]!.daily.map((d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }))}
                      series={t.delivery.map((p, i): LineSeries => ({ name: p.label, color: COLORS[i]!, dash: DASH[i], values: p.daily.map((d) => d.sent) }))}
                      format={(n) => String(Math.round(n))}
                    />
                  </ChartFrame>
                  <p className="mx-note">Events are sent by your storefront and server for each Shopify purchase. The gap is orders that never became an event.</p>
                </div>
              ),
            },
            {
              id: "funnel", label: "Storefront funnel",
              content: (
                <div className="mx-stack">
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
      <p className="mx-classic-link"><Link href={link("/app/tracking/classic/sessions")}>Open the classic storefront sessions with live data</Link></p>
      <Drawer open={sessionId !== null} onClose={() => update({ sessionId: null })} title={sessionId ? `Session ${sessionId}` : "Session"}>
        {sessionId ? <SessionDrawer id={sessionId} timeZone={timeZone} link={link} /> : null}
      </Drawer>
    </div>
  );
}

function PlatformCard({ p }: { p: PlatformDelivery }) {
  const [tone, label] = HEALTH[p.health];
  return (
    <section className="mx-ai-card" aria-label={p.label} data-platform={p.platform} data-health={p.health}>
      <div className="mx-finding-head"><h3>{p.label}</h3><Badge tone={tone}>{label}</Badge></div>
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
  if (!data) return <EmptyState title="This session is not in the demo data" description="Live sessions are on the classic page." action={<Link className="mx-card-link" href={link(`/app/tracking/classic/sessions/${encodeURIComponent(id)}`)}>Open the classic session page</Link>} />;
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
