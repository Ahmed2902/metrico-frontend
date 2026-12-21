"use client";

import { BarList, Card } from "@/shared/design-system";
import type { CustomerSegments } from "../customers.api";
import { money } from "../customers.model";

/* Who buys how often, and who to win back. Counts and totals only: nobody is named or listed. A revenue the server could not add up is Unknown, and orders whose revenue is not known are
   said out loud instead of being counted as 0. */
const LABEL: Record<CustomerSegments["segments"][number]["key"], { label: string; help: string }> = {
  ONE_TIME: { label: "One-time", help: "Ordered once" },
  REPEAT: { label: "Repeat", help: "Ordered twice or three times" },
  LOYAL: { label: "Loyal", help: "Ordered four times or more" },
};
const COLOR = { ONE_TIME: "var(--mx-chart-4)", REPEAT: "var(--mx-chart-1)", LOYAL: "var(--mx-chart-2)" } as const;
const unknown = <span className="mx-unknown" data-value-state="unknown">Unknown</span>;
const n0 = (n: number) => n.toLocaleString("en-US");

export function SegmentsCards({ segments, currency }: { segments: CustomerSegments; currency: string }) {
  const { winBack } = segments;
  return (
    <div className="mx-grid mx-grid-2" data-testid="customer-segments">
      <Card title="Who buys how often">
        <BarList
          ariaLabel="Customers by how often they buy"
          items={segments.segments.map((s) => ({
            key: s.key,
            label: <span title={LABEL[s.key].help}>{LABEL[s.key].label}</span>,
            value: s.sharePct ?? 0,
            color: COLOR[s.key],
            display: s.sharePct === null ? unknown : `${Number(s.sharePct.toFixed(1))}% · ${n0(s.customers)} customers`,
            sub: (
              <span data-testid={`segment-${s.key}`}>
                {n0(s.orders)} orders · {s.revenue === null ? unknown : money(s.revenue, currency)}
                {s.ordersWithUnknownRevenue > 0 ? <span className="mx-note" data-testid={`segment-unknown-${s.key}`}> · plus {n0(s.ordersWithUnknownRevenue)} {s.ordersWithUnknownRevenue === 1 ? "order" : "orders"} with unknown revenue</span> : null}
              </span>
            ),
          }))}
        />
        <p className="mx-note" style={{ margin: "var(--mx-space-3) 0 0" }}>{n0(segments.customers)} customers in total.</p>
      </Card>
      <Card title="Win back">
        <div className="mx-stack" data-testid="win-back">
          <div className="mx-rep-tiles" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--mx-space-3)" }}>
            <div className="mx-rep-tile" data-testid="win-back-at-risk"><span className="mx-rep-tile-label">At risk</span><strong className="mx-rep-tile-value">{winBack.atRisk === null ? unknown : n0(winBack.atRisk)}</strong></div>
            <div className="mx-rep-tile" data-testid="win-back-lapsed"><span className="mx-rep-tile-label">Lapsed</span><strong className="mx-rep-tile-value">{winBack.lapsed === null ? unknown : n0(winBack.lapsed)}</strong></div>
          </div>
          <p className="mx-note" style={{ margin: 0 }}>{winBack.note}</p>
          <p className="mx-note" style={{ margin: 0 }}>Counts only. Nobody is named or listed here.</p>
        </div>
      </Card>
    </div>
  );
}
