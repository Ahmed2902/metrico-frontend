"use client";

import Link from "next/link";
import { guardMoney } from "@/shared/lib/money-access";
import { Card, ConnectCourierPrompt, EmptyState } from "@/shared/design-system";
import { ChangeChip, DonutCard, MetricCard, RankedList, TabbedCard, isUnknown, type Metric } from "@/shared/design-system/kit";
import { CostPerOrderCard } from "@/modules/business-performance/components/CostPerOrder";
import type { DeliveryBoard as Board } from "@/modules/demo-data/types";
import "./delivery-board.css";

const egp = guardMoney((n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`);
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

/** A tab whose numbers the server does not send yet. It says so instead of showing a made-up figure. */
function NotYet({ title, description }: { title: string; description: string }) {
  return <div className="mx-tabbed-pad" data-testid="not-yet"><EmptyState title={title} description={description} /></div>;
}

/** Two amounts side by side as bars, for "customers paid" against "courier charged". Each bar is its own metric: nothing is worked out here. */
function CompareBars({ rows, format }: { rows: { key: string; label: string; metric: Metric }[]; format: (n: number) => string }) {
  const top = Math.max(1, ...rows.map((r) => r.metric.value ?? 0));
  return (
    <ul className="mx-comparebars" aria-label="Shipping customers paid against what the courier charged">
      {rows.map((r) => (
        <li key={r.key} data-key={r.key}>
          <span className="mx-comparebars-top"><span>{r.label}</span><strong>{isUnknown(r.metric) ? "Unknown" : format(r.metric.value as number)}</strong></span>
          <span className="mx-comparebars-track" aria-hidden="true"><span style={{ inlineSize: isUnknown(r.metric) ? "0%" : `${Math.max(2, ((r.metric.value as number) / top) * 100)}%` }} /></span>
          <ChangeChip metric={r.metric} format={format} />
        </li>
      ))}
    </ul>
  );
}

const rankedRate = (rows: { key: string; label: string; rate: Metric }[]) => rows.map((r) => ({ key: r.key, label: r.label, name: r.label, metric: r.rate }));

/* Delivery, compact (AHM-321): the outcomes on top, a "Right now" row, then two tabbed cards (Cash; Problems). Every number comes from the shared metric shape;
   nothing is worked out here. Without a courier the top row shows Shopify fulfilment and every courier tab says Connect a courier to see this. */
export function DeliveryBoard({ board, link }: { board: Board; link: (href: string) => string }) {
  const courier = board.courierConnected;
  const covered = board.shipping.covered;
  return (
    <div className="mx-stack" data-testid="delivery-board">
      <div className="mx-grid mx-grid-3 mx-delivery-top" data-testid="delivery-top">
        <div className="mx-stack" style={{ gap: "var(--mx-space-2)" }}>
          <MetricCard label={courier ? "Delivered orders" : "Fulfilled orders"} metric={board.delivered} format={n0} comparison />
          {courier && board.avgDays ? (
            <p className="mx-note mx-delivery-days" data-testid="delivery-days" style={{ margin: 0 }}>
              {isUnknown(board.avgDays) ? "Average time from pickup to door is Unknown" : <>Average <strong>{daysText(board.avgDays.value as number)}</strong> from pickup to door</>}
            </p>
          ) : <p className="mx-note" style={{ margin: 0 }} data-testid="delivery-shopify-note">From Shopify fulfilment. Delivery to the door needs a courier.</p>}
        </div>
        <Card title={courier ? "Where shipped orders end up" : "Order fulfilment in Shopify"}>
          <DonutCard
            ariaLabel={courier ? "Where shipped orders end up" : "Orders by Shopify fulfilment status"}
            items={board.outcomes.map((o) => ({ key: o.key, label: o.label, value: o.value, share: null, display: n0(o.value) }))}
            centerValue={n0(board.outcomes.reduce((t, o) => t + o.value, 0))}
            centerLabel="orders"
            formatValue={n0}
            size={132}
          />
        </Card>
        <Card title="Shipping paid by customers vs courier fees" money>
          <div data-testid="delivery-shipping">
            <CompareBars
              format={egp}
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

      <div className="mx-grid mx-grid-2 mx-delivery-tabs" data-testid="delivery-tabs">
        <TabbedCard
          title="Cash"
          param="cash"
          money
          tabs={[
            { id: "on-the-road", label: "On the road", content: board.cash ? <div className="mx-tabbed-pad"><MetricCard label="Cash to collect on the road" metric={board.cash.onTheRoad} format={egp} money comparison={false} /></div> : <NeedsCourier what="Cash on the road" link={link} /> },
            { id: "collected", label: "Collected, not paid out", content: board.cash ? <div className="mx-tabbed-pad"><MetricCard label="Collected by the courier, not paid out yet" metric={board.cash.collectedNotPaid} format={egp} money comparison={false} /></div> : <NeedsCourier what="Cash collected" link={link} /> },
            { id: "paid-out", label: "Paid out", content: board.cash ? <div className="mx-tabbed-pad"><MetricCard label="Paid out to you" metric={board.cash.paidOut} format={egp} money comparison={false} /></div> : <NeedsCourier what="Payouts" link={link} /> },
            {
              id: "pay", label: "How customers pay",
              content: (
                <div className="mx-tabbed-pad" data-testid="delivery-pay">
                  <DonutCard ariaLabel="How customers pay" items={board.pay.map((p) => ({ key: p.key, label: p.label, value: p.orders, share: p.share, display: n0(p.orders) }))} centerValue={n0(board.pay.reduce((t, p) => t + p.orders, 0))} centerLabel="orders" formatValue={n0} size={120} />
                </div>
              ),
            },
          ]}
        />
        <TabbedCard
          title="Problems"
          param="problems"
          tabs={[
            {
              id: "returns", label: "Returns",
              content: board.returns ? (
                <div className="mx-tabbed-pad mx-stack" data-testid="delivery-returns">
                  <div className="mx-grid mx-grid-2">
                    <MetricCard label="Returned or refused" metric={board.returns.returned} format={n0} comparison={false} />
                    <MetricCard label="Courier cost per return" metric={board.returns.costPerReturn} format={egp} money comparison={false} />
                  </div>
                  <RankedList ariaLabel="Return rate by product" items={rankedRate(board.returns.byProduct)} format={pct1} topN={4} />
                </div>
              ) : <NeedsCourier what="Returns" link={link} />,
            },
            {
              id: "areas", label: "Areas",
              content: board.areas ? <div className="mx-tabbed-pad" data-testid="delivery-areas"><RankedList ariaLabel="Return rate by area" items={rankedRate(board.areas)} format={pct1} topN={5} /></div> : <NeedsCourier what="Areas" link={link} />,
            },
            { id: "lost", label: "Lost and stuck", content: courier ? <NotYet title="Not available yet" description="Parcels at risk, stuck parcels and the claim file appear here once Metrico reads them from your courier." /> : <NeedsCourier what="Lost and stuck parcels" link={link} /> },
            { id: "check", label: "Check before shipping", content: courier ? <NotYet title="Not available yet" description="Repeat refusers and risky new COD orders appear here once Metrico reads them from your courier." /> : <NeedsCourier what="Refusal risk" link={link} /> },
          ]}
        />
      </div>

      <CostPerOrderCard />
      <p className="mx-note">
        {courier ? "Sample data in this preview. " : null}Buyers and drivers never appear here. <Link className="mx-card-link" href={link("/app/orders")}>Open the orders list</Link>
      </p>
    </div>
  );
}
