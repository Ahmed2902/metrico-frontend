"use client";

import type { ReactNode } from "react";
import { Card, ChannelChip, DataTable, EmptyState } from "@/shared/design-system";
import { ChangeChip, CompareChart, FilterChips, MetricCard, MetricGrid, TabbedCard, isUnknown, useUrlChoice, type Metric } from "@/shared/design-system/kit";
import type { AdsBoard, AdsPlatformKey, Channel } from "@/modules/demo-data/types";
import { egp, egp2 } from "@/shared/lib/display-currency";

const x2 = (n: number) => `${n.toFixed(2)}x`;
const pct2 = (n: number) => `${Number(n.toFixed(2))}%`;
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const n1 = (n: number) => Number(n.toFixed(1)).toLocaleString("en-US");
const NOT_REPORTED = "Not reported by this platform";
const PLATFORMS: { id: AdsPlatformKey; label: string }[] = [{ id: "all", label: "All platforms" }, { id: "meta", label: "Meta" }, { id: "tiktok", label: "TikTok" }, { id: "google", label: "Google Ads" }];
const LABEL: Record<Channel, string> = { meta: "Meta", tiktok: "TikTok", google: "Google Ads" };

/** A number as text, or why there is none. A field the platform does not report says so; it is never 0. */
const cell = (m: Metric, f: (n: number) => string) => (isUnknown(m) ? <span className="mx-unknown" data-value-state="unknown" title={NOT_REPORTED}>Not reported</span> : <span>{f(m.value as number)} <ChangeChip metric={m} format={f} /></span>);

/* Ads, top (AHM-319): platform tabs, then ROAS with what moved it, driver tiles (four, two behind Show more), the by-platform table and one tabbed card for the drill-downs.
   The whole screen reads one view per platform tab. Platform-reported numbers stay apart from Shopify numbers. */
