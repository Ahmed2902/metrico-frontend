"use client";

import "./home-overview.css";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Card, EmptyState, PerformanceChart } from "@/shared/design-system";
import {
  ChangeChip, CollapsibleSection, CompareChart, DonutCard, HeroTabStrip, MetricCard, MetricGrid, RankedList, TabbedCard, isUnknown, type HeroItem,
} from "@/shared/design-system/kit";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import type { HomeData, ProductsData, RegionsData, TrackingDetail } from "@/modules/demo-data/types";
import { grossToNetRows, hasNetProfitBreakdown, heroBreakdown, plainMetric, unavailableMetric, withoutComparison, type BreakdownRow } from "./home-metrics";

/* The new Home, on the shared kit: a hero strip whose chosen number shows its daily chart and how it is worked out, a compact KPI grid, two charts and a tabbed card,
   and the sales detail collapsed. Every number is a metric the server sent; nothing is calculated here. A number the server has no read for yet says so.
   Courier-only numbers say "Connect a courier to see this" inside their card. */

const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const x2 = (n: number) => `${n.toFixed(2)}×`;
const pct1 = (n: number) => `${Number(n.toFixed(1))}%`;
const SIGN_TITLE: Record<BreakdownRow["sign"], string> = { "+": "Adds", "−": "Takes away", "=": "Result", "": "Based on" };

function Breakdown({ rows, format, formatOf }: { rows: BreakdownRow[]; format: (n: number) => string; formatOf?: Record<string, (n: number) => string> }) {
  if (rows.length === 0) return null;
  return (
    <ol className="mx-breakdown" data-testid="hero-breakdown" aria-label="How it is worked out">
      {rows.map((r) => {
        const f = formatOf?.[r.key] ?? format;
        return (
          <li key={r.key} data-sign={r.sign || undefined} data-key={r.key} data-value={r.metric.value ?? ""}>
            <span className="mx-breakdown-sign" aria-label={SIGN_TITLE[r.sign]}>{r.sign}</span>
            <span className="mx-breakdown-label">{r.label}</span>
            <span className="mx-breakdown-value">{isUnknown(r.metric) ? "Unknown" : f(r.metric.value as number)}</span>
            {isUnknown(r.metric) ? <span /> : <ChangeChip metric={r.metric} format={f} />}
          </li>
        );
      })}
    </ol>
  );
}

/** The height of an element, so the chart can be as tall as the list beside it. Below the width where the two sit side by side it is null and the chart keeps its own height. */
function useSideHeight() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => setHeight(window.matchMedia("(min-width: 861px)").matches ? Math.round(el.getBoundingClientRect().height) : null);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  });
  return { ref, height };
}

/** A daily series with nothing known in it, or nothing but zeros for a period whose total is zero or unknown, is no data: it is not drawn as a flat line at 0. */
function hasNoSeriesData(metric: { value: number | null; series: { current: { value: number | null }[] } | null }) {
  const known = (metric.series?.current ?? []).filter((p) => p.value !== null);
  if (known.length === 0) return true;
  return known.every((p) => p.value === 0) && (metric.value === null || metric.value === 0);
}

