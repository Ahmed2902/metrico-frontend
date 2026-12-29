"use client";

import Link from "next/link";
import { Badge, BarList, Card, ChannelMark, Donut, DsPageHeader, EmptyState, KpiTile, PerformanceChart, LoadingState, UnknownValue } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { LiveHomeCreatives } from "./LiveHomeCreatives";
import { HowItAddsUp } from "./HowItAddsUp";
import { LiveOverviewCards } from "./LiveOverviewCards";
import { NextActionsCard } from "./NextActionsCard";
import { CampaignsToActOnCard, GoalProgressCard } from "./GoalsAndVerdicts";
import { BrainCoverageCard, GuardrailAlerts, HealthScoreCard, MonthPaceCard, NeedsAttentionCard } from "./LivePaceHealth";
import { ProOnly } from "@/modules/billing/components/ProOnly";
import { DecisionBlock } from "@/modules/advisor/DecisionBlock";
import { homeMoney } from "@/modules/demo-data/live-home";
import { LiveSetupChecklist } from "./LiveSetupChecklist";
import { NoStore } from "@/shared/components/NoStore";
import { useSession } from "@/modules/session/SessionProvider";
import { ComparedPage, ComparisonNote, useComparison } from "@/shared/filters/Comparison";
import { DoFirst } from "@/modules/advisor/DoFirst";
import { useDataSource } from "@/modules/demo-data/scenario";
import { SyncHealthView } from "@/modules/business-performance/components/SyncHealthPanel";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { AdsData, HomeData, Num } from "@/modules/demo-data/types";
import { HomeOverview } from "./HomeOverview";
import { useLiveHome } from "./useLiveHome";
import { PlatformVsStoreHome } from "@/modules/ads/components/PlatformVsStoreCard";
import type { SyncHealth } from "@/modules/business-performance/business-performance.api";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { useSearchParams } from "next/navigation";
import { AdFundsAlert } from "@/modules/ads/components/AdFunds";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { CASH_FORECAST_FLAG } from "@/modules/shell/route-map";
import { CashForecastAlert } from "@/modules/business/components/CashForecastAlert";
import { egp } from "@/shared/lib/display-currency";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

/** Change versus the comparison period. Hidden unless both values are known numbers. */
function change(current: Num, previous: Num | undefined, neutral = false): { text: string; direction: "up" | "down" | "flat"; neutral?: boolean } | undefined {
  const a = "value" in current ? current.value : null;
  const b = previous && "value" in previous ? previous.value : null;
  if (typeof a !== "number" || typeof b !== "number" || b === 0) return undefined;
  const delta = (a - b) / Math.abs(b);
  return { text: `${Math.abs(delta * 100).toFixed(1)}% vs comparison period`, direction: Math.abs(delta) < 0.005 ? "flat" : delta > 0 ? "up" : "down", neutral };
}

