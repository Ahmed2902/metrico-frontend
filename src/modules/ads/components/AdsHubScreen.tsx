"use client";

import { MoneyScreenGate } from "@/shared/components/MoneyGate";
import { guardMoney } from "@/shared/lib/money-access";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge, BarList, Card, ChannelChip, ChannelMark, CreativeThumb, DataTable, Donut, DsPageHeader, Drawer, EmptyState, KpiTile, PerformanceChart, Pips, ProductImage, Sparkline, StatusDot, Tabs, Value, type Column } from "@/shared/design-system";
import { AdsPerformance } from "./AdsPerformance";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useSession } from "@/modules/session/SessionProvider";
import { LiveAdsScreen } from "./LiveAdsScreen";
import type { SyncHealth as SyncHealthLike } from "@/modules/business-performance/business-performance.api";
import type { AdsData, CampaignRow, Channel, CreativeRow, HomeData, RegionsData, TrackingData } from "@/modules/demo-data/types";
import { formatStoreDate } from "@/shared/lib/store-time";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";

const egp = guardMoney((n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`);
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
/** Google Ads is always shown as "Google Ads". */
export const CHANNEL_LABEL: Record<Channel, string> = { meta: "Meta", tiktok: "TikTok", google: "Google Ads" };
const TABS = ["overview", "campaigns", "creatives", "regions"] as const;
type TabId = (typeof TABS)[number];

const CHANNEL_COLOR: Record<Channel, string> = { meta: "var(--mx-chart-1)", tiktok: "var(--mx-chart-4)", google: "var(--mx-chart-2)" };
const sumDaily = (rows: { daily: number[] }[]) => (rows[0] ? rows[0].daily.map((_, i) => rows.reduce((t, r) => t + (r.daily[i] ?? 0), 0)) : []);
/** Platform ROAS tone: at or above 3x good, 2x to 3x watch, below 2x poor. Shown as text too. */
const roasTone = (n: number) => (n >= 3 ? "success" : n >= 2 ? "warning" : "danger");

export function AdsHubScreen() {
  const { store } = useSession();
  const [dataSource] = useDataSource(store?.id);
  return (
    <MoneyScreenGate title="Ads" description="Ad spend, what it earned and where it goes." what="Ad spend, revenue from ads, return on ad spend, cost per order and the campaigns, ad groups and ads behind them.">
      {dataSource === "live" && store?.id ? <LiveAdsScreen key={store.id} storeId={store.id} currency={store.currencyCode} /> : <DemoAdsHubScreen />}
    </MoneyScreenGate>
  );
}

function DemoAdsHubScreen() {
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
    { key: "name", header: "Campaign", render: (c) => <span className="mx-pcell"><ProductImage productId={c.productId} title={c.productTitle} size="sm" /><span className="mx-pcell-text"><button type="button" className="mx-link-button" onClick={() => setCampaign(c)}>{c.name}</button><span className="mx-pcell-sub">{c.productTitle}</span></span></span> },
    { key: "channel", header: "Channel", render: (c) => <ChannelChip channel={c.channel}>{CHANNEL_LABEL[c.channel]}</ChannelChip> },
    { key: "trend", header: "Daily spend", render: (c) => <span className="mx-trend-cell"><Sparkline values={c.daily} color={CHANNEL_COLOR[c.channel]} height={26} /></span> },
    { key: "spend", header: "Spend", align: "end", render: (c) => egp(c.spend) },
    { key: "clicks", header: "Clicks", align: "end", render: (c) => c.clicks.toLocaleString("en-US") },
    { key: "purchases", header: "Platform purchases", align: "end", render: (c) => c.purchases },
    { key: "roas", header: "Platform ROAS", align: "end", render: (c) => (c.roas.kind === "number" && typeof c.roas.value === "number" ? <span className="mx-roas" data-tone={roasTone(c.roas.value)}>{c.roas.value.toFixed(1)}x</span> : <Value state={c.roas} format={(n) => `${n.toFixed(1)}x`} />) },
  ];

  return (
    <div className="mx-page" data-testid="ads-screen">
      <DsPageHeader title="Ads" description="Meta, TikTok and Google Ads in one place. Platform-reported numbers are never mixed with Shopify revenue." preview actions={<ScenarioSwitch live />} />
      {ads.error ? <EmptyState title="Could not load Ads" description={ads.error} /> : !data ? <EmptyState title="Loading…" /> : (
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            {
              id: "overview", label: "Overview",
              content: (
                <div className="mx-stack">
                  {data.board ? <AdsPerformance board={data.board} /> : null}
                  <div className="mx-grid">
                    <KpiTile label="Ad spend" state={{ kind: "number", value: data.totals.spend }} format={egp} hint="All channels" spark={sumDaily(data.campaigns)} sparkColor="var(--mx-chart-1)" />
                    {data.byChannel.map((c) => <KpiTile key={c.channel} label={`${CHANNEL_LABEL[c.channel]} spend`} state={{ kind: "number", value: c.spend }} format={egp} spark={sumDaily(data.campaigns.filter((x) => x.channel === c.channel))} sparkColor={CHANNEL_COLOR[c.channel]} />)}
                  </div>
                  <div className="mx-grid mx-grid-2">
                    <Card title="Spend by channel">
                      <Donut
                        ariaLabel={`Ad spend by channel: ${data.byChannel.map((c) => `${CHANNEL_LABEL[c.channel]} ${egp(c.spend)}`).join(", ")}`}
                        centerValue={`EGP ${Math.round(data.totals.spend / 1000)}k`}
                        centerLabel="total spend"
                        segments={data.byChannel.map((c) => ({ label: CHANNEL_LABEL[c.channel], value: c.spend, color: CHANNEL_COLOR[c.channel], display: egp(c.spend) }))}
                      />
                    </Card>
                    <Card title="Platform-reported ROAS by channel">
                      <BarList
                        ariaLabel="Platform-reported ROAS by channel"
                        max={Math.max(5, ...data.byChannel.map((c) => (c.spend > 0 ? c.reportedRevenue / c.spend : 0)))}
                        items={data.byChannel.map((c) => { const r = c.spend > 0 ? c.reportedRevenue / c.spend : 0; return { key: c.channel, label: CHANNEL_LABEL[c.channel], value: r, display: `${r.toFixed(1)}x`, color: CHANNEL_COLOR[c.channel], leading: <ChannelMark channel={c.channel} size={28} />, sub: `${c.purchases} platform purchases · ${egp(c.reportedRevenue)} reported revenue` }; })}
                      />
                    </Card>
                  </div>
                  <Card title="Platform-reported vs Shopify results">
                    <div className="mx-grid">
                      <KpiTile label="Platform-reported revenue" state={{ kind: "number", value: data.totals.reportedRevenue }} format={egp} hint="What the ad platforms say they drove. Attribution differs by platform." />
                      <KpiTile label="Platform-reported ROAS" state={data.totals.roas} format={(n) => `${n.toFixed(1)}x`} />
                      {home.data ? <KpiTile label="Shopify sales (all channels)" state={home.data.kpis.revenue} format={egp} hint="Shown separately: not the same measure as platform-reported revenue." /> : null}
                    </div>
                    {home.data && "value" in home.data.kpis.revenue && typeof home.data.kpis.revenue.value === "number" ? (
                      <div style={{ marginBlockStart: "var(--mx-space-4)" }}>
                        <BarList
                          ariaLabel="Platform-reported revenue next to Shopify sales"
                          items={[
                            { key: "platform", label: "Reported by the platforms", value: data.totals.reportedRevenue, display: egp(data.totals.reportedRevenue), color: "var(--mx-chart-4)" },
                            { key: "shopify", label: "Shopify sales", value: home.data.kpis.revenue.value, display: egp(home.data.kpis.revenue.value), color: "var(--mx-chart-3)" },
                          ]}
                        />
                      </div>
                    ) : null}
                  </Card>
                  <Card title="Top creatives this week" actions={<button type="button" className="mx-card-link mx-link-button" onClick={() => setTab("creatives")}>See all creatives</button>}>
                    <ul className="mx-creative-grid">
                      {data.topCreativesOfTheWeek.map((c) => <li key={c.id}><CreativeCard c={c} onOpen={setCreative} /></li>)}
                    </ul>
                  </Card>
                  <Card title="Data quality by platform" padded={false}>
                    <DataTable
                      caption="Data quality by platform"
                      rows={data.byChannel}
                      rowKey={(c) => c.channel}
                      columns={[
                        { key: "p", header: "Platform", render: (c) => <ChannelChip channel={c.channel}>{CHANNEL_LABEL[c.channel]}</ChannelChip> },
                        { key: "ev", header: "Purchase events delivered", align: "end", render: (c) => { const e = tracking.data?.eventDelivery.find((x) => x.platform === c.channel); return e ? <Value state={e.healthPct} format={pct} /> : <Value state={{ kind: "unknown" }} />; } },
                        { key: "sync", header: "Data freshness", render: (c) => { const provider = c.channel === "meta" ? "META" : c.channel === "tiktok" ? "TIKTOK" : "GOOGLE_ADS"; const i = health.data?.integrations.find((x) => x.provider === provider); return i ? <span className="mx-inline-status"><StatusDot tone={i.freshness === "FRESH" ? "success" : "warning"} /><Badge tone={i.freshness === "FRESH" ? "success" : "warning"}>{i.freshness === "FRESH" ? "Fresh" : i.freshness === "STALE" ? "Stale" : "Not synced"}</Badge></span> : <Value state={{ kind: "unknown" }} />; } },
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
                <div className="mx-stack">
                  <Card title="Revenue by region">
                    <BarList
                      ariaLabel="Revenue by region"
                      items={regions.data.items.filter((r) => r.revenue.kind !== "unknown").map((r) => ({ key: r.region, label: r.region, value: "value" in r.revenue && typeof r.revenue.value === "number" ? r.revenue.value : 0, display: "value" in r.revenue && typeof r.revenue.value === "number" ? egp(r.revenue.value) : "Unknown", sub: `${r.orders} orders${r.deliveryRate.kind === "connect-courier" ? "" : ""}`, color: "var(--mx-chart-1)" }))}
                    />
                  </Card>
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
                </div>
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
      <CreativeThumb productId={c.productId} productTitle={c.productTitle} channel={c.channel} name={c.name} video={c.video} fatigued={c.fatigued} />
      <strong>{c.name}</strong>
      <span className="mx-creative-meta"><ChannelMark channel={c.channel} size={16} /> {CHANNEL_LABEL[c.channel]} · {c.productTitle}</span>
      <dl><div><dt>Spend</dt><dd>{egp(c.spend)}</dd></div><div><dt>Purchases</dt><dd>{c.purchases}</dd></div></dl>
      {c.fatigued ? <Badge tone="warning">Fatigued: refresh soon</Badge> : <Badge tone="success">Not fatigued</Badge>}
    </button>
  );
}

function CampaignDetail({ c, from, to, timeZone }: { c: CampaignRow; from: string; to: string; timeZone: string }) {
  const days: string[] = [];
  for (let d = Date.parse(`${from}T00:00:00Z`); d <= Date.parse(`${to}T00:00:00Z`); d += 86_400_000) days.push(new Date(d).toISOString().slice(0, 10));
  return (
    <div className="mx-stack" data-testid="campaign-drawer">
      <p style={{ margin: 0 }}><ChannelChip channel={c.channel}>{CHANNEL_LABEL[c.channel]}</ChannelChip> · numbers are platform-reported, not Shopify revenue.</p>
      <div className="mx-pcell"><ProductImage productId={c.productId} title={c.productTitle} size="md" /><span className="mx-pcell-text"><span className="mx-pcell-title">{c.productTitle}</span><span className="mx-pcell-sub">Lead product of this campaign</span></span></div>
      <div className="mx-grid">
        <KpiTile label="Spend" state={{ kind: "number", value: c.spend }} format={egp} />
        <KpiTile label="Platform purchases" state={{ kind: "number", value: c.purchases }} />
        <KpiTile label="Platform ROAS" state={c.roas} format={(n) => `${n.toFixed(1)}x`} />
      </div>
      <PerformanceChart
        title="Campaign"
        dates={days}
        labels={days.map((d) => formatStoreDate(d, timeZone, { month: "short", day: "numeric" }))}
        longLabels={days.map((d) => formatStoreDate(d, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
        height={240}
        metrics={[{ key: "spend", label: "Spend", color: CHANNEL_COLOR[c.channel], values: c.daily, format: egp, headline: egp(c.spend), note: "Platform-reported" }]}
      />
      <p className="mx-visually-hidden">{`Daily spend from ${formatStoreDate(from, timeZone)} to ${formatStoreDate(to, timeZone)}, total ${egp(c.spend)}.`}</p>
    </div>
  );
}

function CreativeDetail({ c, campaign }: { c: CreativeRow; campaign?: CampaignRow }) {
  return (
    <div className="mx-stack" data-testid="creative-drawer">
      <div className="mx-creative-detail-head">
        <CreativeThumb productId={c.productId} productTitle={c.productTitle} channel={c.channel} name={c.name} video={c.video} fatigued={c.fatigued} size="lg" />
        <div className="mx-stack">
          <p style={{ margin: 0 }}><ChannelChip channel={c.channel}>{CHANNEL_LABEL[c.channel]}</ChannelChip>{campaign ? ` · ${campaign.name}` : ""}</p>
          <p className="mx-note" style={{ margin: 0 }}>Shows {c.productTitle}{c.video ? " · video" : " · image"}</p>
          <div><span className="mx-note">Ad frequency </span><Pips value={Math.min(5, Math.round(c.frequency))} label="Frequency level" /> <span className="mx-note">{c.frequency.toFixed(1)} (fatigue starts above 3.5)</span></div>
        </div>
      </div>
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