export function HomeOverview({ data, fmt, courier, live, compare, timeZone, link, products, regions, funnel, extra }: {
  data: HomeData; compare: boolean; fmt: (n: number) => string; courier: boolean; live: boolean; timeZone: string; link: (href: string) => string;
  products: ProductsData | null; regions: RegionsData | null; funnel: TrackingDetail["funnel"]["total"] | null; extra?: ReactNode;
}) {
  // With the Compare filter off, the same numbers show with no change and no previous layer.
  const m = compare ? data.metrics! : withoutComparison(data.metrics!);
  const heroId = useId();
  const side = useSideHeight();
  const unavailable = unavailableMetric();
  // Net profit leads when the server sends the costs that add up to it; an older server leads with profit after ads.
  const netProfitFirst = hasNetProfitBreakdown(m);
  const hero: HeroItem[] = [
    netProfitFirst
      ? { id: "profit", label: "Net profit", metric: m.netProfit ?? unavailable, format: fmt, money: true }
      : { id: "profit", label: "Profit after ads", metric: m.contributionAfterAds ?? unavailable, format: fmt, money: true },
    { id: "roas", label: "ROAS on delivered orders", metric: m.roasOnDelivered ?? unavailable, format: x2, money: true },
    { id: "per-order", label: "Profit per order", metric: m.profitPerOrder ?? unavailable, format: fmt, money: true },
    { id: "cod", label: "COD collected", metric: m.codCollected ?? unavailable, format: fmt, courierOnly: true, money: true },
    { id: "rto", label: "Money at risk from returns", metric: unavailable, format: fmt, courierOnly: true, money: true },
  ];
  const daily = data.daily;
  // Today is not over: if it has no sales yet, the sales line has a gap there instead of a drop to 0.
  const today = storeToday(timeZone);
  const salesValues = daily.map((d, i) => (i === daily.length - 1 && d.date === today && d.revenue === 0 ? null : d.revenue));
  const labels = daily.map((d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }));
  const longLabels = daily.map((d) => formatStoreDate(d.date, timeZone, { weekday: "short", month: "short", day: "numeric" }));

  const channelItems = data.channels ? [
    ...data.channels.items.map((c) => ({ key: c.key, label: c.label, value: c.orders, share: c.share, display: n0(c.orders) })),
    ...(data.channels.notAttributed > 0 ? [{ key: "not-attributed", label: "Not attributed", value: data.channels.notAttributed, share: null, display: n0(data.channels.notAttributed) }] : []),
  ] : [];
  const channelTotal = channelItems.reduce((s, c) => s + c.value, 0);

  return (
    <div className="mx-stack mx-home-new" data-testid="home-overview">
      <section aria-labelledby={`${heroId}-hero`} data-testid="home-hero">
        <h2 id={`${heroId}-hero`} className="mx-visually-hidden">Headline numbers</h2>
        <HeroTabStrip items={hero} param="hero" ariaLabel="Headline numbers" courierConnected={courier}>
          {(item) => (
            <div className="mx-home-hero-panel" data-testid="hero-panel" data-metric={item.id}>
              <div className="mx-home-hero-chart">
                {item.metric.share !== null && !isUnknown(item.metric) ? <p className="mx-metric-sub" data-testid="hero-share" style={{ margin: 0 }}>{pct1(item.metric.share)} of net sales</p> : null}
                {item.id === "rto" ? <EmptyState title="Not available yet" description="Money at risk from returns needs your open shipments, which Metrico does not read yet." />
                  : isUnknown(item.metric) ? <EmptyState title="Unknown" description={item.id === "roas" ? "ROAS on delivered orders needs revenue counted on delivery and some ad spend." : "Not enough data in this period."} />
                  : !item.metric.series || hasNoSeriesData(item.metric) ? (m.orders?.value === 0
                      ? <EmptyState title="No orders in this range" description="Nothing was ordered on these dates. Older orders are not lost." action={<Link className="mx-card-link" href={link("/app/overview?days=90")} data-testid="widen-range">Show the last 90 days</Link>} />
                      : <EmptyState title="No data in this period" description="There are no daily figures to draw for these dates." />)
                  : item.metric.series ? <CompareChart series={item.metric.series} format={item.format} height={side.height ? Math.max(180, side.height - 64) : 210} ariaLabel={`${item.label}, by day, against the previous period`} />
                  : <p className="mx-note" style={{ margin: 0 }}>No daily figures for this number.</p>}
              </div>
              <div className="mx-home-hero-side" ref={side.ref}>{item.id === "profit" ? <Breakdown rows={heroBreakdown(netProfitFirst ? "netProfit" : "profit", m)} format={fmt} />
                : item.id === "roas" ? <Breakdown rows={heroBreakdown("roas", m)} format={fmt} formatOf={{ roasOnDelivered: x2 }} />
                : item.id === "per-order" ? <Breakdown rows={heroBreakdown("profitPerOrder", m)} format={fmt} formatOf={{ orders: n0 }} />
                : null}</div>
            </div>
          )}
        </HeroTabStrip>
      </section>

      <section aria-label="Key numbers" data-testid="home-kpis">
        <MetricGrid ariaLabel="Key numbers">
          <MetricCard comparison={compare} label="Net sales" metric={m.netRevenue ?? unavailable} format={fmt} money href={link("/app/money")} />
          <MetricCard comparison={compare} label="Ad spend" metric={m.adSpend ?? unavailable} format={fmt} shareLabel="net sales" money href={link("/app/ads")} />
          <MetricCard comparison={compare} label="MER" metric={m.blendedRoas ?? unavailable} format={x2} money unknownReason="Needs ad spend" />
          <MetricCard comparison={compare} label="Orders" metric={m.orders ?? unavailable} format={n0} href={link("/app/orders")} />
          <MetricCard comparison={compare} label="Average order value" metric={m.aov ?? unavailable} format={fmt} money />
          <MetricCard comparison={compare} label="Delivered share" metric={m.deliveredShare ?? unavailable} format={pct1} courierOnly courierConnected={courier} href={link("/app/orders")} />
          <MetricCard comparison={compare} label="Courier return fees" metric={m.courierFees ?? unavailable} format={fmt} courierOnly courierConnected={courier} money />
          <MetricCard comparison={compare} label="COD collected" metric={m.codCollected ?? unavailable} format={fmt} courierOnly courierConnected={courier} money />
        </MetricGrid>
      </section>

      <section aria-label="Charts" data-testid="home-charts" className="mx-stack">
        <div className="mx-grid mx-grid-2">
          <Card title="Sales vs ad spend" money>
            <PerformanceChart
              title="Daily"
              dates={daily.map((d) => d.date)}
              labels={labels}
              longLabels={longLabels}
              metrics={[
                { key: "sales", money: true, label: "Sales", color: "var(--mx-chart-1)", values: salesValues, format: fmt, headline: m.netRevenue && !isUnknown(m.netRevenue) ? fmt(m.netRevenue.value as number) : undefined },
                { key: "spend", money: true, label: "Ad spend", color: "var(--mx-chart-2)", values: daily.map((d) => d.adSpend), format: fmt, headline: m.adSpend && !isUnknown(m.adSpend) ? fmt(m.adSpend.value as number) : undefined },
              ]}
            />
          </Card>
          <Card title="Sales by channel">
            {channelItems.length > 0 ? (
              <DonutCard items={channelItems} centerValue={n0(channelTotal)} centerLabel="orders" ariaLabel="Orders by channel" formatValue={n0} size={132} thickness={16} />
            ) : <EmptyState title="No channel data yet" description="Orders by channel come from your storefront tracking." action={<Link className="mx-card-link" href={link("/app/tracking?tab=attribution")}>Open Tracking</Link>} />}
          </Card>
        </div>
        <TabbedCard
          title="Products, returns and funnel"
          param="more"
          tabs={[
            { id: "products", label: "Top products", content: products && !live ? (
              <RankedList
                ariaLabel="Top products by net revenue"
                topN={4}
                format={fmt}
                items={[...products.items].filter((p) => p.netRevenue.kind !== "unknown").sort((a, b) => ((b.netRevenue as { value: number }).value ?? 0) - ((a.netRevenue as { value: number }).value ?? 0)).map((p) => ({ key: p.id, name: p.title, label: p.title, metric: plainMetric((p.netRevenue as { value: number }).value) }))}
              />
            ) : <EmptyState title="Open Products" description="Top products are on the Products screen." action={<Link className="mx-card-link" href={link("/app/business?tab=products")}>Open Products</Link>} /> },
            { id: "cities", label: "Return rate by city", content: courier && regions && !live ? (
              <RankedList
                ariaLabel="Refusal rate by city"
                topN={4}
                format={pct1}
                items={regions.items.filter((r) => r.refusalRate.kind !== "unknown" && "value" in r.refusalRate).map((r) => ({ key: r.region, name: r.region, label: r.region, metric: plainMetric((((r.refusalRate as { value: number }).value) ?? 0) * 100, "down") })).sort((a, b) => (b.metric.value ?? 0) - (a.metric.value ?? 0))}
              />
            ) : courier ? <EmptyState title="Not available yet" description="Return rate by city is not read from your courier yet." /> : <p style={{ margin: 0 }}><Link className="mx-connect-courier" href={link("/app/integrations")}>Connect a courier to see this</Link></p> },
            { id: "funnel", label: "Store funnel", content: funnel && !live ? (
              <ol className="mx-minifunnel" aria-label="Store funnel">
                {[["Visits", funnel.sessions], ["Added to cart", funnel.addToCart], ["Reached checkout", funnel.checkout], ["Orders", funnel.purchases]].map(([label, value]) => (
                  <li key={label as string}><span>{label}</span><strong>{n0(value as number)}</strong><span className="mx-minifunnel-bar" aria-hidden="true"><span style={{ inlineSize: `${Math.max(2, ((value as number) / Math.max(1, funnel.sessions)) * 100)}%` }} /></span></li>
                ))}
              </ol>
            ) : <EmptyState title="Open Tracking" description="The store funnel is on the Tracking screen." action={<Link className="mx-card-link" href={link("/app/tracking?tab=funnel")}>Open Tracking</Link>} /> },
          ]}
        />
      </section>

      <CollapsibleSection id="home-sales-detail" index={3} title="Sales detail" defaultOpen={false}>
        <div className="mx-grid mx-grid-2" data-testid="home-sales-detail">
          <Card title="Total sales, this period against the previous" money>
            {m.netRevenue?.series ? <CompareChart series={m.netRevenue.series} format={fmt} ariaLabel="Net sales by day against the previous period" /> : <p className="mx-note" style={{ margin: 0 }}>No daily figures for this number.</p>}
          </Card>
          <Card title="Gross to net sales" money>
            <Breakdown rows={grossToNetRows(m)} format={fmt} />
          </Card>
        </div>
      </CollapsibleSection>
      {extra}
    </div>
  );
}
