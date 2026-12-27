"use client";

import Link from "next/link";
import { Card, ConnectCourierPrompt, EmptyState, HideInEmbed } from "@/shared/design-system";
import { RestrictedValue } from "@/shared/design-system/Restricted";
import { CostPerOrderCard } from "@/modules/business-performance/components/CostPerOrder";
import { ChangeChip, CompareBars, GaugeCard, LineIcon, MetricCard, RankedList, isUnknown, type Metric } from "@/shared/design-system/kit";
import type { DeliveryBoard as Board } from "@/modules/demo-data/types";
import "./delivery-board.css";
import { egp } from "@/shared/lib/display-currency";

const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const pct1 = (n: number) => `${Number(n.toFixed(1))}%`;
const daysText = (n: number) => `${Number(n.toFixed(1))} ${n === 1 ? "day" : "days"}`;

/** A tab or card that only exists with a courier says so inside itself, with the way to connect one. */
function NeedsCourier({ what, link }: { what: string; link: (href: string) => string }) {
  return (
    <div className="mx-tabbed-pad" data-testid="needs-courier">
      <EmptyState title={what} description="This comes from your courier." action={<ConnectCourierPrompt href={link("/app/integrations")} />} />
    </div>
  );
}

/** Delivered is green and what came back is orange, whichever read named it. */
const OUTCOME_COLOR: Record<string, string> = { delivered: "var(--mx-chart-3)", fulfilled: "var(--mx-chart-3)", returned: "var(--mx-chart-2)", refused: "var(--mx-danger)", failed: "var(--mx-danger)", in_progress: "var(--mx-chart-1)", "on-the-way": "var(--mx-chart-1)", partial: "var(--mx-chart-1)", "partially fulfilled": "var(--mx-chart-1)", unfulfilled: "var(--mx-chart-2)", cancelled: "var(--mx-chart-4)", refunded: "var(--mx-chart-6)" };
const rankedRate = (rows: { key: string; label: string; rate: Metric }[]) => rows.map((r) => ({ key: r.key, label: r.label, name: r.label, metric: r.rate }));

/* Delivery, compact (AHM-321): the outcomes on top, a "Right now" row, then two tabbed cards (Cash; Problems). Every number comes from the shared metric shape;
   nothing is worked out here. Without a courier the top row shows Shopify fulfilment and every courier tab says Connect a courier to see this. */
