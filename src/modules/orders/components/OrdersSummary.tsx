"use client";

import type { ReactNode } from "react";
import { BarList, Card, ChannelMark, KpiTile, LoadingState, type ValueState } from "@/shared/design-system";
import { GaugeCard, LineIcon, type LineIconName } from "@/shared/design-system/kit";
import "./orders-summary.css";

/* The top of Orders: four key numbers, then order status, payment method and where the orders came from. Sample and real data both render through this.
   A part that is still loading, could not be read or has nothing in it says so; none of them is drawn as 0. */

export type SummaryPart = { key: string; label: string; value: number };
/** null while it loads, an error, or the parts. */
export type SummaryRead = SummaryPart[] | { error: string } | null;
export type OrdersKpi = { label: string; icon: LineIconName; state: ValueState; format?: (n: number) => string; hint?: string };

const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const STATUS_COLOR: Record<string, string> = { fulfilled: "var(--mx-chart-3)", unfulfilled: "var(--mx-chart-2)", "partially fulfilled": "var(--mx-chart-1)", cancelled: "var(--mx-text-muted)", refunded: "var(--mx-chart-4)", other: "var(--mx-chart-6)", unknown: "var(--mx-border-strong)" };
const channelOf = (label: string) => (/meta|facebook|instagram/i.test(label) ? "meta" : /tiktok/i.test(label) ? "tiktok" : /google/i.test(label) ? "google" : null);
const CHANNEL_COLOR = { meta: "var(--mx-chart-1)", tiktok: "var(--mx-chart-4)", google: "var(--mx-chart-2)" };

function Read({ read, empty, children }: { read: SummaryRead; empty: string; children: (parts: SummaryPart[]) => ReactNode }) {
  if (read === null) return <LoadingState lines={3} compact />;
  if ("error" in read) return <p className="mx-note" role="status" style={{ margin: 0 }}>{read.error}</p>;
  return read.some((p) => p.value > 0) ? <>{children(read.filter((p) => p.value > 0))}</> : <p className="mx-note" style={{ margin: 0 }}>{empty}</p>;
}

export function OrdersSummary({ kpis, statuses, statusNote, orders, payments, sources, sourceNote }: { kpis: OrdersKpi[]; statuses: SummaryRead; statusNote?: string; /** All orders of the period, in the middle of the status chart. */ orders: number | null; payments: SummaryRead; sources: SummaryRead; sourceNote?: string }) {
  return (
    <div className="mx-stack" data-testid="orders-summary">
      <section aria-label="Key numbers" className="mx-kpis4" data-testid="orders-kpis">
        {kpis.map((k) => <KpiTile key={k.label} icon={<LineIcon name={k.icon} />} label={k.label} state={k.state} format={k.format} hint={k.hint} />)}
      </section>
      <div className="mx-orders-trio">
        <Card title="Order status">
          <Read read={statuses} empty="No orders in these dates.">
            {(parts) => (
              <GaugeCard
                ariaLabel={`Share of orders by fulfilment stage: ${parts.map((p) => `${p.label} ${p.value}`).join(", ")}`}
                centerValue={orders === null ? "" : n0(orders)} centerLabel="orders" formatValue={n0}
                items={parts.map((p) => ({ key: p.key, label: p.label, value: p.value, share: orders ? (p.value / orders) * 100 : null, display: n0(p.value), color: STATUS_COLOR[p.key] }))}
              />
            )}
          </Read>
          {statusNote ? <p className="mx-note" style={{ margin: "10px 0 0" }} data-testid="orders-status-note">{statusNote}</p> : null}
        </Card>
        <Card title="Payment method">
          <Read read={payments} empty="No payment method is known for these dates.">
            {(parts) => { const total = parts.reduce((t, p) => t + p.value, 0); return <BarList ariaLabel="Share of orders by how customers paid" items={parts.map((p, i) => ({ key: p.key, label: p.label, value: p.value, display: `${n0(p.value)} · ${Math.round((p.value / total) * 100)}%`, color: ["var(--mx-chart-1)", "var(--mx-chart-2)", "var(--mx-chart-5)", "var(--mx-chart-4)"][i % 4]! }))} />; }}
          </Read>
        </Card>
        <Card title="Where orders came from">
          <Read read={sources} empty="No order has a known source yet. Sources come from your storefront tracking.">
            {(parts) => <BarList ariaLabel="Share of orders by where they came from" items={parts.map((p) => { const ch = channelOf(p.label); return { key: p.key, label: p.label, value: p.value, display: n0(p.value), color: ch ? CHANNEL_COLOR[ch] : "var(--mx-text-muted)", leading: ch ? <ChannelMark channel={ch} size={22} /> : undefined }; })} />}
          </Read>
          {sourceNote ? <p className="mx-note" style={{ margin: "10px 0 0" }}>{sourceNote}</p> : null}
        </Card>
      </div>
    </div>
  );
}
