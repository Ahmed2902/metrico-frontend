"use client";

import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { RowLabel, StepCell, ConversionPill } from "./funnel-cells";
import "./funnel-cells.css";
import { Badge, Card, DataTable, DsPageHeader, Drawer, EmbedPage, EmptyState, HideInEmbed, Tabs, Value, useEmbed, type Column } from "@/shared/design-system";
import { DemoEventSharing } from "./EventSharingCard";
import { PillNav } from "@/modules/business/PillNav";
import { DateRangeControl } from "@/shared/filters/DateRangeControl";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useSession } from "@/modules/session/SessionProvider";
import { LiveTrackingScreen } from "./LiveTrackingScreen";
import { FunnelBoardView } from "./FunnelBoard";
import { AttributionView, DeliveryChartCard, FunnelVisual, PlatformGrid } from "./TrackingViews";
import { demoAttribution, demoChart, demoFunnelVisual, demoPlatformCard } from "../tracking-views.model";
import type { FunnelRow, SessionDetail, SessionRow, TrackingDetail } from "@/modules/demo-data/types";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const TABS = ["delivery", "funnel", "attribution"] as const;
export const TRACKING_TABS = [{ id: "delivery", label: "Event delivery" }, { id: "funnel", label: "Storefront funnel" }, { id: "attribution", label: "Attribution" }] as const;

export function TrackingHubScreen() {
  const { store } = useSession();
  const [dataSource] = useDataSource(store?.id);
  return dataSource === "live" && store?.id ? <LiveTrackingScreen key={store.id} storeId={store.id} /> : <DemoTrackingHubScreen />;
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
  const embedded = useEmbed();

  const funnelCols = (title: string, kind: "segment" | "device" | "source"): Column<FunnelRow>[] => [
    { key: "l", header: title, render: (r) => <RowLabel label={r.label} kind={kind} /> },
    { key: "s", header: "Sessions", align: "end", render: (r) => <StepCell value={r.sessions} of={r.sessions} tone="blue" /> },
    { key: "v", header: "Product views", align: "end", render: (r) => <StepCell value={r.productViews} of={r.sessions} tone="teal" /> },
    { key: "a", header: "Added to cart", align: "end", render: (r) => <StepCell value={r.addToCart} of={r.sessions} tone="amber" /> },
    { key: "c", header: "Checkout", align: "end", render: (r) => <StepCell value={r.checkout} of={r.sessions} tone="amber" /> },
    { key: "p", header: "Purchases", align: "end", render: (r) => <StepCell value={r.purchases} of={r.sessions} tone="green" /> },
    { key: "r", header: "Conversion", align: "end", render: (r) => <ConversionPill rate={r.sessions ? r.purchases / r.sessions : null} /> },
  ];
  const sessionCols: Column<SessionRow>[] = [
    { key: "id", header: "Session", render: (s) => <button type="button" className="mx-link-button" onClick={() => update({ sessionId: s.id })}>{s.id}</button> },
    { key: "d", header: "Date", render: (s) => formatStoreDate(s.date, timeZone) },
    { key: "dev", header: "Device", render: (s) => <RowLabel label={s.device} kind="device" /> },
    { key: "src", header: "Source", render: (s) => <RowLabel label={s.source} kind="source" /> },
    { key: "land", header: "Landing page", render: (s) => s.landing },
    { key: "st", header: "Reached", render: (s) => <span className="mx-fn-reach" data-step={s.steps}>{["Landed", "Product", "Cart", "Checkout", "Purchase"][s.steps - 1]}</span> },
    { key: "min", header: "Minutes", align: "end", render: (s) => s.durationMinutes },
  ];

  return (
    <div className="mx-page" data-testid="tracking-screen">
      <HideInEmbed><PillNav base="/app/tracking" tabs={TRACKING_TABS} active={tab} label="Tracking sections" /></HideInEmbed>
      <DsPageHeader title="Tracking" preview actions={<><ScenarioSwitch live /><DateRangeControl /></>} />
      {tracking.error ? <EmptyState title="Could not load Tracking" description={tracking.error} /> : !t ? <EmptyState title="Loading…" /> : (
        <TabsHost embedded={!!embedded} tab={tab}><Tabs
          active={tab}
          onChange={(id) => update({ tab: id === "delivery" ? null : id, sessionId: null })}
          tabs={[
            {
              id: "delivery", label: "Event delivery",
              content: (
                <div className="mx-stack">
                  <DemoEventSharing />
                  <PlatformGrid cards={t.delivery.map(demoPlatformCard)} />
                  <DeliveryChartCard chart={demoChart(t.delivery)} timeZone={timeZone} />
                  <p className="mx-note">Events are sent by your storefront and server for each Shopify purchase. The gap is orders that never became an event.</p>
                </div>
              ),
            },
            {
              id: "funnel", label: "Storefront funnel",
              content: (
                <div className="mx-stack">
                  {t.board ? <FunnelBoardView board={t.board} link={link} /> : null}
                  <FunnelVisual m={demoFunnelVisual(t)} />
                  <Card title="Sessions to purchase" padded={false}>
                    <DataTable caption="Storefront funnel" rows={[{ label: "All sessions", ...t.funnel.total }]} rowKey={(r) => r.label} columns={funnelCols("Segment", "segment")} />
                  </Card>
                  <Card title="By device" padded={false}><DataTable caption="Funnel by device" rows={t.funnel.byDevice} rowKey={(r) => r.label} columns={funnelCols("Device", "device")} /></Card>
                  <Card title="By source" padded={false}><DataTable caption="Funnel by source" rows={t.funnel.bySource} rowKey={(r) => r.label} columns={funnelCols("Source", "source")} /></Card>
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
                <AttributionView m={demoAttribution(t)} />
              ),
            },
          ]}
        /></TabsHost>
      )}
      <Drawer open={sessionId !== null} onClose={() => update({ sessionId: null })} title={sessionId ? `Session ${sessionId}` : "Session"}>
        {sessionId ? <SessionDrawer id={sessionId} timeZone={timeZone} link={link} /> : null}
      </Drawer>
    </div>
  );
}

/** On its own page the pill strip is the tab strip, so the card tabs are hidden; inside Business the host decides. */
export function TabsHost({ embedded, tab, children }: { embedded: boolean; tab: string; children: React.ReactNode }) {
  return embedded ? <>{children}</> : <EmbedPage pin={tab}>{children}</EmbedPage>;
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