export function AdsPerformance({ board, moved, fatigueLabel = "Ads above the fatigue line" }: {
  /** Real data has a view only for the platforms that are connected, and a tab only for those. */ board: Partial<AdsBoard> & Pick<AdsBoard, "all">;
  /** Real data: what moved ROAS for the chosen platform, beside the ROAS. */ moved?: (platform: AdsPlatformKey) => ReactNode;
  fatigueLabel?: string;
}) {
  const platforms = PLATFORMS.filter((p) => board[p.id]);
  const [platform, setPlatform] = useUrlChoice("platform", platforms.map((p) => p.id), "all");
  const v = board[platform as AdsPlatformKey] ?? board.all;
  const beside = moved?.(platform as AdsPlatformKey) ?? null;
  return (
    <div className="mx-stack" data-testid="ads-board" data-platform={platform}>
      <FilterChips ariaLabel="Platform" value={platform} onChange={setPlatform} chips={platforms.map((p) => ({ id: p.id, label: p.label, count: null }))} />

      <div className={v.drivers || beside ? "mx-grid mx-grid-2" : "mx-stack"} data-testid="ads-hero">
        <Card title="ROAS reported by the platform" money>
          <div className="mx-costs-head" data-testid="ads-roas">
            <strong className="mx-costs-value">{isUnknown(v.roas) ? "Unknown" : x2(v.roas.value as number)}</strong>
            <ChangeChip metric={v.roas} format={x2} showEmpty />
            {!isUnknown(v.roas) && v.roas.previous !== null ? <span className="mx-note">was {x2(v.roas.previous)}</span> : null}
          </div>
          {v.roas.series ? <CompareChart series={v.roas.series} format={x2} height={140} mode="line" ariaLabel="Platform-reported ROAS by day against the previous period" /> : null}
          {v.roasDelivered ? (
            <p className="mx-note" style={{ margin: "var(--mx-space-2) 0 0" }} data-testid="ads-roas-delivered">
              ROAS on delivered orders (Shopify, apart from the platform number): <strong>{isUnknown(v.roasDelivered) ? "Unknown" : x2(v.roasDelivered.value as number)}</strong> <ChangeChip metric={v.roasDelivered} format={x2} />
            </p>
          ) : platform === "all" ? <p className="mx-note" style={{ margin: "var(--mx-space-2) 0 0" }} data-testid="ads-roas-delivered">ROAS on delivered orders needs a courier.</p> : null}
        </Card>
        {v.drivers ? (
          <Card title="What moved ROAS">
            <ul className="mx-plain" data-testid="ads-drivers">
              {v.drivers.map((d) => <li key={d.key}>{d.label}: {isUnknown(d.contribution) ? "Unknown" : `${d.contribution.value}`}</li>)}
            </ul>
          </Card>
        ) : beside}
      </div>

      <MetricGrid ariaLabel="Ad driver numbers" max={4}>
        <MetricCard comparison label="Ad cost per sale" metric={v.tiles.costPerSale} format={egp2} money unknownReason={NOT_REPORTED} />
        <MetricCard comparison label="CPM (cost per 1,000 views)" metric={v.tiles.cpm} format={egp2} money unknownReason={NOT_REPORTED} />
        <MetricCard comparison label="Click rate" metric={v.tiles.clickRate} format={pct2} unknownReason={NOT_REPORTED} />
        <MetricCard comparison label="Click to purchase" metric={v.tiles.clickToPurchase} format={pct2} unknownReason={NOT_REPORTED} />
        <MetricCard comparison label="Cost per click" metric={v.tiles.costPerClick} format={egp2} money unknownReason={NOT_REPORTED} />
        <MetricCard comparison label="Order value reported by the platform" metric={v.tiles.orderValue} format={egp} money unknownReason={NOT_REPORTED} />
      </MetricGrid>

      <Card title="By platform" padded={false} money>
        <DataTable
          caption="Ads by platform"
          rows={v.platforms}
          rowKey={(r) => r.channel}
          columns={[
            { key: "p", header: "Platform", render: (r) => <ChannelChip channel={r.channel}>{LABEL[r.channel]}</ChannelChip> },
            { key: "s", header: "Spend", align: "end", render: (r) => cell(r.spend, egp) },
            { key: "r", header: "ROAS", align: "end", render: (r) => cell(r.roas, x2) },
            { key: "c", header: "Cost per sale", align: "end", render: (r) => cell(r.costPerSale, egp2) },
            { key: "t", header: "Click to purchase", align: "end", render: (r) => cell(r.clickToPurchase, pct2) },
            { key: "o", header: "Order value", align: "end", render: (r) => cell(r.orderValue, egp) },
          ]}
        />
      </Card>

      <TabbedCard
        title="Behind each driver"
        param="driver"
        tabs={[
          { id: "cpm", label: "CPM", content: <div className="mx-tabbed-pad" data-testid="ads-drill-cpm"><EmptyState title="Spend by objective" description={`${NOT_REPORTED}. Metrico does not read the campaign objective yet.`} /></div> },
          {
            id: "click-rate", label: "Click rate",
            content: (
              <div className="mx-tabbed-pad mx-grid mx-grid-2" data-testid="ads-drill-click-rate">
                <MetricCard comparison={false} label="Frequency" metric={v.drill.frequency} format={n1} unknownReason={NOT_REPORTED} />
                <MetricCard comparison={false} label={fatigueLabel} metric={v.drill.adsAboveFatigue} format={n0} unknownReason={NOT_REPORTED} />
              </div>
            ),
          },
          {
            id: "click-to-purchase", label: "Click to purchase",
            content: (
              <ol className="mx-ranked-list mx-tabbed-pad" data-testid="ads-drill-steps" aria-label="Steps from click to purchase">
                {v.drill.steps.map((s) => (
                  <li key={s.key} data-step={s.key} data-reported={!isUnknown(s.value) || undefined}>
                    <span className="mx-ranked-top"><span className="mx-ranked-label">{s.label}</span><span className="mx-ranked-value">{isUnknown(s.value) ? <span className="mx-unknown" data-value-state="unknown">{NOT_REPORTED}</span> : <>{n0(s.value.value as number)} <ChangeChip metric={s.value} format={n0} /></>}</span></span>
                  </li>
                ))}
              </ol>
            ),
          },
          {
            id: "order-value", label: "Order value",
            content: (
              <div className="mx-tabbed-pad mx-grid mx-grid-3" data-testid="ads-drill-order-value">
                <MetricCard comparison label="Units per order" metric={v.drill.unitsPerOrder} format={n1} unknownReason={NOT_REPORTED} />
                <MetricCard comparison label="Average price" metric={v.drill.averagePrice} format={egp} money unknownReason={NOT_REPORTED} />
                <MetricCard comparison label="Average discount" metric={v.drill.averageDiscount} format={egp} money unknownReason={NOT_REPORTED} />
              </div>
            ),
          },
        ]}
      />
      <p className="mx-note" style={{ margin: 0 }}>Platform numbers are what each platform says. Units, price and discount come from Shopify orders credited to the platform, and are shown apart.</p>
    </div>
  );
}
