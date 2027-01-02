"use client";

import type { ReactNode } from "react";
import { BarList, Card, ChannelChip, DataTable, EmptyState, UnknownValue } from "@/shared/design-system";
import { daysBetween, ChangeChip, ComboChart, FilterChips, MetricCard, MetricGrid, TabbedCard, isUnknown, useUrlChoice, type Metric } from "@/shared/design-system/kit";
import type { AdsBoard, AdsBoardView, AdsPlatformKey, Channel } from "@/modules/demo-data/types";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { egp, egp2 } from "@/shared/lib/display-currency";

const x2 = (n: number) => `${n.toFixed(2)}×`;
const pct2 = (n: number) => `${Number(n.toFixed(2))}%`;
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const n1 = (n: number) => Number(n.toFixed(1)).toLocaleString("en-US");
const NOT_REPORTED = "Not reported by this platform";
const PLATFORMS: { id: AdsPlatformKey; label: string }[] = [{ id: "all", label: "All platforms" }, { id: "meta", label: "Meta" }, { id: "tiktok", label: "TikTok" }, { id: "google", label: "Google Ads" }];
const LABEL: Record<Channel, string> = { meta: "Meta", tiktok: "TikTok", google: "Google Ads" };

/** A number as text, or why there is none. A field the platform does not report says so; it is never 0. */
const cell = (m: Metric, f: (n: number) => string) => (isUnknown(m) ? <span className="mx-unknown" data-value-state="unknown" title={NOT_REPORTED}>Not reported</span> : <span>{f(m.value as number)} <ChangeChip metric={m} format={f} /></span>);

/* Ads, top: ad spend and the platform's ROAS in one chart with the platform switch, beside spend by channel; driver tiles; the campaigns table; then what moved ROAS, the by-platform table and the drill-downs.
   The whole screen reads one view per platform tab. Platform-reported numbers stay apart from Shopify numbers. */
