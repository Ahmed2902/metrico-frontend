"use client";

import { Fragment, useEffect, useState } from "react";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { guardMoney } from "@/shared/lib/money-access";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { TabbedCard } from "@/shared/design-system/kit";
import { getCancelled, getFunnelLeaks, type Cancelled, type ChannelRow, type FunnelLeaks, type StepCell } from "../funnel-leaks.api";

const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const pct = (n: number | null) => (n === null ? "Unknown" : `${Number((n * (n <= 1 ? 100 : 1)).toFixed(1))}%`);
const share = (c: StepCell) => (c.shareOfVisits === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : pct(c.shareOfVisits));

function useRead<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let cancelled = false;
    load().then((d) => { if (!cancelled) { setData(d); setError(null); } }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load."); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, error, retry: () => setN((v) => v + 1) };
}

/* Where orders are lost, unfinished checkouts, the channel by step table and orders cancelled before shipping, on real data (AHM-307, AHM-308). */
export function LiveFunnelLeaks({ storeId }: { storeId: string }) {
  const { filters } = useSharedFilters();
  const leaks = useRead<FunnelLeaks>(() => getFunnelLeaks(storeId, { from: filters.from, to: filters.to }), [storeId, filters.from, filters.to]);
  const cancelled = useRead<Cancelled>(() => getCancelled(storeId, { from: filters.from, to: filters.to }), [storeId, filters.from, filters.to]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const aovMoney = guardMoney((n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 }));
  const d = leaks.data;
  const lostTab = leaks.error ? <EmptyState title="Could not load where orders are lost" description={leaks.error} action={<Button onClick={leaks.retry}>Try again</Button>} />
    : !d ? <LoadingState lines={2} compact />
    : (
      <div className="mx-stack" data-testid="live-leaks">
        <ol className="mx-plain" aria-label="Where orders are lost, biggest first">
          {d.leaks.slice(0, 6).map((l) => (
            <li key={`${l.source.key}-${l.step}`} data-leak={`${l.source.key}-${l.step}`}>
              <strong>{l.source.label}</strong>: {l.stepLabel} <span className="mx-note">{l.rate === null ? "rate Unknown" : `${pct(l.rate)} of ${n0(l.visits)} visits`}{l.storeRate !== null ? `, store ${pct(l.storeRate)}` : ""}{l.ordersLost !== null ? `, about ${n0(l.ordersLost)} orders lost` : ""}</span>
            </li>
          ))}
        </ol>
        {d.leaks.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No source has enough visits to judge yet.</p> : null}
        {d.hiddenForTooFewVisits > 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="leaks-hidden">{n0(d.hiddenForTooFewVisits)} {d.hiddenForTooFewVisits === 1 ? "source has" : "sources have"} too few visits to judge.</p> : null}
      </div>
    );
  const cancelTab = cancelled.error ? <EmptyState title="Could not load cancelled orders" description={cancelled.error} action={<Button onClick={cancelled.retry}>Try again</Button>} />
    : !cancelled.data ? <LoadingState lines={2} compact />
    : (
      <div className="mx-stack" data-testid="live-cancelled">
        <p style={{ margin: 0 }}>{n0(cancelled.data.cancelled)} of {n0(cancelled.data.orders)} orders were cancelled before shipping{cancelled.data.cancelRate !== null ? <> (<strong>{pct(cancelled.data.cancelRate)}</strong>{cancelled.data.change?.points != null ? `, ${cancelled.data.change.points >= 0 ? "▲" : "▼"} ${Math.abs(cancelled.data.change.points)} pts` : ""})</> : null}.</p>
        <ul className="mx-plain" aria-label="Reasons orders were cancelled">
          {cancelled.data.reasons.filter((r) => r.count > 0).map((r) => <li key={r.reason} data-reason={r.reason}><span>{r.label}</span> <strong>{n0(r.count)}</strong> <span className="mx-note">{r.sharePercent === null ? "" : `${Number(r.sharePercent.toFixed(1))}%`}{r.previousCount !== null ? `, was ${n0(r.previousCount)}` : ""}</span></li>)}
        </ul>
      </div>
    );
  return (
    <div className="mx-stack" data-testid="funnel-leaks-live">
      {d ? (
        <p className="mx-note" style={{ margin: 0 }} data-testid="live-unfinished">
          Unfinished checkouts: <strong>{d.unfinishedCheckouts.count === null ? "Unknown" : n0(d.unfinishedCheckouts.count)}</strong>
          {d.unfinishedCheckouts.estimatedRevenue !== null ? <>, worth about <strong>{aovMoney(d.unfinishedCheckouts.estimatedRevenue)}</strong></> : d.unfinishedCheckouts.count !== null ? <>, value Unknown</> : null}
        </p>
      ) : null}
      <TabbedCard title="Where you lose orders" param="loss" tabs={[{ id: "lost", label: "Where you lose orders", content: <div className="mx-tabbed-pad">{lostTab}</div> }, { id: "cancelled", label: "Cancelled before shipping", content: <div className="mx-tabbed-pad">{cancelTab}</div> }]} />
      {d && d.channels.length ? (
        <Card title="Channel by step" padded={false}>
          <div className="mx-table-wrap">
            <table className="mx-table mx-table-numeric" data-testid="live-channels">
              <caption className="mx-visually-hidden">Funnel by channel and step</caption>
              <thead><tr><th scope="col">Channel</th><th scope="col" data-align="end">Visits</th><th scope="col" data-align="end">Added to cart</th><th scope="col" data-align="end">Reached checkout</th><th scope="col" data-align="end">Ordered</th></tr></thead>
              <tbody>
                {d.channels.map((g) => (
                  <Fragment key={g.label}>
                    <tr data-group={g.label}>
                      <th scope="row">{g.sources?.length ? <button type="button" className="mx-link-button" aria-expanded={Boolean(open[g.label])} onClick={() => setOpen({ ...open, [g.label]: !open[g.label] })}>{open[g.label] ? "▾" : "▸"} {g.label}</button> : g.label}</th>
                      <td data-align="end">{n0(g.sessions)}</td><td data-align="end">{share(g.addToCart)}</td><td data-align="end">{share(g.checkout)}</td><td data-align="end">{share(g.ordered)}</td>
                    </tr>
                    {open[g.label] ? g.sources?.map((s) => <tr key={s.label} data-source={s.label}><th scope="row" style={{ paddingInlineStart: "1.5rem", fontWeight: 400 }}>{s.label}</th><td data-align="end">{n0(s.sessions)}</td><td data-align="end">{share(s.addToCart)}</td><td data-align="end">{share(s.checkout)}</td><td data-align="end">{share(s.ordered)}</td></tr>) : null}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
