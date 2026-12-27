"use client";

import { WhyMoved } from "@/modules/business-performance/WhyMoved";
import "./home-overview.css";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Card, EmptyState, LoadingState, PerformanceChart } from "@/shared/design-system";
import {
  ChangeChip, CollapsibleSection, CompareChart, GaugeCard, HeroTabStrip, MetricCard, MetricGrid, RankedList, TabbedCard, isUnknown, type HeroItem,
} from "@/shared/design-system/kit";
import { LAST_YEAR, useComparedTo } from "@/shared/design-system/kit/comparison";
import { moneyAllowed } from "@/shared/lib/money-access";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { ORDER_VALUE_NOTE, SALES_WITHOUT_TAX_FLAG } from "@/shared/lib/vat";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import type { HomeData, ProductsData, RegionsData, TrackingDetail } from "@/modules/demo-data/types";
import { rtoMetric, type LiveHome } from "./useLiveHome";
import { grossToNetRows, hasNetProfitBreakdown, heroBreakdown, plainMetric, unavailableMetric, withoutComparison, type BreakdownRow } from "./home-metrics";

/* Home: four key numbers, then a chosen headline number by day beside what every 100 of sales is spent on, orders by channel with the goal and what to do next,
   the other key numbers, sales against ad spend, and products, returns and the funnel. The sales detail is last; it can be collapsed. Every number is a metric the server sent; nothing is calculated here. A number the server has no read for yet says so.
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

/** One part of real data in this layout: loading, could not be read, or drawn. */
function LivePart<T>({ part, title, children }: { part: T | null | undefined; title: string; children: (value: T) => ReactNode }) {
  if (part === undefined) return <LoadingState lines={2} compact />;
  return part === null ? <EmptyState title={title} description="Reload the page to try again." /> : <>{children(part)}</>;
}

function MiniFunnel({ funnel }: { funnel: { sessions: number; addToCart: number; checkout: number; purchases: number } }) {
  return (
    <ol className="mx-minifunnel" aria-label="Store funnel">
      {[["Visits", funnel.sessions], ["Added to cart", funnel.addToCart], ["Reached checkout", funnel.checkout], ["Orders", funnel.purchases]].map(([label, value]) => (
        <li key={label as string}><span>{label}</span><strong>{n0(value as number)}</strong><span className="mx-minifunnel-bar" aria-hidden="true"><span style={{ inlineSize: `${Math.max(2, ((value as number) / Math.max(1, funnel.sessions)) * 100)}%` }} /></span></li>
      ))}
    </ol>
  );
}

