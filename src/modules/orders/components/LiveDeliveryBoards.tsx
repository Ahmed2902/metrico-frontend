"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { TabbedCard } from "@/shared/design-system/kit";
import { getReturns, getRightNow, type ReturnAreas, type ReturnReasonKey, type ReturnSideKey, type ReturnsRead, type RightNow, type RightNowGroup, type RightNowGroupKey } from "../delivery-boards.api";
import { count, money } from "../delivery.model";

/** Loads one read and says so when it fails. */
function useRead<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    load().then((d) => { if (!cancelled) setData(d); }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load."); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, error, retry: () => setN((v) => v + 1) };
}

const ORDER: RightNowGroupKey[] = ["WAITING_ON_YOU", "NOT_PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "COMING_BACK"];
/** Groups in the order shown, waiting on the merchant first. The server sends a list; a keyed object is read the same way. */
export function orderedGroups(groups: RightNowGroup[] | Record<string, Omit<RightNowGroup, "group">>): RightNowGroup[] {
  const list = Array.isArray(groups) ? groups : Object.entries(groups).map(([group, g]) => ({ group: group as RightNowGroupKey, ...g }));
  return [...list].sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group));
}

/* Right now (AHM-312): one compact row of status tiles, waiting on you first, each with its count and how long the oldest has waited. With a courier the cash still to collect is
   on the tile; without one this is Shopify fulfilment only and says so, never proof of delivery. */
export function LiveRightNow({ storeId }: { storeId: string }) {
  const { data, error, retry } = useRead<RightNow>(() => getRightNow(storeId), [storeId]);
  return (
    <section aria-label="Right now" data-testid="right-now">
      <h3 className="mx-section-title">Right now</h3>
      {error ? <EmptyState title="Could not load the right-now board" description={error} action={<Button onClick={retry}>Try again</Button>} />
        : !data ? <LoadingState lines={2} compact />
        : !data.courierConnected ? (
          <div className="mx-stack" data-testid="right-now-no-courier">
            <p className="mx-note" style={{ margin: 0 }}>{data.note}</p>
            <ul className="mx-righttiles">
              <li><strong>{count(data.shopify.unfulfilled)}</strong><span>Not fulfilled in Shopify</span></li>
              <li><strong>{count(data.shopify.partiallyFulfilled)}</strong><span>Partly fulfilled in Shopify</span></li>
            </ul>
            <Link className="mx-card-link" href="/app/integrations#bosta">Connect a courier to see this</Link>
          </div>
        ) : (
          <div className="mx-stack">
            <ul className="mx-righttiles" data-testid="right-now-tiles">
              {orderedGroups(data.groups).map((g) => (
                <li key={g.group} data-group={g.group} data-waits={g.group === "WAITING_ON_YOU" || undefined} title={g.hint}>
                  <strong>{count(g.count)}</strong>
                  <span>{g.label}</span>
                  {g.count > 0 && g.oldestDays !== null ? <span className="mx-note" data-testid={`oldest-${g.group}`}>oldest {g.oldestDays} {g.oldestDays === 1 ? "day" : "days"}{g.olderThanLimit > 0 ? `, ${count(g.olderThanLimit)} over ${g.olderThanDays}` : ""}</span> : null}
                  {g.count > 0 && g.cashToCollect.currency && g.cashToCollect.amount !== null ? <span className="mx-note" data-testid={`cash-${g.group}`}>{money(g.cashToCollect.amount, g.cashToCollect.currency)} to collect{g.cashToCollect.shipmentsWithoutAmount > 0 ? `, ${count(g.cashToCollect.shipmentsWithoutAmount)} with no amount` : ""}</span> : null}
                </li>
              ))}
            </ul>
            {data.mayBeIncomplete ? <p className="mx-note" style={{ margin: 0 }}>This board may be incomplete: there are more open parcels than Metrico reads at once.</p> : null}
          </div>
        )}
    </section>
  );
}

const REASON: Record<ReturnReasonKey, string> = { NOT_ANSWERING: "Customer not answering", REJECTED_AT_DOOR: "Rejected at the door", WRONG_ADDRESS: "Wrong address", CHANGED_MIND: "Changed their mind", STORE_ISSUE: "A problem on the store side", COURIER_ISSUE: "A problem on the courier side", OTHER: "Another reason", UNKNOWN: "No reason given" };
const SIDE: Record<ReturnSideKey, string> = { CUSTOMER: "Customer", STORE: "Store", COURIER: "Courier", UNKNOWN: "Not known" };
const pct = (n: number | null) => (n === null ? "Unknown" : `${Number(n.toFixed(1))}%`);
const change = (now: number | null, before: number | null) => (now === null || before === null ? "" : ` (${now - before >= 0 ? "▲" : "▼"} ${Math.abs(Number((now - before).toFixed(1)))} pts)`);

