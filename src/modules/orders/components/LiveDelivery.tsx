"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, BarList, Button, Card, DataTable, EmptyState, KpiTile, type Column, LoadingState } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { BostaConnectionCard } from "@/modules/couriers/BostaConnectionCard";
import { getDeliveryOverview, type CourierOutcomes, type DeliveryOverview, type GroupOutcome } from "../delivery.api";
import { FUNNEL_COLOR, FUNNEL_LABEL, FUNNEL_ORDER, LOW_SAMPLE_NOTE, count, days, groupLabel, metricText, money, rateText, refusalFeeText } from "../delivery.model";

const unknown = (why: string | null) => <span className="mx-unknown" data-value-state="unknown" title={why ?? undefined}>Unknown</span>;

/* Delivery on real data: what Shopify says was fulfilled, and what the courier says happened to each order. A rate is out of the orders that have a
   final outcome, and says so; with no final orders it is Unknown, never 0%. */
export function LiveDelivery({ storeId, timeZone }: { storeId: string; timeZone: string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<DeliveryOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getDeliveryOverview(storeId, { from: filters.from, to: filters.to })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load delivery."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);
  if (error) return <EmptyState title="Could not load delivery" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!data) return <LoadingState />;
  const s = data.shopify, c = data.courier, o = c.outcomes;
  const tfm = metricText(s.timeToFulfil, (n) => days(n));
  return (
    <div className="mx-stack" data-testid="delivery-live">
      <p className="mx-note" style={{ margin: 0 }}>Real data, {formatStoreDate(data.range.from, timeZone, { month: "short", day: "numeric" })} to {formatStoreDate(data.range.to, timeZone, { month: "short", day: "numeric", year: "numeric" })}. Fulfilment is from Shopify; delivery outcomes come from your courier.</p>
      <Card title="Fulfilment in Shopify">
        <div className="mx-stack" data-testid="delivery-shopify">
          <div className="mx-grid">
            <KpiTile label="Orders" state={{ kind: "number", value: s.orders }} />
            <KpiTile label="Fulfilled" state={{ kind: "number", value: s.fulfilled }} />
            <KpiTile label="Partly fulfilled" state={{ kind: "number", value: s.partiallyFulfilled }} />
            <KpiTile label="Not fulfilled yet" state={{ kind: "number", value: s.unfulfilled }} />
            <KpiTile label="Cancelled" state={{ kind: "number", value: s.cancelled }} />
            <KpiTile label="Refunded" state={s.refunded === null ? { kind: "unknown" } : { kind: "number", value: s.refunded }} hint={s.partiallyRefunded === null ? undefined : `${count(s.partiallyRefunded)} partly refunded`} />
          </div>
          {s.other + s.unknown > 0 ? <p className="mx-note" style={{ margin: 0 }}>{count(s.other)} orders have another status and {count(s.unknown)} have no fulfilment status from Shopify.</p> : null}
          <p className="mx-note" style={{ margin: 0 }} data-testid="time-to-fulfil">Time to fulfil: {tfm.known ? tfm.text : <>{unknown(tfm.note)} {tfm.note}</>}</p>
        </div>
      </Card>

      {data.courierMode !== "bosta" || !o ? (
        <Card title="Courier outcomes">
          <div className="mx-stack" data-testid="delivery-needs-courier">
            <p style={{ margin: 0 }}><strong>Connect a courier to see this.</strong> Delivery rate, returns, delivery time and cash at risk come from your courier, so without one they are Unknown, not 0. Until then Metrico treats an order as delivered once Shopify says it is fulfilled.</p>
            <div><Link className="mx-card-link" href="/app/integrations#bosta">Open Bosta in Connections</Link></div>
          </div>
        </Card>
      ) : <Courier c={c} o={o} timeZone={timeZone} />}
      {data.courierMode !== "bosta" ? <BostaConnectionCard /> : null}
    </div>
  );
}

