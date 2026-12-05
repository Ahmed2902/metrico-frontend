"use client";

import Link from "next/link";
import { Badge, Card, ChartFrame, ChartLegend, DsPageHeader, EmptyState, KpiTile, LineChart, type LineSeries } from "@/shared/design-system";
import { SetupChecklist } from "./SetupChecklist";
import { SyncHealthView } from "@/modules/business-performance/components/SyncHealthPanel";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { AdsData, HomeData, Num } from "@/modules/demo-data/types";
import type { SyncHealth } from "@/modules/business-performance/business-performance.api";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { Value } from "@/shared/design-system";
import { useSearchParams } from "next/navigation";

const egp = (n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`;
const compact = (n: number) => (Math.abs(n) >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));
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
  const { timeZone, filters } = useSharedFilters();
  const params = useSearchParams();
  const link = (href: string) => carryFilters(href, params);
  const home = useAreaData<HomeData>("home", (c, r) => c.home(r));
  const prior = useAreaData<HomeData>("home", (c, _r, cmp) => c.home(cmp ?? _r));
  const ads = useAreaData<AdsData>("ads", (c, r) => c.ads({ from: new Date(Date.parse(`${r.to}T00:00:00Z`) - 6 * 86_400_000).toISOString().slice(0, 10), to: r.to }));
  const health = useAreaData<SyncHealth>("home", (c) => c.syncHealth());
  const data = home.data;
  const before = filters.comparison ? prior.data?.kpis : undefined;
  const bosta = home.scenario === "bosta";

  const series: LineSeries[] = data
    ? [
        { name: "Sales", color: "var(--mx-chart-1)", values: data.daily.map((d) => d.revenue) },
        { name: "Ad spend", color: "var(--mx-chart-2)", dash: "6 4", values: data.daily.map((d) => d.adSpend) },
        { name: "Profit after ads", color: "var(--mx-chart-3)", dash: "2 3", values: data.daily.map((d) => d.profit) },
      ]
    : [];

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
          <SetupChecklist />
          <section aria-label="Key numbers">
            <div className="mx-grid">
              <KpiTile label="Sales" state={data.kpis.revenue} format={egp} href={link("/app/money")} delta={change(data.kpis.revenue, before?.revenue)} hint={bosta ? "Delivered orders only" : "All fulfilled orders, delivery assumed"} />
              <KpiTile label="Orders" state={data.kpis.orders} href={link("/app/orders")} delta={change(data.kpis.orders, before?.orders)} />
              <KpiTile label="Ad spend" state={data.kpis.adSpend} format={egp} href={link("/app/ads")} delta={change(data.kpis.adSpend, before?.adSpend, true)} hint="Meta, TikTok and Google Ads" />
              <KpiTile label="Profit (contribution after ads)" state={data.kpis.contribution} format={egp} href={link("/app/money")} delta={change(data.kpis.contribution, before?.contribution)} hint="Before fixed monthly costs" />
            </div>
            <div className="mx-grid" style={{ marginBlockStart: "var(--mx-space-4)" }}>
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

          <ChartFrame
            title="Sales, ad spend and profit by day"
            summary={`Daily sales, ad spend and profit after ads from ${formatStoreDate(filters.from, timeZone)} to ${formatStoreDate(filters.to, timeZone)}. Total sales ${egp(data.daily.reduce((s, d) => s + d.revenue, 0))}.`}
            legend={<ChartLegend series={series} />}
          >
            <LineChart labels={data.daily.map((d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }))} series={series} format={compact} />
          </ChartFrame>

          <Card title="Needs attention" actions={<Link className="mx-card-link" href={link("/app/advisor")}>Open Advisor</Link>} padded={false}>
            <ul className="mx-finding-list">
              {data.topFindings.map((f) => (
                <li key={f.id}>
                  <Link href={link(`/app/advisor#${f.id}`)} className="mx-finding-link">
                    <Badge tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warning" : "neutral"}>{f.severity}</Badge> <strong>{f.title}</strong>
                  </Link>
                  <p>{f.evidence}</p>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Top creatives this week" actions={<Link className="mx-card-link" href={link("/app/ads?tab=creatives")}>Open Ads</Link>}>
            {ads.data ? (
              <ul className="mx-creative-grid">
                {ads.data.topCreativesOfTheWeek.map((c) => (
                  <li key={c.id}>
                    <Link href={link("/app/ads?tab=creatives")} className="mx-creative-card">
                      <strong>{c.name}</strong>
                      <span className="mx-creative-meta">{c.channel === "meta" ? "Meta" : c.channel === "tiktok" ? "TikTok" : "Google Ads"}</span>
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
          <p className="mx-classic-link"><Link href={link("/app/overview/classic")}>Open the classic overview with live store data</Link></p>
        </div>
      )}
    </div>
  );
}