/** Net profit from the top: each line's share of net sales as a bar, its amount and its change. The shares are the server's; a line with no share has no bar. */
function MoneySplit({ rows, format, currency }: { rows: BreakdownRow[]; format: (n: number) => string; currency: string }) {
  const total = rows.find((r) => r.sign === "=");
  const share = total?.metric.share ?? null;
  return (
    <Card title={share !== null ? `Where each ${currency} 100 of sales goes` : "How net profit is worked out"} money>
      <div className="mx-kept">
        {total ? <p className="mx-split-head">{isUnknown(total.metric) ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : <strong>{share !== null ? `${currency} ${Number(share.toFixed(1))} kept` : format(total.metric.value as number)}</strong>}</p> : null}
        <ol className="mx-split-rows" data-testid="hero-breakdown" aria-label="How it is worked out">
          {rows.map((r) => {
            const s = r.metric.share;
            return (
              <li key={r.key} data-sign={r.sign || undefined} data-key={r.key} data-value={r.metric.value ?? ""}>
                <span className="mx-split-label"><span className="mx-visually-hidden">{SIGN_TITLE[r.sign]}: </span>{r.label}</span>
                <span className="mx-split-value">{isUnknown(r.metric) ? "Unknown" : format(r.metric.value as number)}</span>
                {isUnknown(r.metric) ? <span /> : <ChangeChip metric={r.metric} format={format} />}
                {s !== null && !isUnknown(r.metric) ? <><span className="mx-split-track" aria-hidden="true"><span style={{ inlineSize: `${Math.max(0, Math.min(100, s))}%` }} /></span><span className="mx-split-share">{pct1(s)}</span></> : null}
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}

const icon = (d: string) => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const ICON = {
  sales: icon("M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8M9.5 10.5h4a1.5 1.5 0 0 1 0 3h-3"),
  ads: icon("M4 10v4h3l8 4V6l-8 4zM18 9a4 4 0 0 1 0 6"),
  mer: icon("M4 17l6-6 4 4 6-8M15 7h5v5"),
  orders: icon("M4 5h2l2 10h9l2-7H7M9 19.5h.01M16 19.5h.01"),
};

/** A daily series with nothing known in it, or nothing but zeros for a period whose total is zero or unknown, is no data: it is not drawn as a flat line at 0. */
function hasNoSeriesData(metric: { value: number | null; series: { current: { value: number | null }[] } | null }) {
  const known = (metric.series?.current ?? []).filter((p) => p.value !== null);
  if (known.length === 0) return true;
  return known.every((p) => p.value === 0) && (metric.value === null || metric.value === 0);
}

export function HomeOverview({ data, fmt, courier, live, compare, timeZone, link, products, regions, funnel, liveHome, adSpend, nextSteps, recommendations }: {
  data: HomeData; compare: boolean; fmt: (n: number) => string; courier: boolean; live: boolean; timeZone: string; link: (href: string) => string;
  products: ProductsData | null; regions: RegionsData | null; funnel: TrackingDetail["funnel"]["total"] | null; /** The parts real data reads for this layout. */ liveHome?: LiveHome; /** Cards Home reads itself, placed in this layout. */ adSpend?: ReactNode; nextSteps?: ReactNode; recommendations?: ReactNode;
}) {
  // Example figures do not follow the store's VAT rule, so it is said only beside real ones.
  const withoutVat = useStoreFlag(SALES_WITHOUT_TAX_FLAG) && Boolean(live);
  // With the Compare filter off, the same numbers show with no change and no previous layer.
  const m = compare ? data.metrics! : withoutComparison(data.metrics!);
  const against = useComparedTo();
  // Orders and MER come from a read that compares only with the period before.
  const wholeCompare = compare && against !== LAST_YEAR;
  const heroId = useId();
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
    { id: "rto", label: "Money at risk from returns", metric: live ? rtoMetric(liveHome?.overview) : m.rtoExposure ?? unavailable, format: fmt, courierOnly: true, money: true },
  ];
  const splitRows = heroBreakdown(netProfitFirst ? "netProfit" : "profit", m);
  const daily = data.daily;
  // Today is not over: if it has no sales yet, the sales line has a gap there instead of a drop to 0.
  const today = storeToday(timeZone);
  const salesValues = daily.map((d, i) => (i === daily.length - 1 && d.date === today && d.revenue === 0 ? null : d.revenue));
  const labels = daily.map((d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }));
  const longLabels = daily.map((d) => formatStoreDate(d.date, timeZone, { weekday: "short", month: "short", day: "numeric" }));

  const cashOpen = liveHome?.overview?.kpiSeries.cashMissing?.value ?? null;
  const channels = live ? liveHome?.channels : data.channels;
  const channelItems = channels ? [
    ...channels.items.map((c) => ({ key: c.key, label: c.label, value: c.orders, share: c.share, display: n0(c.orders) })),
    ...(channels.notAttributed > 0 ? [{ key: "not-attributed", label: "Not attributed", value: channels.notAttributed, share: null, display: n0(channels.notAttributed) }] : []),
  ] : [];
  const channelTotal = channelItems.reduce((s, c) => s + c.value, 0);

  return (
    <div className="mx-stack mx-home-new" data-testid="home-overview">
      <section aria-label="Key numbers" data-testid="home-kpis">
        <MetricGrid ariaLabel="Key numbers">
          <MetricCard icon={ICON.sales} comparison={compare} label="Net sales" metric={m.netRevenue ?? unavailable} format={fmt} note={courier ? undefined : "Delivery assumed: no courier connected"} money href={link("/app/money")} />
          <MetricCard icon={ICON.ads} comparison={compare} label="Ad spend" metric={m.adSpend ?? unavailable} format={fmt} shareLabel="net sales" money href={link("/app/ads")} />
          <MetricCard icon={ICON.mer} comparison={wholeCompare} label="MER" metric={m.blendedRoas ?? unavailable} format={x2} money unknownReason={m.adSpend && !isUnknown(m.adSpend) ? "Not worked out for this store yet" : "Needs ad spend"} />
          <MetricCard icon={ICON.orders} comparison={wholeCompare} label="Orders" metric={m.orders ?? unavailable} format={n0} href={link("/app/orders")} />
        </MetricGrid>
      </section>

      <section aria-labelledby={`${heroId}-hero`} data-testid="home-hero" className="mx-home-top" data-split={splitRows.length > 0 && moneyAllowed() ? "true" : undefined}>
        <h2 id={`${heroId}-hero`} className="mx-visually-hidden">Headline numbers</h2>
        <HeroTabStrip items={hero} param="hero" ariaLabel="Headline numbers" courierConnected={courier} variant="card">
          {(item) => (
            <div className="mx-home-hero-chart" data-testid="hero-panel" data-metric={item.id}>
              <div className="mx-home-hero-head">
                <span className="mx-perf-title">{item.label}</span>
                {isUnknown(item.metric) ? null : <span className="mx-metric-line"><strong className="mx-home-hero-big">{item.format(item.metric.value as number)}</strong><ChangeChip metric={item.metric} format={item.format} />{item.metric.share !== null ? <span className="mx-metric-sub" data-testid="hero-share">{pct1(item.metric.share)} of net sales</span> : null}</span>}
              </div>
              {isUnknown(item.metric) ? <EmptyState title="Unknown" description={item.id === "roas" ? "ROAS on delivered orders needs revenue counted on delivery and some ad spend." : item.id === "rto" ? "Some returned parcels have no amount yet, or none has finished in these dates, so the total is not known." : item.id === "cod" ? "Some collected parcels have no amount yet, or none was delivered in these dates, so the total is not known." : item.metric.sources.length || (m.netRevenue && !isUnknown(m.netRevenue)) ? "One or more costs are not known yet, so this cannot be worked out." : "Not enough data in this period."} />
                : !item.metric.series || hasNoSeriesData(item.metric) ? (m.orders?.value === 0
                    ? <EmptyState title="No orders in this range" description="Nothing was ordered on these dates. Older orders are not lost." action={<Link className="mx-card-link" href={link("/app/overview?days=90")} data-testid="widen-range">Show the last 90 days</Link>} />
                    : <EmptyState title="No data in this period" description="There are no daily figures to draw for these dates." />)
                : <CompareChart series={item.metric.series} format={item.format} height={300} ariaLabel={`${item.label}, by day, against ${against}`} />}
              {item.id === "profit" && data.adFreshness ? [data.adFreshness.note, ...data.adFreshness.warnings].filter(Boolean).map((text) => <p key={text} className="mx-note" style={{ margin: 0 }} data-testid="hero-ad-spend">{text}</p>) : null}
              {item.id === "roas" ? <Breakdown rows={heroBreakdown("roas", m)} format={fmt} formatOf={{ roasOnDelivered: x2 }} />
                : item.id === "per-order" ? <Breakdown rows={heroBreakdown("profitPerOrder", m)} format={fmt} formatOf={{ orders: n0 }} />
                : null}
              {item.id === "rto" && !isUnknown(item.metric) ? <p className="mx-note" style={{ margin: 0 }}>Cash on delivery on parcels that came back: shipped, and not collected.</p> : null}
              {item.id === "cod" && live && courier ? <p className="mx-note" style={{ margin: 0 }} data-testid="hero-cod-open">Not yet collected, on parcels still open: <strong>{cashOpen === null ? "Unknown" : fmt(cashOpen)}</strong></p> : null}
            </div>
          )}
        </HeroTabStrip>
        {splitRows.length > 0 && moneyAllowed() ? <div data-testid="money-split"><MoneySplit rows={splitRows} format={fmt} currency={data.currency ?? "EGP"} /></div> : null}
      </section>

      <WhyMoved why={data.why} />

      <div className="mx-home-trio">
        <div data-testid="home-channels">
          <Card title="Orders by channel">
            {channelItems.length > 0 ? (
              <GaugeCard items={channelItems} ariaLabel={`Orders by channel, ${n0(channelTotal)} in all`} formatValue={n0} />
            ) : live && channels === undefined ? <LoadingState lines={2} compact /> : <EmptyState title="No channel data yet" description="Orders by channel come from your storefront tracking." action={<Link className="mx-card-link" href={link("/app/tracking?tab=attribution")}>Open Tracking</Link>} />}
            {live && liveHome?.channels?.sales.length && moneyAllowed() ? (
              <ul className="mx-plain mx-home-chansales" aria-label="Sales by channel" data-testid="home-channel-sales">
                {liveHome.channels.sales.map((s) => <li key={s.key}><span>{s.label}</span> <strong>{fmt(s.amount)}</strong></li>)}
              </ul>
            ) : null}
          </Card>
        </div>
        {nextSteps}
      </div>

      <section aria-label="More key numbers" data-testid="home-kpis-more">
        <MetricGrid ariaLabel="More key numbers">
          <MetricCard comparison={compare} label="Average order value" metric={m.aov ?? unavailable} format={fmt} money note={withoutVat ? ORDER_VALUE_NOTE : undefined} />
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
          {adSpend}
        </div>
        <div className="mx-grid mx-grid-2">
        <TabbedCard
          title="Products, returns and funnel"
          param="more"
          tabs={[
            { id: "products", label: "Top products", content: live ? <LivePart part={liveHome?.topProducts} title="Could not load the top products">{(list) => list.length ? (
              <RankedList ariaLabel="Top products by net revenue" topN={4} format={fmt} items={list.map((p) => ({ key: String(p.rank), name: p.title, label: p.title, metric: plainMetric(p.revenue), detail: p.why }))} />
            ) : <p className="mx-note" style={{ margin: 0 }}>No product sales in these dates.</p>}</LivePart> : products ? (
              <RankedList
                ariaLabel="Top products by net revenue"
                topN={4}
                format={fmt}
                items={[...products.items].filter((p) => p.netRevenue.kind !== "unknown").sort((a, b) => ((b.netRevenue as { value: number }).value ?? 0) - ((a.netRevenue as { value: number }).value ?? 0)).map((p) => ({ key: p.id, name: p.title, label: p.title, metric: plainMetric((p.netRevenue as { value: number }).value) }))}
              />
            ) : <EmptyState title="Open Products" description="Top products are on the Products screen." action={<Link className="mx-card-link" href={link("/app/business?tab=products")}>Open Products</Link>} /> },
            { id: "cities", label: "Return rate by city", content: courier && live ? <LivePart part={liveHome?.overview} title="Could not load returns by city">{(o) => o.rtoByCity?.state !== "AVAILABLE" ? <EmptyState title="Could not load returns by city" description="Open Delivery to try again." /> : o.rtoByCity.rows.length ? (
              <RankedList ariaLabel="Return rate by city" topN={4} format={pct1} items={o.rtoByCity.rows.map((r) => ({ key: r.area, name: r.area, label: r.area, metric: plainMetric(r.returnRate, "down"), detail: `${n0(r.returned)} of ${n0(r.parcels)} parcels` }))} />
            ) : <p className="mx-note" style={{ margin: 0 }}>No city has enough finished parcels to judge yet.</p>}</LivePart> : courier && regions ? (
              <RankedList
                ariaLabel="Refusal rate by city"
                topN={4}
                format={pct1}
                items={regions.items.filter((r) => r.refusalRate.kind !== "unknown" && "value" in r.refusalRate).map((r) => ({ key: r.region, name: r.region, label: r.region, metric: plainMetric((((r.refusalRate as { value: number }).value) ?? 0) * 100, "down") })).sort((a, b) => (b.metric.value ?? 0) - (a.metric.value ?? 0))}
              />
            ) : courier ? <LoadingState lines={2} compact /> : <p style={{ margin: 0 }}><Link className="mx-connect-courier" href={link("/app/integrations")}>Connect a courier to see this</Link></p> },
            { id: "funnel", label: "Store funnel", content: live ? <LivePart part={liveHome?.funnel} title="Could not load the store funnel">{(f) => <MiniFunnel funnel={f} />}</LivePart> : funnel ? <MiniFunnel funnel={funnel} /> : <EmptyState title="Open Tracking" description="The store funnel is on the Tracking screen." action={<Link className="mx-card-link" href={link("/app/tracking?tab=funnel")}>Open Tracking</Link>} /> },
          ]}
        />
          {recommendations}
        </div>
      </section>

      <CollapsibleSection id="home-sales-detail" index={3} title="Sales detail" defaultOpen>
        <div className="mx-grid mx-grid-2" data-testid="home-sales-detail">
          <Card title="Total sales, this period against the previous" money>
            {m.netRevenue?.series ? <CompareChart series={m.netRevenue.series} format={fmt} ariaLabel={`Net sales by day against ${against}`} /> : <p className="mx-note" style={{ margin: 0 }}>No daily figures for this number.</p>}
          </Card>
          <Card title="Gross to net sales" money>
            <Breakdown rows={grossToNetRows(m, withoutVat && !m.taxInPrices)} format={fmt} />
            {withoutVat && !m.taxInPrices ? <p className="mx-note" data-testid="home-vat-note">VAT is taken out of net sales.</p> : null}
          </Card>
        </div>
      </CollapsibleSection>
    </div>
  );
}
