"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, DataTable, EmptyState, LoadingState, UnknownValue } from "@/shared/design-system";
import { guardMoney } from "@/shared/lib/money-access";
import { getAdsOverview, type AdsChannel, type AdsOverview } from "../ads-read.api";

const n0 = (n: number | null) => (n === null ? null : Math.round(n).toLocaleString("en-US"));
const pct = (n: number | null) => (n === null ? null : `${Number(n.toFixed(1))}%`);
const unknown = <UnknownValue />;

/* What the platform says, what Shopify says and what the courier delivered, side by side per channel (AHM-290). They are different measures and are never added. Without a courier the
   delivered column says so instead of showing a number. */
export function PlatformVsStoreCard({ channels, currency }: { channels: AdsChannel[]; currency: string }) {
  const rows = channels.filter((c) => c.connected && c.comparison);
  if (rows.length === 0) return null;
  const money = guardMoney((n: number) => `${currency} ${Math.round(n).toLocaleString("en-US")}`);
  const cell = (orders: number | null, revenue: number | null) => (orders === null && revenue === null ? unknown : <span>{n0(orders) ?? <UnknownValue />} orders{revenue !== null ? <span className="mx-note"> · {money(revenue)}</span> : null}</span>);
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

/* The same three numbers on Home, as one short row per channel (AHM-290). It reads the Ads overview, so it agrees with the Ads screen for the same dates. */
export function PlatformVsStoreHome({ storeId, from, to }: { storeId: string; from: string; to: string }) {
  const [data, setData] = useState<AdsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getAdsOverview(storeId, { from, to }).then((d) => { if (!cancelled) setData(d); }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load."); });
    return () => { cancelled = true; };
  }, [storeId, from, to]);
  const rows = data?.channels.filter((c) => c.connected && c.comparison) ?? [];
  if (data && rows.length === 0) return null;
  const money = guardMoney((n: number) => `${data?.currency ?? ""} ${Math.round(n).toLocaleString("en-US")}`);
  const amount = (n: number | null) => (n === null ? unknown : <strong>{money(n)}</strong>);
  return (
    <Card title="Ad platforms against your store" money actions={<Link className="mx-card-link" href="/app/ads">Open Ads</Link>}>
      <div data-testid="platform-vs-store-home">
        {error ? <EmptyState title="Could not load this" description={error} /> : !data ? <LoadingState lines={2} compact /> : (
          <ul className="mx-plain mx-pvs-home" aria-label="Sales by channel: what the platform says, what Shopify credits and what was delivered">
            {rows.map(({ provider, displayLabel, comparison }) => {
              const over = comparison!.platformOverStorePercent.revenue;
              return (
                <li key={provider} data-provider={provider}>
                  <strong>{displayLabel}</strong>
                  <span className="mx-note">{comparison!.platform.revenue === null && comparison!.store.revenue === null ? "No results in these dates." : <>Platform says {amount(comparison!.platform.revenue)} · Shopify credits {amount(comparison!.store.revenue)} · Delivered {comparison!.delivered.state === "NO_COURIER" ? (comparison!.delivered.message ?? "Connect a courier to see this.") : amount(comparison!.delivered.revenue)}</>}</span>
                  {over !== null ? <span className="mx-note" data-testid={`home-over-${provider}`}> The platform counts {pct(Math.abs(over))} {over >= 0 ? "more" : "less"} than your store.</span> : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