function Courier({ c, o, timeZone }: { c: DeliveryOverview["courier"]; o: CourierOutcomes; timeZone: string }) {
  const dr = rateText(o.deliveryRate), rr = rateText(o.returnToOriginRate), pr = rateText(o.postDeliveryReturnRate);
  const avg = o.averageDeliveryDays;
  const refusal = metricText(c.refusalRate, (n) => `${n}`);
  const groupCols = (title: string, rows: GroupOutcome[] = []): Column<GroupOutcome>[] => [
    { key: "l", header: title, render: (g) => <span>{groupLabel(g)}{g.lowSample ? <span className="mx-note" style={{ display: "block" }}>{LOW_SAMPLE_NOTE}</span> : null}</span> },
    { key: "o", header: "Orders", align: "end", render: (g) => count(g.orders) },
    { key: "f", header: "With a final outcome", align: "end", render: (g) => count(g.final) },
    { key: "d", header: "Delivered", align: "end", render: (g) => count(g.delivered) },
    { key: "dr", header: "Delivery rate", align: "end", render: (g) => { const r = rateText(g.deliveryRate); return r.known ? <span data-low={g.lowSample}>{r.text}</span> : unknown("No order here has a final outcome yet"); } },
    { key: "ro", header: "Returned to you", align: "end", render: (g) => count(g.returnedToOrigin) },
    { key: "rr", header: "Return rate", align: "end", render: (g) => { const r = rateText(g.returnToOriginRate); return r.known ? r.text : unknown("No order here has a final outcome yet"); } },
    // Courier fees on refused parcels, only when the server sends them (it does not for a role that cannot see money).
    ...(rows.some((g) => g.refusalFees) ? [{ key: "rf", header: "Refusal fees", align: "end" as const, render: (g: GroupOutcome) => { const t = refusalFeeText(g.refusalFees); return <span data-testid={`refusal-fees-${g.key}`} data-known={t.known}>{t.known ? t.text : unknown(t.text)}</span>; } }] : []),
  ];
  return (
    <>
      <Card title="How deliveries are going">
        <div className="mx-stack" data-testid="delivery-courier">
          <p className="mx-note" style={{ margin: 0 }}>{count(o.orders)} orders; {count(o.final)} have a final outcome. A rate is out of those, not out of every order.{o.courierConnectedSince ? ` Your courier has been connected since ${formatStoreDate(o.courierConnectedSince, timeZone, { month: "short", day: "numeric", year: "numeric" })}.` : ""}{o.truncated ? " Only the newest orders were read." : ""}</p>
          <div className="mx-grid">
            <KpiTile label="Delivery rate" state={dr.known ? { kind: "number", value: o.deliveryRate.value! } : { kind: "unknown" }} format={percent01} hint={dr.of ?? "No order has a final outcome yet"} />
            <KpiTile label="Returned to you" state={rr.known ? { kind: "number", value: o.returnToOriginRate.value! } : { kind: "unknown" }} format={percent01} hint={rr.of ?? "No order has a final outcome yet"} />
            <KpiTile label="Returned after delivery" state={pr.known ? { kind: "number", value: o.postDeliveryReturnRate.value! } : { kind: "unknown" }} format={percent01} hint={pr.of ?? "No delivered order yet"} />
            <KpiTile label="Average delivery time" state={avg.state === "AVAILABLE" && avg.value !== null ? { kind: "number", value: avg.value } : { kind: "unknown" }} format={days} hint={avg.state === "AVAILABLE" ? `from ${count(avg.sample)} delivered orders${avg.withoutDates > 0 ? ` (${count(avg.withoutDates)} had no delivery date)` : ""}` : "No delivered order with a delivery date yet"} />
          </div>
          <p className="mx-note" style={{ margin: 0 }} data-testid="refusal-note">Refusal rate: {refusal.known ? refusal.text : <>{unknown(refusal.note)} {refusal.note}</>}</p>
        </div>
      </Card>

      <Card title="Where orders are">
        <div data-testid="delivery-funnel">
          <BarList ariaLabel="Orders by delivery outcome" items={FUNNEL_ORDER.map((k) => ({ key: k, label: FUNNEL_LABEL[k], value: o.funnel[k] ?? 0, display: count(o.funnel[k] ?? 0), color: FUNNEL_COLOR[k] }))} />
          <dl className="mx-finding-meta">
            <div><dt>With a final outcome</dt><dd>{count(o.final)}</dd></div>
            <div><dt>Delivered</dt><dd>{count(o.delivered)}</dd></div>
            <div><dt>Returned to you</dt><dd>{count(o.returnedToOrigin)}</dd></div>
            <div><dt>Returned after delivery</dt><dd>{count(o.returnedAfterDelivery)}</dd></div>
          </dl>
        </div>
      </Card>

      <Card title="Cash on delivery at risk" money>
        <div className="mx-stack" data-testid="delivery-cash">
          {o.cashAtRisk.byCurrency.length === 0 ? <p style={{ margin: 0 }}>{unknown("No cash amount is known for shipments still on their way")} <span className="mx-note">No cash amount is known for the shipments still on their way.</span></p> : (
            <ul className="mx-plain">{o.cashAtRisk.byCurrency.map((x) => <li key={x.currencyCode}><strong>{money(x.amount, x.currencyCode)}</strong> <span className="mx-note">to be collected from shipments not yet delivered</span></li>)}</ul>
          )}
          {o.cashAtRisk.shipmentsWithoutAmount !== null && o.cashAtRisk.shipmentsWithoutAmount + o.cashAtRisk.shipmentsWithoutCurrency > 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="cash-unknown">{count(o.cashAtRisk.shipmentsWithoutAmount)} shipments have no cash amount and {count(o.cashAtRisk.shipmentsWithoutCurrency)} have no currency from the courier, so they are not in these totals. Different currencies are never added together.</p> : null}
        </div>
      </Card>

      <Card title="By region" padded={false}><div data-testid="delivery-regions"><DataTable caption="Delivery by region" rows={o.byRegion} rowKey={(g) => g.key} columns={groupCols("Region", o.byRegion)} empty={<EmptyState title="No orders with a region" />} /></div></Card>
      <Card title="By product" padded={false}><div data-testid="delivery-products"><DataTable caption="Delivery by product" rows={o.byProduct} rowKey={(g) => g.key} columns={groupCols("Product", o.byProduct)} empty={<EmptyState title="No products to show" />} /></div></Card>

      <p className="mx-note" style={{ margin: 0 }} data-testid="delivery-unmatched">{o.unmatchedShipments > 0 ? <><Badge tone="warning">{count(o.unmatchedShipments)} shipments</Badge> from your courier are not linked to a Shopify order, so they are not in these numbers. They appear under Courier data quality.</> : "Every courier shipment in this range is linked to a Shopify order."}</p>
    </>
  );
}

const percent01 = (n: number) => `${(n * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
