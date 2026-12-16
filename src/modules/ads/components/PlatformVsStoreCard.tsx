"use client";

import { Card, DataTable } from "@/shared/design-system";
import { guardMoney } from "@/shared/lib/money-access";
import type { AdsChannel } from "../ads-read.api";

const n0 = (n: number | null) => (n === null ? null : Math.round(n).toLocaleString("en-US"));
const pct = (n: number | null) => (n === null ? null : `${Number(n.toFixed(1))}%`);
const unknown = <span className="mx-unknown" data-value-state="unknown">Unknown</span>;

/* What the platform says, what Shopify says and what the courier delivered, side by side per channel (AHM-290). They are different measures and are never added. Without a courier the
   delivered column says so instead of showing a number. */
export function PlatformVsStoreCard({ channels, currency }: { channels: AdsChannel[]; currency: string }) {
  const rows = channels.filter((c) => c.connected && c.comparison);
  if (rows.length === 0) return null;
  const money = guardMoney((n: number) => `${currency} ${Math.round(n).toLocaleString("en-US")}`);
  const cell = (orders: number | null, revenue: number | null) => (orders === null && revenue === null ? unknown : <span>{n0(orders) ?? "Unknown"} orders{revenue !== null ? <span className="mx-note"> · {money(revenue)}</span> : null}</span>);
  const note = rows.find((c) => c.comparison?.decisionsUse)?.comparison?.decisionsUse;
  return (
    <Card title="Platform, store and courier" padded={false} money>
      <div data-testid="platform-vs-store">
        <DataTable
          caption="What the platform, the store and the courier each count"
          rows={rows}
          rowKey={(c) => c.provider}
          columns={[
            { key: "p", header: "Channel", render: (c) => c.displayLabel },
            { key: "pl", header: "Platform says", render: (c) => cell(c.comparison!.platform.orders, c.comparison!.platform.revenue) },
            { key: "st", header: "Shopify credits", render: (c) => cell(c.comparison!.store.orders, c.comparison!.store.revenue) },
            { key: "de", header: "Delivered", render: (c) => (c.comparison!.delivered.state === "NO_COURIER" ? <span className="mx-note" data-testid={`no-courier-${c.provider}`}>{c.comparison!.delivered.message ?? "Connect a courier to see this."}</span> : cell(c.comparison!.delivered.orders, c.comparison!.delivered.revenue)) },
            { key: "ps", header: "Platform over store", align: "end", render: (c) => pct(c.comparison!.platformOverStorePercent.revenue) ?? unknown },
            { key: "sd", header: "Store over delivered", align: "end", render: (c) => (c.comparison!.delivered.state === "NO_COURIER" ? "—" : pct(c.comparison!.storeOverDeliveredPercent.revenue) ?? unknown) },
          ]}
        />
        {note ? <p className="mx-note mx-cohort-note" data-testid="decisions-use">{note}</p> : null}
      </div>
    </Card>
  );
}