export function DeliveryBoard({ board, link, live = false }: { board: Board; link: (href: string) => string; live?: boolean }) {
  const courier = board.courierConnected;
  const covered = board.shipping.covered;
  return (
    <div className="mx-stack" data-testid="delivery-board">
      <div className="mx-delivery-top" data-testid="delivery-top">
        <div className="mx-delivery-lead">
          <MetricCard icon={<LineIcon name="check" />} label={courier ? "Delivered orders" : "Fulfilled orders"} metric={board.delivered} format={n0} comparison />
          {courier && board.avgDays ? (
            <div className="mx-metric" data-testid="delivery-days">
              <span className="mx-metric-icon" aria-hidden="true"><LineIcon name="clock" /></span>
              <span className="mx-metric-label">Average time to the door</span>
              <strong className="mx-metric-value">{isUnknown(board.avgDays) ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : daysText(board.avgDays.value as number)}</strong>
              <span className="mx-metric-sub">From pickup to door</span>
            </div>
          ) : <p className="mx-note" style={{ margin: 0 }} data-testid="delivery-shopify-note">From Shopify fulfilment. Delivery to the door needs a courier.</p>}
        </div>
        <Card title={courier ? "Where shipped orders end up" : "Order fulfilment in Shopify"}>
          <GaugeCard
            ariaLabel={courier ? "Where shipped orders end up" : "Orders by Shopify fulfilment status"}
            items={board.outcomes.map((o) => ({ key: o.key, color: OUTCOME_COLOR[o.key.toLowerCase()], label: o.label, value: o.value, share: null, display: n0(o.value) }))}
            centerValue={n0(board.outcomes.reduce((t, o) => t + o.value, 0))}
            centerLabel="orders"
            formatValue={n0}
          />
          {board.returnedAfter ? <p className="mx-note" style={{ margin: "10px 0 0" }} data-testid="delivery-returned-after">Delivered includes {n0(board.returnedAfter)} {board.returnedAfter === 1 ? "order" : "orders"} returned after delivery.</p> : null}
          {board.refunded ? <p className="mx-note" style={{ margin: "10px 0 0" }} data-testid="delivery-refunded">Of these orders, {n0(board.refunded)} refunded.</p> : null}
        </Card>
        <Card title="Shipping paid by customers vs courier fees" money>
          <div data-testid="delivery-shipping">
            <CompareBars
              format={egp}
              ariaLabel="Shipping customers paid against what the courier charged"
              rows={[
                { key: "paid", label: "Customers paid", metric: board.shipping.paid },
                ...(board.shipping.fees ? [{ key: "fees", label: "Courier charged", metric: board.shipping.fees }] : []),
              ]}
            />
            {courier && covered ? (
              <p className="mx-note" style={{ margin: "var(--mx-space-2) 0 0" }} data-testid="delivery-covered">
                {isUnknown(covered) ? "Share of courier fees covered is Unknown" : <>Customers covered <strong>{pct1(covered.value as number)}</strong> of the courier fees</>}
                {covered.change ? <> <ChangeChip metric={covered} format={pct1} /></> : null}
              </p>
            ) : <p className="mx-note" style={{ margin: "var(--mx-space-2) 0 0" }}><ConnectCourierPrompt href={link("/app/integrations")} /> <span>for the courier fees.</span></p>}
          </div>
        </Card>
      </div>

      <section aria-label="Right now" data-testid="delivery-right-now">
        <h3 className="mx-section-title">Right now</h3>
        {board.rightNow ? (
          <ul className="mx-righttiles">
            {board.rightNow.map((t) => (
              <li key={t.key} data-key={t.key} data-waits={t.waitsOnYou || undefined}>
                <strong>{n0(t.value)}</strong>
                <span>{t.label}</span>
              </li>
            ))}
          </ul>
        ) : <NeedsCourier what="Open shipments" link={link} />}
      </section>

      <section aria-label="Cash" data-testid="delivery-cash">
        <h3 className="mx-section-title">Cash</h3>
          {board.cash ? (
            <div className="mx-delivery-cash" data-count={board.cash.paidOut ? 3 : 2}>
              <MetricCard icon={<LineIcon name="truck" />} label="Cash on the road" metric={board.cash.onTheRoad} format={egp} money comparison={false} />
              <MetricCard icon={<LineIcon name="wallet" />} label="Collected, not paid out" metric={board.cash.collectedNotPaid} format={egp} money comparison={false} />
              {board.cash.paidOut ? <MetricCard icon={<LineIcon name="bank" />} label="Paid out to you" metric={board.cash.paidOut} format={egp} money comparison={false} unknownReason="Your courier does not send payout dates yet" /> : null}
            </div>
          ) : <Card><NeedsCourier what="Cash on the road, collected and paid out" link={link} /></Card>}
      </section>

      <div className="mx-delivery-tabs" data-courier={courier} data-testid="delivery-tabs">
        <Card title="How customers pay">
          <div data-testid="delivery-pay">
            {board.pay === null ? <RestrictedValue /> : board.pay.length ? <GaugeCard ariaLabel="How customers pay" items={board.pay.map((p) => ({ key: p.key, label: p.label, value: p.orders, share: p.share, display: n0(p.orders) }))} centerValue={n0(board.pay.reduce((t, p) => t + p.orders, 0))} centerLabel="orders" formatValue={n0} /> : <p className="mx-note" style={{ margin: 0 }}>No payment method is known for these dates.</p>}
          </div>
        </Card>
        <Card title="Returns">
          {board.returns ? (
            <div className="mx-stack" data-testid="delivery-returns">
              <div className="mx-pair">
                <MetricCard label="Returned or refused" metric={board.returns.returned} format={n0} comparison={false} />
                <MetricCard label="Courier cost per return" metric={board.returns.costPerReturn} format={egp} money comparison={false} />
              </div>
              <RankedList ariaLabel="Return rate by product" items={rankedRate(board.returns.byProduct)} format={pct1} topN={4} />
            </div>
          ) : <NeedsCourier what="Returns" link={link} />}
        </Card>
        <Card title="Returns by area">
          {board.areas ? <div data-testid="delivery-areas"><RankedList ariaLabel="Return rate by area" items={rankedRate(board.areas)} format={pct1} topN={5} /></div> : <NeedsCourier what="Areas" link={link} />}
        </Card>
        {!courier ? <Card title="Lost and stuck"><NeedsCourier what="Lost and stuck parcels" link={link} /></Card> : null}
        {!courier ? <Card title="Check before shipping"><NeedsCourier what="Refusal risk" link={link} /></Card> : null}
      </div>

      <HideInEmbed><CostPerOrderCard /></HideInEmbed>
      <p className="mx-note">
        {courier && !live ? "Sample data in this preview. " : null}Buyers and drivers never appear here. <Link className="mx-card-link" href={link("/app/orders")}>Open the orders list</Link>
      </p>
    </div>
  );
}
