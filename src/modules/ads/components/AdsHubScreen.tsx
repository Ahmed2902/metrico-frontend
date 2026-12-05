"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge, Card, ChartFrame, ChartLegend, DataTable, DsPageHeader, Drawer, EmptyState, KpiTile, LineChart, Tabs, Value, type Column, type LineSeries } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { SyncHealth as SyncHealthLike } from "@/modules/business-performance/business-performance.api";
import type { AdsData, CampaignRow, Channel, CreativeRow, HomeData, RegionsData, TrackingData } from "@/modules/demo-data/types";
import { formatStoreDate } from "@/shared/lib/store-time";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";

const egp = (n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`;
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
/** Google Ads is always shown as "Google Ads (Beta)". */
export const CHANNEL_LABEL: Record<Channel, string> = { meta: "Meta", tiktok: "TikTok", google: "Google Ads (Beta)" };
const TABS = ["overview", "campaigns", "creatives", "regions"] as const;
type TabId = (typeof TABS)[number];

function Thumbnail({ id, channel }: { id: string; channel: Channel }) {
  const n = [...id].reduce((s, c) => s + c.charCodeAt(0), 0);
  const palette = ["var(--mx-chart-1)", "var(--mx-chart-2)", "var(--mx-chart-3)", "var(--mx-chart-4)", "var(--mx-chart-5)"];
  const a = palette[n % palette.length]!;
  const b = palette[(n + 2) % palette.length]!;
  return (
    <svg viewBox="0 0 120 80" className="mx-thumb" role="img" aria-label={`Creative preview (${CHANNEL_LABEL[channel]})`}>
      <rect width="120" height="80" fill={a} opacity="0.18" />
      <rect x={16 + (n % 20)} y="14" width="44" height="52" rx="4" fill={a} opacity="0.85" />
      <circle cx={84 + (n % 12)} cy="30" r="14" fill={b} opacity="0.8" />
      <rect x="70" y="52" width="34" height="8" rx="3" fill={b} opacity="0.6" />
    </svg>
  );
}

export function AdsHubScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { timeZone, filters } = useSharedFilters();
  const tab: TabId = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as TabId) : "overview";
  const ads = useAreaData<AdsData>("ads", (c, r) => c.ads(r));
  const home = useAreaData<HomeData>("home", (c, r) => c.home(r));
  const tracking = useAreaData<TrackingData>("tracking", (c, r) => c.tracking(r));
  const health = useAreaData<SyncHealthLike>("home", (c) => c.syncHealth());
  const regions = useAreaData<RegionsData>("ads", (c, r) => c.regions(r));
  const [campaign, setCampaign] = useState<CampaignRow | null>(null);
  const [creative, setCreative] = useState<CreativeRow | null>(null);
  const setTab = (id: string) => {
    const next = new URLSearchParams(params.toString());
    if (id === "overview") next.delete("tab"); else next.set("tab", id);
    next.delete("campaignId");
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  const data = ads.data;
  const campaignFromUrl = useMemo(() => (data && params.get("campaignId") ? data.campaigns.find((c) => c.id === params.get("campaignId")) ?? null : null), [data, params]);
  const openCampaign = campaign ?? campaignFromUrl;

  const campaignColumns: Column<CampaignRow>[] = [
    { key: "name", header: "Campaign", render: (c) => <button type="button" className="mx-link-button" onClick={() => setCampaign(c)}>{c.name}</button> },
    { key: "channel", header: "Channel", render: (c) => CHANNEL_LABEL[c.channel] },
    { key: "spend", header: "Spend", align: "end", render: (c) => egp(c.spend) },
    { key: "clicks", header: "Clicks", align: "end", render: (c) => c.clicks.toLocaleString("en-US") },
    { key: "purchases", header: "Platform purchases", align: "end", render: (c) => c.purchases },
    { key: "roas", header: "Platform ROAS", align: "end", render: (c) => <Value state={c.roas} format={(n) => `${n.toFixed(1)}x`} /> },
  ];

  return (
    <div className="mx-page" data-testid="ads-screen">
      <DsPageHeader title="Ads" description="Meta, TikTok and Google Ads (Beta) in one place. Platform-reported numbers are never mixed with Shopify revenue." preview actions={<ScenarioSwitch />} />
      {ads.error ? <EmptyState title="Could not load Ads" description={ads.error} /> : !data ? <EmptyState title="Loading…" /> : (
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            {
              id: "overview", label: "Overview",
              content: (
                <div className="mx-stack">
                  <div className="mx-grid">
                    <KpiTile label="Ad spend" state={{ kind: "number", value: data.totals.spend }} format={egp} hint="All channels" />
                    {data.byChannel.map((c) => <KpiTile key={c.channel} label={`${CHANNEL_LABEL[c.channel]} spend`} state={{ kind: "number", value: c.spend }} format={egp} />)}
                  </div>
                  <Card title="Platform-reported vs Shopify results">
                    <div className="mx-grid">
                      <KpiTile label="Platform-reported revenue" state={{ kind: "number", value: data.totals.reportedRevenue }} format={egp} hint="What the ad platforms say they drove. Attribution differs by platform." />
                      <KpiTile label="Platform-reported ROAS" state={data.totals.roas} format={(n) => `${n.toFixed(1)}x`} />
                      {home.data ? <KpiTile label="Shopify sales (all channels)" state={home.data.kpis.revenue} format={egp} hint="Shown separately: not the same measure as platform-reported revenue." /> : null}
                    </div>
                  </Card>
                  <Card title="Data quality by platform" padded={false}>
                    <DataTable
                      caption="Data quality by platform"
                      rows={data.byChannel}
                      rowKey={(c) => c.channel}
                      columns={[
                        { key: "p", header: "Platform", render: (c) => CHANNEL_LABEL[c.channel] },
                        { key: "ev", header: "Purchase events delivered", align: "end", render: (c) => { const e = tracking.data?.eventDelivery.find((x) => x.platform === c.channel); return e ? <Value state={e.healthPct} format={pct} /> : <Value state={{ kind: "unknown" }} />; } },
                        { key: "sync", header: "Data freshness", render: (c) => { const provider = c.channel === "meta" ? "META" : c.channel === "tiktok" ? "TIKTOK" : "GOOGLE_ADS"; const i = health.data?.integrations.find((x) => x.provider === provider); return i ? <Badge tone={i.freshness === "FRESH" ? "success" : "warning"}>{i.freshness === "FRESH" ? "Fresh" : i.freshness === "STALE" ? "Stale" : "Not synced"}</Badge> : <Value state={{ kind: "unknown" }} />; } },
                      ]}
                    />
                  </Card>
                </div>
              ),
            },
            {
              id: "campaigns", label: "Campaigns",
              content: <Card title="Campaigns" padded={false}><DataTable caption="Campaigns" rows={data.campaigns} rowKey={(c) => c.id} columns={campaignColumns} /></Card>,
            },
            {
              id: "creatives", label: "Ads and creatives",
              content: (
                <div className="mx-stack">
                  <Card title="Top creatives of the week">
                    <ul className="mx-creative-grid">
                      {data.topCreativesOfTheWeek.map((c) => (
                        <li key={c.id}><CreativeCard c={c} onOpen={setCreative} /></li>
                      ))}
                    </ul>
                  </Card>
                  <Card title="All creatives">
                    <ul className="mx-creative-grid">
                      {data.creatives.map((c) => <li key={c.id}><CreativeCard c={c} onOpen={setCreative} /></li>)}
                    </ul>
                  </Card>
                </div>
              ),
            },
            {
              id: "regions", label: "Regions",
              content: regions.data ? (
                <Card title="By governorate and region" padded={false}>
                  <DataTable
                    caption="Regions"
                    rows={regions.data.items}
                    rowKey={(r) => r.region}
                    columns={[
                      { key: "r", header: "Region", render: (r) => r.region },
                      { key: "o", header: "Orders", align: "end", render: (r) => r.orders },
                      { key: "rev", header: "Revenue", align: "end", render: (r) => <Value state={r.revenue} format={egp} /> },
                      { key: "s", header: "Ad spend", align: "end", render: (r) => <Value state={r.spend} format={egp} /> },
                      { key: "d", header: "Delivery rate", align: "end", render: (r) => <Value state={r.deliveryRate} format={pct} /> },
                      { key: "f", header: "Refusal rate", align: "end", render: (r) => <Value state={r.refusalRate} format={pct} /> },
                    ]}
                  />
                </Card>
              ) : <EmptyState title="Loading…" />,
            },
          ]}
        />
      )}

      <Drawer open={openCampaign !== null} onClose={() => { setCampaign(null); if (params.get("campaignId")) setTab(tab); }} title={openCampaign?.name ?? "Campaign"}>
        {openCampaign ? <CampaignDetail c={openCampaign} from={filters.from} to={filters.to} timeZone={timeZone} /> : null}
      </Drawer>
      <Drawer open={creative !== null} onClose={() => setCreative(null)} title={creative?.name ?? "Creative"}>
        {creative ? <CreativeDetail c={creative} campaign={data?.campaigns.find((x) => x.id === creative.campaignId)} /> : null}
      </Drawer>
    </div>
  );
}

function CreativeCard({ c, onOpen }: { c: CreativeRow; onOpen: (c: CreativeRow) => void }) {
  return (
    <button type="button" className="mx-creative-card mx-creative-button" onClick={() => onOpen(c)} aria-label={`Open ${c.name}`}>
      <Thumbnail id={c.id} channel={c.channel} />
      <strong>{c.name}</strong>
      <span className="mx-creative-meta">{CHANNEL_LABEL[c.channel]}</span>
      <dl><div><dt>Spend</dt><dd>{egp(c.spend)}</dd></div><div><dt>Purchases</dt><dd>{c.purchases}</dd></div></dl>
      {c.fatigued ? <Badge tone="warning">Fatigued: refresh soon</Badge> : <Badge tone="success">Not fatigued</Badge>}
    </button>
  );
}

function CampaignDetail({ c, from, to, timeZone }: { c: CampaignRow; from: string; to: string; timeZone: string }) {
  const days: string[] = [];
  for (let d = Date.parse(`${from}T00:00:00Z`); d <= Date.parse(`${to}T00:00:00Z`); d += 86_400_000) days.push(new Date(d).toISOString().slice(0, 10));
  const series: LineSeries[] = [{ name: "Spend", color: "var(--mx-chart-1)", values: c.daily }];
  return (
    <div className="mx-stack" data-testid="campaign-drawer">
      <p style={{ margin: 0 }}>{CHANNEL_LABEL[c.channel]} · numbers are platform-reported, not Shopify revenue.</p>
      <div className="mx-grid">
        <KpiTile label="Spend" state={{ kind: "number", value: c.spend }} format={egp} />
        <KpiTile label="Platform purchases" state={{ kind: "number", value: c.purchases }} />
        <KpiTile label="Platform ROAS" state={c.roas} format={(n) => `${n.toFixed(1)}x`} />
      </div>
      <ChartFrame title="Spend by day" summary={`Daily spend from ${formatStoreDate(from, timeZone)} to ${formatStoreDate(to, timeZone)}, total ${egp(c.spend)}.`} legend={<ChartLegend series={series} />}>
        <LineChart labels={days.map((d) => formatStoreDate(d, timeZone, { month: "short", day: "numeric" }))} series={series} format={(n) => String(Math.round(n))} />
      </ChartFrame>
    </div>
  );
}

function CreativeDetail({ c, campaign }: { c: CreativeRow; campaign?: CampaignRow }) {
  return (
    <div className="mx-stack" data-testid="creative-drawer">
      <Thumbnail id={c.id} channel={c.channel} />
      <p style={{ margin: 0 }}>{CHANNEL_LABEL[c.channel]}{campaign ? ` · ${campaign.name}` : ""}</p>
      <div className="mx-grid">
        <KpiTile label="Spend" state={{ kind: "number", value: c.spend }} format={egp} />
        <KpiTile label="Platform purchases" state={{ kind: "number", value: c.purchases }} />
        <KpiTile label="Frequency" state={{ kind: "number", value: c.frequency }} format={(n) => n.toFixed(1)} hint="Average times a person saw it" />
        <KpiTile label="Click-through change" state={{ kind: "number", value: c.ctrChangePct / 100 }} format={pct} hint="Against the start of its run" />
      </div>
      {c.fatigued ? <Badge tone="warning">Fatigued: frequency above 3.5 and click-through down 25% or more</Badge> : <Badge tone="success">Not fatigued</Badge>}
    </div>
  );
}