/** One list of places by return rate, worst first, with how many had too few parcels to judge. */
function AreaList({ areas, label, one, many }: { areas: ReturnAreas; label: string; one: string; many: string }) {
  return (
    <>
                    {areas.rows.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No {one} has {areas.minParcels} or more parcels yet.</p> : (
                      <ol className="mx-plain" aria-label={label}>
                        {areas.rows.map((a) => <li key={a.area} data-area={a.area}><span>{a.area}</span> <strong>{pct(a.returnRate)}</strong> <span className="mx-note">{count(a.returned)} of {count(a.parcels)}{a.previousReturnRate !== null ? `, was ${pct(a.previousReturnRate)}` : ""}{a.vsStore !== null ? `, ${a.vsStore >= 0 ? "+" : "−"}${Math.abs(a.vsStore)} pts against the store` : ""}</span></li>)}
                      </ol>
                    )}
                    {areas.hiddenForTooFewParcels > 0 ? <p className="mx-note" style={{ margin: 0 }}>{count(areas.hiddenForTooFewParcels)} {areas.hiddenForTooFewParcels === 1 ? `${one} has` : `${many} have`} too few parcels to judge (under {areas.minParcels}).</p> : null}
    </>
  );
}

/* Why parcels come back (AHM-311): the return rate against the previous period, then tabs for the reasons, who it is down to, the cost of a return, and the areas. The
   reasons are read from the courier's wording. A cost the server cannot total is Unknown, never the smaller known part as a total. */
export function LiveReturns({ storeId }: { storeId: string }) {
  const { filters } = useSharedFilters();
  const { data, error, retry } = useRead<ReturnsRead>(() => getReturns(storeId, { from: filters.from, to: filters.to }), [storeId, filters.from, filters.to]);
  return (
    <div data-testid="returns-board">
      {error ? <Card title="Why parcels come back"><EmptyState title="Could not load returns" description={error} action={<Button onClick={retry}>Try again</Button>} /></Card>
        : !data ? <Card title="Why parcels come back"><LoadingState lines={2} compact /></Card>
        : !data.courierConnected ? <Card title="Why parcels come back"><EmptyState title="Connect a courier to see this" description={data.note} action={<Link className="mx-card-link" href="/app/integrations#bosta">Open Bosta in Connections</Link>} /></Card>
        : (
          <TabbedCard
            title="Why parcels come back"
            param="returns"
            tabs={[
              {
                id: "why", label: "Reasons",
                content: (
                  <div className="mx-stack" data-testid="returns-why">
                    {data.label ? <p className="mx-note" style={{ margin: 0 }} data-testid="returns-label">{data.label}</p> : null}
                    <p style={{ margin: 0 }} data-testid="returns-rate">Return rate <strong>{pct(data.returnRate)}</strong>{change(data.returnRate, data.previousReturnRate)} <span className="mx-note">{count(data.returned)} of {count(data.closedParcels)} closed parcels</span></p>
                    <ul className="mx-plain" aria-label="Reasons parcels came back">
                      {data.why.filter((r) => r.count > 0).map((r) => <li key={r.reason} data-reason={r.reason}><span>{REASON[r.reason]}</span> <strong>{count(r.count)}</strong> <span className="mx-note">{pct(r.sharePercent)}{r.previousSharePercent !== null ? `, was ${pct(r.previousSharePercent)}` : ""}</span></li>)}
                    </ul>
                    {data.returned === 0 ? <p className="mx-note" style={{ margin: 0 }}>No parcel came back in this period.</p> : null}
                  </div>
                ),
              },
              {
                id: "who", label: "Store or courier",
                content: <ul className="mx-plain" data-testid="returns-who" aria-label="Who the returns are down to">{data.who.map((w) => <li key={w.side} data-side={w.side}><span>{SIDE[w.side]}</span> <strong>{count(w.count)}</strong> <span className="mx-note">{pct(w.sharePercent)}</span></li>)}</ul>,
              },
              {
                id: "cost", label: "Cost",
                content: data.cost ? (
                  <dl className="mx-finding-meta" data-testid="returns-cost">
                    <div><dt>Cost of returns</dt><dd data-testid="returns-cost-total">{data.cost.total === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : money(data.cost.total, data.currency)}</dd></div>
                    <div><dt>Per return</dt><dd data-testid="returns-cost-per">{data.cost.perReturn === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : money(data.cost.perReturn, data.currency)}</dd></div>
                    {data.cost.total === null ? <div><dt>Returns with both fees known</dt><dd>{count(data.cost.returnsWithBothFees)} of {count(data.cost.returns)}</dd></div> : null}
                  </dl>
                ) : <EmptyState title="Not available for your role" />,
              },
              {
                id: "areas", label: "Areas",
                content: (
                  <div className="mx-stack" data-testid="returns-areas">
                    <AreaList areas={data.areas} label="Return rate by city" one="city" many="cities" />
                    {data.districts ? <><h4 className="mx-section-title" style={{ margin: 0 }}>By district</h4><div data-testid="returns-districts"><AreaList areas={data.districts} label="Return rate by district" one="district" many="districts" /></div></> : null}
                    <p className="mx-note" style={{ margin: 0 }} data-testid="returns-drivers">By driver: not available. {data.drivers.reason}</p>
                  </div>
                ),
              },
            ]}
          />
        )}
      {data?.courierConnected && data.mayBeIncomplete ? <p className="mx-note">This list may be incomplete: there are more parcels than Metrico reads at once.</p> : null}
    </div>
  );
}
