"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card, EmptyState, PerformanceChart, LoadingState } from "@/shared/design-system";
import { RestrictedState } from "@/shared/design-system/Restricted";
import { RESTRICTED_TEXT, guardMoney } from "@/shared/lib/money-access";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import "./home-polish.css";
import { getOverview, getTopSkus, type BreakdownLine, type Overview, type TopSku } from "./overview.api";

function useRead<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let off = false;
    setData(null);
    load().then((d) => { if (!off) { setData(d); setError(null); } }).catch((e: unknown) => { if (!off) setError(e instanceof Error ? e.message : "Could not load."); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, error, retry: () => setN((v) => v + 1) };
}

/** The server sends these rates as percents already (26.9, not 0.269). */
const pct = (n: number) => `${Number(n.toFixed(1))}%`;
const SIGN: Record<BreakdownLine["kind"], string> = { add: "+", subtract: "−", memo: "·", total: "=" };

/* One read of the overview endpoint feeds every card below, so the cards share a loading and error state. */
export function LiveOverviewCards({ storeId, currency, ranked = true }: { storeId: string; currency: string; /** False where the layout above already lists top products and returns by city. */ ranked?: boolean }) {
  const { filters, timeZone } = useSharedFilters();
  const { data, error, retry } = useRead<Overview>(() => getOverview(storeId, { from: filters.from, to: filters.to }), [storeId, filters.from, filters.to]);
  const top = useRead(() => getTopSkus(storeId, { from: filters.from, to: filters.to }), [storeId, filters.from, filters.to]);
  const pace = data?.monthSoFar?.pace, projected = pace?.state === "PROJECTED" ? pace.sales.projected : null;
  const cur = data?.currency ?? currency;
  // The last known day of a running total is the total: the days are never added up.
  const soFar = data?.monthSoFar?.cumulative?.reduce<number | null>((last, d) => d.netRevenue ?? last, null) ?? null;
  const money = guardMoney((n: number) => `${cur} ${Math.round(n).toLocaleString("en-US")}`);
  if (error === RESTRICTED_TEXT) return <RestrictedState title="Business overview" />;
  if (error) return <EmptyState title="Could not load the business overview" description={error} action={<Button onClick={retry}>Try again</Button>} />;
  if (!data) return <p className="mx-note" data-testid="overview-loading">Loading…</p>;
  const roas = data.kpiSeries.roas, rto = data.kpiSeries.rtoExposure, cash = data.kpiSeries.cashMissing;
  const spark = (pts: { date: string; value: number | null }[]) => {
    const vals = pts.map((p) => p.value);
    const known = vals.filter((v): v is number => v !== null);
    if (known.length < 2) return null;
    const lo = Math.min(...known), hi = Math.max(...known), span = hi - lo || 1;
    const d = vals.map((v, i) => (v === null ? null : `${i === 0 || vals[i - 1] === null ? "M" : "L"}${((i / (vals.length - 1)) * 100).toFixed(1)},${(28 - ((v - lo) / span) * 26).toFixed(1)}`)).filter(Boolean).join(" ");
    return <svg viewBox="0 0 100 30" preserveAspectRatio="none" width="100%" height="30" aria-hidden="true"><path d={d} fill="none" stroke="var(--mx-chart-1)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>;
  };
  const lastRoas = roas ? [...roas.daily].reverse().find((p) => p.value !== null)?.value ?? null : null;
  return (
    <div className="mx-stack" data-testid="overview-cards">
      <Card title="Profit breakdown" money>
        <div className="mx-stack" data-testid="profit-breakdown">
          <ul className="mx-plain mx-profit" aria-label="How profit is worked out">
            {data.profitBreakdown.map((l) => {
              // The bar only shows how big a line is next to the biggest one; the amounts are the server's.
              const top = Math.max(1, ...data.profitBreakdown.map((x) => Math.abs(x.amount ?? 0)));
              const width = l.amount === null ? 0 : Math.max(2, (Math.abs(l.amount) / top) * 100);
              return (
                <li key={l.key} data-line={l.key} data-kind={l.kind}>
                  <span className="mx-profit-sign" aria-hidden="true">{SIGN[l.kind]}</span>
                  <span className="mx-profit-label">{l.label}{l.kind === "memo" ? <span className="mx-note"> (already counted, not subtracted)</span> : null}{l.note ? <span className="mx-note"> {l.note}</span> : null}</span>
                  <span className="mx-profit-amount">{l.amount === null ? <span className="mx-unknown" data-value-state="unknown">—</span> : money(l.amount)}</span>
                  <span className="mx-profit-track" aria-hidden="true"><span style={{ inlineSize: `${width}%` }} /></span>
                </li>
              );
            })}
          </ul>
          {data.marginWarning ? <p role="note" data-testid="margin-warning" style={{ margin: 0 }}><strong>Thin margin.</strong> {data.marginWarning.message}</p> : null}
        </div>
      </Card>

      <div className="mx-grid mx-grid-3" data-testid="kpi-series">
        <Card title="ROAS" money>
          <div data-testid="kpi-roas" className="mx-kpi-big"><strong>{lastRoas === null ? "—" : `${lastRoas.toFixed(2)}x`}</strong> <span className="mx-note">{roas?.basis === "DELIVERED" ? "ROAS on delivered orders, latest day" : "ROAS on orders placed, latest day"}</span>{roas ? spark(roas.daily) : null}{roas?.note ? <span className="mx-note" style={{ display: "block" }}>{roas.note}</span> : null}</div>
        </Card>
        <Card title="RTO exposure" money>
          <div data-testid="kpi-rto" className="mx-kpi-big">{rto && rto.total !== null ? <strong>{money(rto.total)}</strong> : <span className="mx-unknown" data-value-state="unknown">—</span>}{rto?.returnedParcels != null ? <span className="mx-note"> {rto.returnedParcels.toLocaleString("en-US")} returned parcels</span> : null}{rto ? spark(rto.daily) : null}</div>
        </Card>
        <Card title="Cash missing" money>
          <div data-testid="kpi-cash" className="mx-kpi-big">{cash && cash.value !== null ? <strong>{money(cash.value)}</strong> : <span className="mx-unknown" data-value-state="unknown">—</span>}{cash?.note ? <span className="mx-note"> {cash.note}</span> : null} <span className="mx-note">Right now</span></div>
        </Card>
      </div>

      {ranked ? <div className="mx-grid mx-grid-2">
        {data.rtoByCity && data.rtoByCity.state === "AVAILABLE" ? (
          <Card title="RTO by city">
            <ol className="mx-plain mx-ranked" data-testid="rto-by-city" aria-label="Return rate by city">
              {data.rtoByCity.rows.map((r) => (
                <li key={r.area} data-area={r.area}><span>{r.area}</span> <strong>{r.returnRate === null ? "—" : pct(r.returnRate)}</strong> <span className="mx-note">{r.returned.toLocaleString("en-US")} of {r.parcels.toLocaleString("en-US")} shipped{r.vsStore !== null ? `, ${r.vsStore > 0 ? "above" : "below"} the store rate` : ""}</span></li>
              ))}
            </ol>
          </Card>
        ) : null}
        <Card title="Top SKUs">
          <div data-testid="top-skus">
            {top.error ? <EmptyState title="Could not load top products" description={top.error} action={<Button onClick={top.retry}>Try again</Button>} />
              : !top.data ? <LoadingState lines={2} compact />
              : top.data.items.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No product sales in these dates.</p>
              : <ol className="mx-plain mx-ranked" aria-label="Top products by revenue">{top.data.items.map((i: TopSku) => <li key={i.rank} data-rank={i.rank}><span>{i.title}</span> <strong>{i.revenue === null ? "—" : `${top.data!.currency} ${Math.round(i.revenue).toLocaleString("en-US")}`}</strong> <span className="mx-note">{i.units.toLocaleString("en-US")} units</span></li>)}</ol>}
          </div>
        </Card>
      </div> : null}

      {data.monthSoFar?.cumulative && data.monthSoFar.cumulative.length > 1 ? (
        <Card title="Month so far" money>
          <div data-testid="month-so-far">
            <PerformanceChart
              title="Cumulative net revenue"
              dates={data.monthSoFar.cumulative.map((d) => d.date)}
              labels={data.monthSoFar.cumulative.map((d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }))}
              longLabels={data.monthSoFar.cumulative.map((d) => formatStoreDate(d.date, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
              metrics={[{ key: "cum", label: "Net revenue so far", color: "var(--mx-chart-1)", values: data.monthSoFar.cumulative.map((d) => d.netRevenue), format: (n: number) => `${cur} ${Math.round(n).toLocaleString("en-US")}`, headline: soFar === null ? "—" : money(soFar), money: true }]}
              height={220}
            />
            {projected !== null ? <p className="mx-note" style={{ margin: 0 }} data-testid="month-pace-line">On pace for {money(projected)} this month</p> : null}
          </div>
        </Card>
      ) : null}

      {data.platformClaim && data.platformClaim.state !== "UNAVAILABLE" && data.platformClaim.percentOfStoreSales !== null ? (
        <Card title="What ad platforms claim" money>
          <div data-testid="platform-claim" className="mx-stack">
            <p style={{ margin: 0 }}><strong>{Math.round(data.platformClaim.percentOfStoreSales)}%</strong> <span className="mx-note">of your store&apos;s sales</span></p>
            <p className="mx-note" style={{ margin: 0 }}>{data.platformClaim.overClaim ? "Platforms claim more than your store sold. " : ""}These are platform-reported numbers, not Shopify&apos;s. {data.platformClaim.note ?? ""} <Link className="mx-card-link" href="/app/ads">Open Ads</Link></p>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