export function HomeScreen() {
  const { store } = useSession();
  const [dataSource] = useDataSource(store?.id);
  const demoOn = dataSource === "demo";
  const liveSetup = !demoOn && !!store?.id;
  const { timeZone, filters } = useSharedFilters();
  const params = useSearchParams();
  const link = (href: string) => carryFilters(href, params);
  const home = useAreaData<HomeData>("home", (c, r) => c.home(r, { compare: filters.compare }), filters.compare);
  // The server compares by itself. Only an older one, which sends no changes, needs its earlier dates read as well.
  const olderServer = !!home.data && !home.data.metrics;
  const prior = useAreaData<HomeData>("home", (c, _r, cmp) => (olderServer && cmp ? c.home(cmp) : Promise.resolve(null)), olderServer ? "before" : "none");
  const ads = useAreaData<AdsData>("ads", (c, r) => c.ads({ from: new Date(Date.parse(`${r.to}T00:00:00Z`) - 6 * 86_400_000).toISOString().slice(0, 10), to: r.to }));
  const health = useAreaData<SyncHealth>("home", (c) => (demoOn ? Promise.resolve(null) : c.syncHealth()));
  const data = home.data;
  const { on: compareOn, note: compareNote } = useComparison(data);
  const before = filters.comparison ? prior.data?.kpis : undefined;
  const cashOn = useStoreFlag(CASH_FORECAST_FLAG);
  const liveHome = useLiveHome(data?.metrics && store ? store.id : null, filters.from, filters.to);
  const bosta = data?.courierConnected ?? home.scenario === "bosta";
  // The shared metric shape drives the new Home. Where the server does not send it yet, Home keeps today's numbers.
  const useNew = !!data?.metrics;
  // Amounts are in the currency the answer is in.
  const fmt = data?.currency ? homeMoney(data.currency) : egp;
  // A figure that is only partly known reads Unknown, with no "At least" and no badge: we show the numbers we have, and nothing is invented.
  const stateOf = (state: Num, partial?: boolean): Num => (partial ? { kind: "unknown" } : state);

  // The same cards wherever Home places them.
  const recommendations = !data ? null : (<>
          {data.recommendations ? (
            <Card title="Top recommendations" actions={<Link className="mx-card-link" href={link("/app/advisor")}>Open Advisor</Link>} padded={false}>
              <TopRecommendations rec={data.recommendations} currency={data.currency ?? ""} link={link} />
            </Card>
          ) : (
          <Card title="Top recommendations" actions={<Link className="mx-card-link" href={link("/app/advisor")}>Open Advisor</Link>} padded={false}>
            {data.findingsError ? <p role="alert" className="mx-note" data-testid="home-findings-error" style={{ margin: 0, padding: "var(--mx-space-3) var(--mx-space-4)" }}>The findings could not be read, so this is not an all-clear. Open the Advisor to try again.</p> : null}
            {!data.findingsError && data.topFindings.length === 0 ? <EmptyState title="Nothing needs attention" description="No open findings right now." /> : null}
            <ul className="mx-finding-list">
              {data.topFindings.map((f) => (
                <li key={f.id} data-severity={f.severity}>
                  <Link href={link(`/app/advisor?finding=${encodeURIComponent(f.id)}`)} className="mx-finding-link">
                    <Badge tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warning" : "neutral"}>{f.severity}</Badge> <strong>{f.title}</strong>
                  </Link>
                  <p>{f.evidence}</p>
                </li>
              ))}
            </ul>
          </Card>
          )}
  </>);
  const spendText = (c: AdsData["byChannel"][number]) => (c.known === false ? "Unknown" : fmt(c.spend));
  const adSpend = !data ? null : (
            <Card money title="Ad spend by channel" actions={<Link className="mx-card-link" href={link("/app/ads")}>See ad spend</Link>}>
              {ads.data && ads.data.byChannel.length === 0 ? <EmptyState title="No ad account connected" description="Connect Meta, TikTok or Google Ads to see ad spend by channel." action={<Link className="mx-card-link" href={link("/app/integrations")}>Open Connections</Link>} /> : ads.data ? (
                <>
                <Donut
                  ariaLabel={`Ad spend this week by channel: ${ads.data.byChannel.map((c) => `${c.channel} ${spendText(c)}`).join(", ")}`}
                  centerValue={ads.data.totals.known === false ? "—" : ads.data.totals.spend >= 1000 ? `${data.currency ?? "EGP"} ${Math.round(ads.data.totals.spend / 1000)}k` : fmt(ads.data.totals.spend)}
                  centerLabel="last 7 days"
                  segments={ads.data.byChannel.map((c) => ({ label: c.channel === "meta" ? "Meta" : c.channel === "tiktok" ? "TikTok" : "Google Ads", value: c.spend, color: c.channel === "meta" ? "var(--mx-chart-1)" : c.channel === "tiktok" ? "var(--mx-chart-4)" : "var(--mx-chart-2)", display: spendText(c) }))}
                />
                <div style={{ marginBlockStart: "var(--mx-space-4)" }}>
                  <BarList
                    ariaLabel="Platform-reported ROAS by channel"
                    max={5}
                    items={ads.data.byChannel.map((c) => { const given = c.roas !== undefined; const r = given ? (c.roas ?? 0) : c.spend > 0 ? c.reportedRevenue / c.spend : 0; const unknownRoas = given && c.roas === null; return { key: c.channel, label: `${c.channel === "meta" ? "Meta" : c.channel === "tiktok" ? "TikTok" : "Google Ads"} platform ROAS`, value: r, display: unknownRoas ? <UnknownValue /> : `${r.toFixed(1)}x`, color: c.channel === "meta" ? "var(--mx-chart-1)" : c.channel === "tiktok" ? "var(--mx-chart-4)" : "var(--mx-chart-2)", leading: <ChannelMark channel={c.channel} size={24} /> }; })}
                  />
                </div>
                </>
              ) : ads.error ? <EmptyState title="Could not load ad spend" description={ads.error} /> : <LoadingState />}
            </Card>
  );
  const demoCards = demoOn && !!store;
  const nextSteps = store ? <>
    <GoalProgressCard key={`goal-${demoCards ? "demo-" : ""}${store.id}`} demo={demoCards} storeId={store.id} />
    <NextActionsCard key={`next-${demoCards ? "demo-" : ""}${store.id}`} demo={demoCards} storeId={store.id} currency={store.currencyCode ?? "EGP"} />
  </> : null;

  if (!store) return <NoStore title="Home" testId="home-screen" />;
  return (
    <div className="mx-page" data-testid="home-screen">
      <DsPageHeader
        title="Home"
        description="How the business is doing and what needs attention."
        actions={<ScenarioSwitch live />}
      />
      {home.error ? <EmptyState title="Could not load Home" description={home.error} /> : !data ? <LoadingState /> : (
        <div className="mx-stack">
          {liveSetup && store ? <LiveSetupChecklist key={store.id} storeId={store.id} role={store.role} /> : null}
          {store ? <DoFirst key={`do-${store.id}`} storeId={store.id} scope={`${dataSource}|${home.scenario}`} /> : null}
          {store ? <AdFundsAlert key={`funds-${demoOn ? "demo-" : ""}${store.id}`} storeId={store.id} demo={demoOn} link={link("/app/ads")} /> : null}
          {cashOn && store ? <CashForecastAlert key={`cash-${demoOn ? `demo-${home.scenario}-` : ""}${store.id}`} storeId={store.id} demo={demoOn} link={link("/app/finance?view=cash")} /> : null}
          {data.trackingFindings && data.trackingFindings.length > 0 ? (
            <Card title="Tracking needs a look" actions={<Link className="mx-card-link" href={link("/app/tracking")}>Open Tracking</Link>}>
              <ul className="mx-finding-list" data-testid="tracking-warning">
                {data.trackingFindings.map((f) => (
                  <li key={f.id} data-severity={f.severity}>
                    <Link href={link(`/app/advisor?finding=${encodeURIComponent(f.id)}`)} className="mx-finding-link"><Badge tone={f.severity === "high" ? "danger" : "warning"}>{f.severity}</Badge> <strong>{f.title}</strong></Link>
                    <p>{f.why}</p>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {useNew ? <ComparisonNote text={compareNote ?? (filters.compare === "year" ? "MER and orders have no change against last year here yet." : null)} /> : null}
          {useNew ? (
            <ComparedPage><HomeOverview live={!demoOn} data={data} fmt={fmt} courier={bosta} compare={compareOn} timeZone={timeZone} link={link} liveHome={liveHome} adSpend={adSpend} nextSteps={nextSteps} recommendations={recommendations} /></ComparedPage>
          ) : (
          <section aria-label="Key numbers">
            <div className="mx-grid mx-grid-kpis">
              <KpiTile label="Sales" spark={data.daily.map((d) => d.revenue)} sparkColor="var(--mx-chart-1)" state={stateOf(data.kpis.revenue, data.partial?.revenue)} format={fmt} href={link("/app/money")} delta={change(data.kpis.revenue, before?.revenue)} hint={bosta ? "Delivered orders only" : "All fulfilled orders, delivery assumed"} />
              <KpiTile label="Orders" spark={data.daily.map((d) => d.orders)} sparkColor="var(--mx-chart-3)" state={data.kpis.orders} href={link("/app/orders")} delta={change(data.kpis.orders, before?.orders)} />
              <KpiTile label="Ad spend" spark={data.daily.map((d) => d.adSpend)} sparkColor="var(--mx-chart-2)" state={stateOf(data.kpis.adSpend, data.partial?.adSpend)} format={fmt} href={link("/app/ads")} delta={change(data.kpis.adSpend, before?.adSpend, true)} hint="Meta, TikTok and Google Ads" />
              <KpiTile label="Profit (contribution after ads)" spark={data.daily.map((d) => d.profit)} sparkColor="var(--mx-chart-4)" state={stateOf(data.kpis.contribution, data.partial?.contribution)} format={fmt} href={link("/app/money")} delta={change(data.kpis.contribution, before?.contribution)} hint="Before fixed monthly costs" />
              <KpiTile label="Delivery rate" state={data.delivery.deliveryRate} format={pct} href={link("/app/orders")} />
              {bosta ? (
                <>
                  <KpiTile label="Delivered orders" state={data.delivery.delivered} href={link("/app/orders")} />
                  <KpiTile label="Refused orders" state={data.delivery.refused} href={link("/app/orders")} />
                </>
              ) : (
                <KpiTile label="Refusal rate" state={{ kind: "connect-courier" }} />
              )}
            </div>
          </section>
          )}

          <div className="mx-home-main">
            {useNew ? null : (
            <Card title="Performance">
              <PerformanceChart
                title="Daily"
                dates={data.daily.map((d) => d.date)}
                labels={data.daily.map((d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }))}
                longLabels={data.daily.map((d) => formatStoreDate(d.date, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
                metrics={[
                  { key: "sales", money: true, label: "Sales", color: "var(--mx-chart-1)", values: data.daily.map((d) => d.revenue), format: fmt, headline: "value" in data.kpis.revenue && typeof data.kpis.revenue.value === "number" ? fmt(data.kpis.revenue.value) : undefined, change: change(data.kpis.revenue, before?.revenue), note: bosta ? "Delivered orders only" : "All fulfilled orders, delivery assumed" },
                  { key: "orders", label: "Orders", color: "var(--mx-chart-3)", values: data.daily.map((d) => d.orders), format: (n) => `${Math.round(n)} orders`, change: change(data.kpis.orders, before?.orders) },
                  { key: "spend", money: true, label: "Ad spend", color: "var(--mx-chart-2)", values: data.daily.map((d) => d.adSpend), format: fmt, change: change(data.kpis.adSpend, before?.adSpend, true), note: "Meta, TikTok and Google Ads" },
                  { key: "profit", money: true, label: "Profit after ads", color: "var(--mx-chart-4)", values: data.daily.map((d) => d.profit), format: fmt, change: change(data.kpis.contribution, before?.contribution), note: "Before fixed monthly costs" },
                ]}
              />
              <p className="mx-visually-hidden">{`Daily sales, ad spend and profit after ads from ${formatStoreDate(filters.from, timeZone)} to ${formatStoreDate(filters.to, timeZone)}. ${data.daily.length ? ` Total sales ${fmt(data.daily.reduce((s, d) => s + d.revenue, 0))}.` : ""}`}</p>
            </Card>
            )}
          {store ? <GuardrailAlerts key={`guard-${store.id}`} storeId={store.id} /> : null}
          {useNew ? null : recommendations}
          </div>

          {useNew ? null : <div className="mx-grid mx-grid-2">
            {adSpend}
          </div>}

          {store ? <div className="mx-grid mx-grid-2"><MonthPaceCard key={`pace-${store.id}`} storeId={store.id} /><HealthScoreCard key={`health-${store.id}`} storeId={store.id} /></div> : null}
          {store ? <LiveOverviewCards key={`ov-${store.id}`} storeId={store.id} currency={store.currencyCode ?? "EGP"} ranked={!useNew} /> : null}
          {store ? <PlatformVsStoreHome key={`pvs-${store.id}`} storeId={store.id} from={filters.from} to={filters.to} /> : null}
          {useNew || !nextSteps ? null : <div className="mx-grid mx-grid-2">{nextSteps}</div>}
          {store ? <CampaignsToActOnCard key={`verdicts-${store.id}`} demo={demoOn} storeId={store.id} /> : null}
          {store ? <NeedsAttentionCard key={`attn-${store.id}`} storeId={store.id} /> : null}
          {store ? <BrainCoverageCard key={`brain-${store.id}`} storeId={store.id} /> : null}
          {store ? <HowItAddsUp key={`explain-${store.id}`} storeId={store.id} /> : null}
          {store ? <ProOnly what="Top creatives"><LiveHomeCreatives key={store.id} storeId={store.id} currency={store.currencyCode} link={link} /></ProOnly> : null}

          {health.data ? <SyncHealthView health={health.data} /> : null}
        </div>
      )}
    </div>
  );
}

function TopRecommendations({ rec, currency, link }: { rec: NonNullable<HomeData["recommendations"]>; currency: string; link: (href: string) => string }) {
  if (rec.error) return <p role="alert" className="mx-note" data-testid="home-top-error" style={{ margin: 0, padding: "var(--mx-space-3) var(--mx-space-4)" }}>The top recommendations could not be read, so this is not an all-clear. Open the Advisor to try again.</p>;
  if (rec.items.length === 0) return rec.checking
    ? <EmptyState title="Checking your store" description="Metrico is reading your store for the first time, so nothing is shown as all clear yet." />
    : <EmptyState title="Nothing to recommend" description="No open finding has a suggested decision right now." />;
  return (
    <ol className="mx-top-recs" data-testid="home-top-recs">
      {rec.items.map((t) => (
        <li key={t.finding.id} data-testid={`top-rec-${t.rank}`} data-pricing={t.pricing}>
          <span className="mx-top-rank" aria-label={`Number ${t.rank}`}>{t.rank}</span>
          <div className="mx-stack" style={{ gap: "var(--mx-space-2)" }}>
            <Link href={link(`/app/advisor?finding=${encodeURIComponent(t.finding.id)}`)} className="mx-finding-link"><strong>{t.finding.title}</strong></Link>
            <p className="mx-note" style={{ margin: 0 }} data-testid={`top-rec-reason-${t.rank}`}>{t.rankReason}</p>
            {t.finding.decision ? <DecisionBlock decision={t.finding.decision} currency={currency} testid={`top-rec-decision-${t.rank}`} outcome={t.finding.outcome} /> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