export function AdsPerformance({ board, channels, manager, quiet = false, fatigueLabel = "Ads above the fatigue line" }: {
  /** Real data has a view only for the platforms that are connected, and a tab only for those. */ board: Partial<AdsBoard> & Pick<AdsBoard, "all">;
  /** Spend by channel, drawn beside the chart. */ channels?: ReactNode;
  /** The campaigns and ads table, drawn under the driver tiles. */ manager?: ReactNode;
  fatigueLabel?: string;
  /** No connected platform has a campaign: the page says so once, so nothing here is called "not reported". */ quiet?: boolean;
}) {
  const platforms = PLATFORMS.filter((p) => board[p.id]);
  const [platform, setPlatform] = useUrlChoice("platform", platforms.map((p) => p.id), "all");
  const v = board[platform as AdsPlatformKey] ?? board.all;
  const { filters } = useSharedFilters(), blank = daysBetween(filters.from, filters.to).map((date) => ({ date, value: null }));
  const why = quiet ? undefined : NOT_REPORTED, show: typeof cell = (m, f) => (quiet && isUnknown(m) ? <UnknownValue /> : cell(m, f));
  const roasNow = isUnknown(v.roas) ? <UnknownValue /> : x2(v.roas.value as number);
  return (
    <div className="mx-stack" data-testid="ads-performance">
    <div className="mx-stack" data-testid="ads-board" data-platform={platform}>
      <div className="mx-ads-top" data-testid="ads-hero">
        <Card money>
          <div className="mx-ads-chart">
            <div className="mx-ads-head">
              <div>
                <h2 className="mx-perf-title">Ad spend and ROAS</h2>
                <span className="mx-metric-line" data-testid="ads-spend">{v.spend && !isUnknown(v.spend) ? <><strong className="mx-ads-big">{egp(v.spend.value as number)}</strong><ChangeChip metric={v.spend} format={egp} /></> : <strong className="mx-ads-big"><UnknownValue /></strong>}</span>
              </div>
              <FilterChips ariaLabel="Platform" value={platform} onChange={setPlatform} chips={platforms.map((p) => ({ id: p.id, label: p.label, count: null }))} />
            </div>
            <ComboChart
              bars={quiet ? blank : v.spend?.series?.current ?? blank} line={quiet ? [] : v.roas.series?.current ?? []} linePrevious={quiet ? [] : v.roas.series?.previous ?? []}
              barLabel="Ad spend" lineLabel="ROAS" formatBar={egp} formatLine={x2} ariaLabel="Ad spend and platform-reported ROAS by day" height={320}
              emptyText={quiet ? "No ad spend yet. The graph fills in once a campaign spends." : "There are no daily ad figures for these dates."}
            />
            <dl className="mx-tiles">
              <div data-testid="ads-roas"><dt>ROAS reported by the platform</dt><dd><span className="mx-metric-line"><span>{roasNow}</span><ChangeChip metric={v.roas} format={x2} showEmpty />{!isUnknown(v.roas) && v.roas.previous !== null ? <span className="mx-note">was {x2(v.roas.previous)}</span> : null}</span></dd></div>
              {v.roasDelivered ? <div data-testid="ads-roas-delivered"><dt>ROAS on delivered orders (Shopify, apart from the platform number)</dt><dd><span className="mx-metric-line"><span>{isUnknown(v.roasDelivered) ? <UnknownValue /> : x2(v.roasDelivered.value as number)}</span><ChangeChip metric={v.roasDelivered} format={x2} /></span></dd></div>
                : platform === "all" ? <div data-testid="ads-roas-delivered"><dt>ROAS on delivered orders</dt><dd className="mx-tiles-soft">This needs a courier.</dd></div> : null}
            </dl>
          </div>
        </Card>
        {channels}
      </div>

      <MetricGrid ariaLabel="Ad driver numbers" max={4}>
        <MetricCard comparison label="Ad cost per sale" metric={v.tiles.costPerSale} format={egp2} money unknownReason={why} />
        <MetricCard comparison label="CPM (cost per 1,000 views)" metric={v.tiles.cpm} format={egp2} money unknownReason={why} />
        <MetricCard comparison label="Click rate" metric={v.tiles.clickRate} format={pct2} unknownReason={why} />
        <MetricCard comparison label="Click to purchase" metric={v.tiles.clickToPurchase} format={pct2} unknownReason={why} />
        <MetricCard comparison label="Cost per click" metric={v.tiles.costPerClick} format={egp2} money unknownReason={why} />
        <MetricCard comparison label="Order value reported by the platform" metric={v.tiles.orderValue} format={egp} money unknownReason={why} />
      </MetricGrid>
    </div>
    {manager}
    <div className="mx-stack" data-testid="ads-board-detail">
      {v.drivers ? (
        <Card title="What moved ROAS">
          <ul className="mx-plain" data-testid="ads-drivers">
            {v.drivers.map((d) => <li key={d.key}>{d.label}: {isUnknown(d.contribution) ? <UnknownValue /> : `${d.contribution.value}`}</li>)}
          </ul>
        </Card>
      ) : null}

      <Card title="By platform" padded={false} money>
        <DataTable
          caption="Ads by platform"
          rows={v.platforms}
          rowKey={(r) => r.channel}
          columns={[
            { key: "p", header: "Platform", render: (r) => <ChannelChip channel={r.channel}>{LABEL[r.channel]}</ChannelChip> },
            { key: "s", header: "Spend", align: "end", render: (r) => show(r.spend, egp) },
            { key: "r", header: "ROAS", align: "end", render: (r) => show(r.roas, x2) },
            { key: "c", header: "Cost per sale", align: "end", render: (r) => show(r.costPerSale, egp2) },
            { key: "t", header: "Click to purchase", align: "end", render: (r) => show(r.clickToPurchase, pct2) },
            { key: "o", header: "Order value", align: "end", render: (r) => show(r.orderValue, egp) },
          ]}
        />
      </Card>

      <TabbedCard
        title="Behind each driver"
        param="driver"
        tabs={[
          { id: "cpm", label: "CPM", content: <div className="mx-tabbed-pad" data-testid="ads-drill-cpm"><ByObjective list={v.drill.objectives} /></div> },
          {
            id: "click-rate", label: "Click rate",
            content: (
              <div className="mx-tabbed-pad mx-grid mx-grid-2" data-testid="ads-drill-click-rate">
                <MetricCard comparison={false} label="Frequency" metric={v.drill.frequency} format={n1} unknownReason={why} />
                <MetricCard comparison={false} label={fatigueLabel} metric={v.drill.adsAboveFatigue} format={n0} unknownReason={why} />
              </div>
            ),
          },
          {
            id: "click-to-purchase", label: "Click to purchase",
            content: (
              <ol className="mx-ranked-list mx-tabbed-pad" data-testid="ads-drill-steps" aria-label="Steps from click to purchase">
                {v.drill.steps.map((s) => (
                  <li key={s.key} data-step={s.key} data-reported={!isUnknown(s.value) || undefined}>
                    <span className="mx-ranked-top"><span className="mx-ranked-label">{s.label}</span><span className="mx-ranked-value">{isUnknown(s.value) ? (quiet ? <UnknownValue /> : <span className="mx-unknown" data-value-state="unknown">{NOT_REPORTED}</span>) : <>{n0(s.value.value as number)} <ChangeChip metric={s.value} format={n0} /></>}</span></span>
                  </li>
                ))}
              </ol>
            ),
          },
          {
            id: "order-value", label: "Order value",
            content: (
              <div className="mx-tabbed-pad mx-grid mx-grid-3" data-testid="ads-drill-order-value">
                <MetricCard comparison label="Units per order" metric={v.drill.unitsPerOrder} format={n1} unknownReason={why} />
                <MetricCard comparison label="Average price" metric={v.drill.averagePrice} format={egp} money unknownReason={why} />
                <MetricCard comparison label="Average discount" metric={v.drill.averageDiscount} format={egp} money unknownReason={why} />
              </div>
            ),
          },
        ]}
      />
      <p className="mx-note" style={{ margin: 0 }}>Platform numbers are what each platform says. Units, price and discount come from Shopify orders credited to the platform, and are shown apart.</p>
    </div>
    </div>
  );
}

/** What each kind of campaign costs per 1,000 views, largest spend first, as the server orders it. */
function ByObjective({ list }: { list: AdsBoardView["drill"]["objectives"] }) {
  if (!list) return <EmptyState title="Spend by objective" description={`${NOT_REPORTED}. Metrico does not read the campaign objective yet.`} />;
  if (list.length === 0) return <EmptyState title="Spend by objective" description="No campaign spent money on these dates." />;
  return <BarList ariaLabel="Spend by campaign objective" items={list.map((o) => ({
    key: o.label, label: o.label, value: Math.max(0, o.spend.value ?? o.spend.knownValue ?? 0), display: isUnknown(o.spend) ? <UnknownValue /> : egp(o.spend.value as number),
    sub: isUnknown(o.cpm) ? "CPM not known" : `CPM ${egp2(o.cpm.value as number)}`,
  }))} />;
}
