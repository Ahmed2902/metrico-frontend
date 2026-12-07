"use client";

import { guardMoney } from "@/shared/lib/money-access";
import Link from "next/link";
import { Badge, BarList, Card, ChannelMark, CreativeThumb, Donut, DsPageHeader, EmptyState, KpiTile, PerformanceChart, ProductImage } from "@/shared/design-system";
import { SetupChecklist } from "./SetupChecklist";
import { LiveSetupChecklist } from "./LiveSetupChecklist";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource } from "@/modules/demo-data/scenario";
import { SyncHealthView } from "@/modules/business-performance/components/SyncHealthPanel";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { AdsData, HomeData, Num, ProductsData } from "@/modules/demo-data/types";
import type { SyncHealth } from "@/modules/business-performance/business-performance.api";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { Value } from "@/shared/design-system";
import { useSearchParams } from "next/navigation";

const egp = guardMoney((n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`);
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
  const liveSetup = dataSource === "live" && !!store?.id;
  const { timeZone, filters } = useSharedFilters();
  const params = useSearchParams();
  const link = (href: string) => carryFilters(href, params);
  const home = useAreaData<HomeData>("home", (c, r) => c.home(r));
  const prior = useAreaData<HomeData>("home", (c, _r, cmp) => c.home(cmp ?? _r));
  const ads = useAreaData<AdsData>("ads", (c, r) => c.ads({ from: new Date(Date.parse(`${r.to}T00:00:00Z`) - 6 * 86_400_000).toISOString().slice(0, 10), to: r.to }));
  const products = useAreaData<ProductsData>("products", (c, r) => c.products(r));
  const health = useAreaData<SyncHealth>("home", (c) => c.syncHealth());
  const data = home.data;
  const before = filters.comparison ? prior.data?.kpis : undefined;
  const bosta = home.scenario === "bosta";

  return (
    <div className="mx-page" data-testid="home-screen">
      <DsPageHeader
        title="Home"
        description="How the business is doing and what needs attention."
        preview
        actions={<ScenarioSwitch />}
      />
      {home.error ? <EmptyState title="Could not load Home" description={home.error} /> : !data ? <EmptyState title="Loading…" /> : (
        <div className="mx-stack">
          {liveSetup && store ? <LiveSetupChecklist key={store.id} storeId={store.id} role={store.role} /> : <SetupChecklist />}
          <section aria-label="Key numbers">
            <div className="mx-grid mx-grid-kpis">
              <KpiTile label="Sales" spark={data.daily.map((d) => d.revenue)} sparkColor="var(--mx-chart-1)" state={data.kpis.revenue} format={egp} href={link("/app/money")} delta={change(data.kpis.revenue, before?.revenue)} hint={bosta ? "Delivered orders only" : "All fulfilled orders, delivery assumed"} />
              <KpiTile label="Orders" spark={data.daily.map((d) => d.orders)} sparkColor="var(--mx-chart-3)" state={data.kpis.orders} href={link("/app/orders")} delta={change(data.kpis.orders, before?.orders)} />
              <KpiTile label="Ad spend" spark={data.daily.map((d) => d.adSpend)} sparkColor="var(--mx-chart-2)" state={data.kpis.adSpend} format={egp} href={link("/app/ads")} delta={change(data.kpis.adSpend, before?.adSpend, true)} hint="Meta, TikTok and Google Ads" />
              <KpiTile label="Profit (contribution after ads)" spark={data.daily.map((d) => d.profit)} sparkColor="var(--mx-chart-4)" state={data.kpis.contribution} format={egp} href={link("/app/money")} delta={change(data.kpis.contribution, before?.contribution)} hint="Before fixed monthly costs" />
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

          <div className="mx-home-main">
            <Card title="Performance">
              <PerformanceChart
                title="Daily"
                dates={data.daily.map((d) => d.date)}
                labels={data.daily.map((d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }))}
                longLabels={data.daily.map((d) => formatStoreDate(d.date, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
                metrics={[
                  { key: "sales", money: true, label: "Sales", color: "var(--mx-chart-1)", values: data.daily.map((d) => d.revenue), format: egp, headline: "value" in data.kpis.revenue && typeof data.kpis.revenue.value === "number" ? egp(data.kpis.revenue.value) : undefined, change: change(data.kpis.revenue, before?.revenue), note: bosta ? "Delivered orders only" : "All fulfilled orders, delivery assumed" },
                  { key: "orders", label: "Orders", color: "var(--mx-chart-3)", values: data.daily.map((d) => d.orders), format: (n) => `${Math.round(n)} orders`, change: change(data.kpis.orders, before?.orders) },
                  { key: "spend", money: true, label: "Ad spend", color: "var(--mx-chart-2)", values: data.daily.map((d) => d.adSpend), format: egp, change: change(data.kpis.adSpend, before?.adSpend, true), note: "Meta, TikTok and Google Ads" },
                  { key: "profit", money: true, label: "Profit after ads", color: "var(--mx-chart-4)", values: data.daily.map((d) => d.profit), format: egp, change: change(data.kpis.contribution, before?.contribution), note: "Before fixed monthly costs" },
                ]}
              />
              <p className="mx-visually-hidden">{`Daily sales, ad spend and profit after ads from ${formatStoreDate(filters.from, timeZone)} to ${formatStoreDate(filters.to, timeZone)}. Total sales ${egp(data.daily.reduce((s, d) => s + d.revenue, 0))}.`}</p>
            </Card>
          <Card title="Needs attention" actions={<Link className="mx-card-link" href={link("/app/advisor")}>Open Advisor</Link>} padded={false}>
            <ul className="mx-finding-list">
              {data.topFindings.map((f) => (
                <li key={f.id} data-severity={f.severity}>
                  <Link href={link(`/app/advisor#${f.id}`)} className="mx-finding-link">
                    <Badge tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warning" : "neutral"}>{f.severity}</Badge> <strong>{f.title}</strong>
                  </Link>
                  <p>{f.evidence}</p>
                </li>
              ))}
            </ul>
          </Card>
          </div>

          <div className="mx-grid mx-grid-2">
            <Card title="Top products" actions={<Link className="mx-card-link" href={link("/app/products")}>Open Products</Link>}>
              {products.data ? (
                <BarList
                  ariaLabel="Top products by net revenue"
                  items={[...products.data.items].filter((p) => p.netRevenue.kind !== "unknown").sort((a, b) => ((b.netRevenue as { value: number }).value ?? 0) - ((a.netRevenue as { value: number }).value ?? 0)).slice(0, 5).map((p) => ({ key: p.id, label: p.title, value: (p.netRevenue as { value: number }).value ?? 0, display: egp((p.netRevenue as { value: number }).value ?? 0), leading: <ProductImage productId={p.id} title={p.title} size="md" />, sub: `${p.unitsSold} units sold`, color: "var(--mx-chart-1)" }))}
                />
              ) : <EmptyState title="Loading…" />}
            </Card>
            <Card money title="Ad spend by channel" actions={<Link className="mx-card-link" href={link("/app/ads")}>See ad spend</Link>}>
              {ads.data ? (
                <>
                <Donut
                  ariaLabel={`Ad spend this week by channel: ${ads.data.byChannel.map((c) => `${c.channel} ${egp(c.spend)}`).join(", ")}`}
                  centerValue={`EGP ${Math.round(ads.data.totals.spend / 1000)}k`}
                  centerLabel="last 7 days"
                  segments={ads.data.byChannel.map((c) => ({ label: c.channel === "meta" ? "Meta" : c.channel === "tiktok" ? "TikTok" : "Google Ads (Beta)", value: c.spend, color: c.channel === "meta" ? "var(--mx-chart-1)" : c.channel === "tiktok" ? "var(--mx-chart-4)" : "var(--mx-chart-2)", display: egp(c.spend) }))}
                />
                <div style={{ marginBlockStart: "var(--mx-space-4)" }}>
                  <BarList
                    ariaLabel="Platform-reported ROAS by channel"
                    max={5}
                    items={ads.data.byChannel.map((c) => { const r = c.spend > 0 ? c.reportedRevenue / c.spend : 0; return { key: c.channel, label: `${c.channel === "meta" ? "Meta" : c.channel === "tiktok" ? "TikTok" : "Google Ads (Beta)"} platform ROAS`, value: r, display: `${r.toFixed(1)}x`, color: c.channel === "meta" ? "var(--mx-chart-1)" : c.channel === "tiktok" ? "var(--mx-chart-4)" : "var(--mx-chart-2)", leading: <ChannelMark channel={c.channel} size={24} /> }; })}
                  />
                </div>
                </>
              ) : <EmptyState title="Loading…" />}
            </Card>
          </div>

          <Card title="Top creatives this week" actions={<Link className="mx-card-link" href={link("/app/ads?tab=creatives")}>Open Ads</Link>}>
            {ads.data ? (
              <ul className="mx-creative-grid">
                {ads.data.topCreativesOfTheWeek.map((c) => (
                  <li key={c.id}>
                    <Link href={link("/app/ads?tab=creatives")} className="mx-creative-card">
                      <CreativeThumb productId={c.productId} productTitle={c.productTitle} channel={c.channel} name={c.name} video={c.video} fatigued={c.fatigued} />
                      <strong>{c.name}</strong>
                      <span className="mx-creative-meta"><ChannelMark channel={c.channel} size={16} /> {c.channel === "meta" ? "Meta" : c.channel === "tiktok" ? "TikTok" : "Google Ads"} · {c.productTitle}</span>
                      <dl>
                        <div><dt>Spend</dt><dd>{egp(c.spend)}</dd></div>
                        <div><dt>Purchases</dt><dd><Value state={{ kind: "number", value: c.purchases }} /></dd></div>
                      </dl>
                      {c.fatigued ? <Badge tone="warning">Fatigued: refresh soon</Badge> : <Badge tone="success">Not fatigued</Badge>}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="Loading…" />}
          </Card>

          {health.data ? <SyncHealthView health={health.data} /> : null}
        </div>
      )}
    </div>
  );
}
