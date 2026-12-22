"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState, LoadingState } from "@/shared/design-system";
import { RankedList, TabbedCard } from "@/shared/design-system/kit";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getCancelled, type Cancelled, type FunnelLeaks } from "../funnel-leaks.api";

const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const pct = (n: number) => `${Number((n * (n <= 1 ? 100 : 1)).toFixed(1))}%`;

/* Where orders are lost and orders cancelled before shipping, on real data (AHM-307, AHM-308): one card of the funnel board, with a tab for each. */
export function LiveLostCard({ storeId, leaks, error, onRetry }: { storeId: string; leaks: FunnelLeaks | null; error: string | null; onRetry: () => void }) {
  const lost = !leaks ? <EmptyState title="Could not load where orders are lost" description={error ?? ""} action={<Button onClick={onRetry}>Try again</Button>} /> : (
    <div className="mx-stack" data-testid="funnel-lost">
      {leaks.leaks.length ? <p className="mx-note" style={{ margin: 0 }}>Orders lost at each step, estimated.</p> : null}
      {leaks.leaks.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No source has enough visits to judge yet.</p> : (
        <RankedList ariaLabel="Orders lost, biggest first" format={n0} topN={6} items={leaks.leaks.map((l) => ({
          key: `${l.source.key}-${l.step}`,
          name: `${l.source.label}: ${l.stepLabel}`,
          label: `${l.source.label}: ${l.stepLabel}`,
          metric: { value: l.ordersLost, knownValue: l.ordersLost, state: l.ordersLost === null ? "UNKNOWN" : "MEASURED", previous: l.ordersLost === null || l.ordersLostVsPrevious === null ? null : l.ordersLost - l.ordersLostVsPrevious, change: null, goodWhen: "down", series: null, share: null, sources: ["SHOPIFY"], coverage: null },
          detail: <span data-leak={`${l.source.key}-${l.step}`}>{l.rate === null ? "rate Unknown" : `${pct(l.rate)} of ${n0(l.visits)} visits`}{l.storeRate !== null ? `, store ${pct(l.storeRate)}` : ""}</span>,
        }))} />
      )}
      {leaks.hiddenForTooFewVisits > 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="leaks-hidden">{n0(leaks.hiddenForTooFewVisits)} {leaks.hiddenForTooFewVisits === 1 ? "source has" : "sources have"} too few visits to judge.</p> : null}
    </div>
  );
  return <TabbedCard title="Where you lose orders" param="loss" tabs={[
    { id: "lost", label: "Lost before ordering", content: <div className="mx-tabbed-pad">{lost}</div> },
    { id: "cancelled", label: "Cancelled before shipping", content: <div className="mx-tabbed-pad"><CancelledOrders storeId={storeId} /></div> },
  ]} />;
}

function CancelledOrders({ storeId }: { storeId: string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<Cancelled | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let stale = false;
    setData(null); setError(null);
    getCancelled(storeId, { from: filters.from, to: filters.to })
      .then((d) => { if (!stale) setData(d); })
      .catch((e: unknown) => { if (!stale) setError(e instanceof Error ? e.message : "Could not load."); });
    return () => { stale = true; };
  }, [storeId, filters.from, filters.to, n]);
  if (error) return <EmptyState title="Could not load cancelled orders" description={error} action={<Button onClick={() => setN((v) => v + 1)}>Try again</Button>} />;
  if (!data) return <LoadingState lines={2} compact />;
  const points = data.change?.points ?? null;
  return (
    <div className="mx-stack" data-testid="live-cancelled">
      <p style={{ margin: 0 }}>{n0(data.cancelled)} of {n0(data.orders)} orders were cancelled before shipping{data.cancelRate !== null ? <> (<strong>{pct(data.cancelRate)}</strong>{points !== null ? `, ${points >= 0 ? "▲" : "▼"} ${Math.abs(points)} pts` : ""})</> : null}.</p>
      <ul className="mx-plain" aria-label="Reasons orders were cancelled">
        {data.reasons.filter((r) => r.count > 0).map((r) => <li key={r.reason} data-reason={r.reason}><span>{r.label}</span> <strong>{n0(r.count)}</strong> <span className="mx-note">{r.sharePercent === null ? "" : `${Number(r.sharePercent.toFixed(1))}%`}{r.previousCount !== null ? `, was ${n0(r.previousCount)}` : ""}</span></li>)}
      </ul>
    </div>
  );
}
