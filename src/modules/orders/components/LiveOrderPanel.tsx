"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RestrictedValue } from "@/shared/design-system/Restricted";
import { Badge, Button, EmptyState, KpiTile, ProductImage, RestrictedState, LoadingState, UnknownValue } from "@/shared/design-system";
import { useSession } from "@/modules/session/SessionProvider";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { formatStoreDate } from "@/shared/lib/store-time";
import { dayText } from "@/modules/business-performance/ad-freshness.model";
import { DELIVERY, missingView, missingWords } from "@/modules/profit-and-loss/profit-and-loss.model";
import { getOrderDetail, type OrderDetail, type OrderLine, type OrderProfit, type OrderShipment, type Section } from "../order-detail.api";
import { deliveryNote, profitLabel, profitSteps, profitText, shopifyOrderUrl, timelineOf } from "../order-summary.model";
import { feeSourceText, feeSourceTone, channelText, flagText, OUTCOME_LABEL, allocationText, costFor, costReason, coverageText, discountCodeList, feeReason, label, lineDiscount, lineNet, money, num, qty, refundedUnits } from "../order-detail.model";

const unknown = (why: string | null) => <UnknownValue title={why ?? undefined} />;
const Row = ({ label: l, children }: { label: string; children: React.ReactNode }) => <div><dt>{l}</dt><dd>{children}</dd></div>;
const when = (iso: string | null | undefined, tz: string) => (iso ? formatStoreDate(iso, tz, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : <span className="mx-note">Not recorded</span>);

/** A section that could not be read says why instead of showing a number. */
function Unavailable({ s, name }: { s: Extract<Section<unknown>, { state: "UNAVAILABLE" }>; name: string }) {
  return <p className="mx-note" style={{ margin: 0 }} data-testid={`unavailable-${name}`} data-code={s.code}>{unknown(s.reason)} {s.reason}</p>;
}

const unitsText = (n: number) => `${qty(n)} ${n === 1 ? "unit" : "units"}`;
const missingOf = (p: OrderProfit) => p.row.missing.map((code) => ({ code, count: null, fixPath: null }));
const PENDING = { label: "On its way", tone: "info" } as const;
/** The order's row of the profit statement, step by step. No amount is worked out here. */
function OrderProfitSection({ s }: { s: Section<OrderProfit> }) {
  const p = s.state === "AVAILABLE" ? s.data : null, text = p ? profitText(p) : null;
  const missing = p ? missingOf(p) : [], state = p ? (p.row.delivery === "PENDING" ? PENDING : DELIVERY[p.row.delivery]) : null;
  // The order is already open here, so a fix that only opens the orders is no help.
  const fixes = missing.map(missingView).flatMap((m) => (m.fix && m.fix.href !== "/app/orders" ? [m.fix] : [])).filter((f, i, all) => all.findIndex((x) => x.href === f.href) === i);
  return (
    <section className="mx-order-section" aria-label="Profit of this order" data-testid="order-profit" data-delivery={p?.row.delivery}>
      <h3 className="mx-section-title">Profit of this order</h3>
      {s.state === "UNAVAILABLE" ? (s.code === "NOT_COUNTED" ? <p className="mx-note" style={{ margin: 0 }} data-testid="order-profit-not-counted">{s.reason}.</p> : <Unavailable s={s} name="profit" />) : null}
      {p && text && state ? (
        <>
          <p className="mx-note" style={{ margin: 0 }} data-testid="order-profit-delivery"><Badge tone={state.tone}>{state.label}</Badge> {deliveryNote(p, dayText(p.row.date.slice(0, 10), ""))}</p>
          <ul className="mx-contribution-list">
            {profitSteps(p).map((step) => (
              <li key={step.key} data-part={step.key} data-known={step.amount !== null} data-total={step.kind === "total" ? "true" : undefined}>
                <span><span className="mx-sign" aria-hidden="true">{step.kind === "plus" ? "+" : step.kind === "minus" ? "−" : "="}</span>{step.kind === "minus" ? <span className="mx-visually-hidden">minus </span> : null}{step.label}</span>
                <span>{step.amount === null ? unknown(null) : text(step.amount)}</span>
              </li>
            ))}
          </ul>
          {missing.length ? <p className="mx-note" style={{ margin: 0 }} data-testid="order-profit-missing">Unknown, not 0. {missingWords(missing)}.{fixes.map((f) => <span key={f.href}> <Link className="mx-card-link" href={f.href}>{f.label}</Link></span>)}</p> : null}
          {p.row.returnNotChecked || p.returnLoss === null ? <p className="mx-note" style={{ margin: 0 }} data-testid="order-return-loss">What the return cost you is not known yet. <Link className="mx-card-link" href={`/app/finance?tab=expenses&view=settings&part=returns&month=${p.row.date.slice(0, 7)}`}>Check this return</Link></p>
            : p.returnLoss > 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="order-return-loss">The return cost you {text(p.returnLoss)} more. It is a line of its own in the profit statement.</p> : null}
          <p className="mx-note" style={{ margin: 0 }}>Before return losses, ads and expenses.</p>
        </>
      ) : null}
    </section>
  );
}

/* Everything Metrico knows about one order: the Shopify order line by line with its cost, what the profit statement counts for it, discounts, refunds, shipping and payment fees,
   the courier and its shipments, the customer, the region, and why it was attributed. Any section that could not be read says why: it is never 0. */
export function LiveOrderPanel({ storeId, orderId, timeZone, onOpenShipment }: { storeId: string; orderId: string; timeZone: string; onOpenShipment: (id: string) => void }) {
  const [d, setD] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<{ message: string; missing: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const money$ = useCanViewMoney();
  const { store } = useSession();
  useEffect(() => {
    let cancelled = false;
    setD(null); setError(null);
    getOrderDetail(storeId, orderId)
      .then((r) => { if (!cancelled) setD(r); })
      .catch((e: unknown) => { if (!cancelled) setError({ message: e instanceof Error ? e.message : "Could not load this order.", missing: typeof e === "object" && e !== null && (e as { status?: number }).status === 404 }); });
    return () => { cancelled = true; };
  }, [storeId, orderId, attempt]);
  if (error) return error.missing ? <EmptyState title="This order was not found" description="It may belong to another store, or it may not have synced yet." /> : <EmptyState title="Could not load this order" description={error.message} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!d) return <LoadingState />;
  const o = d.order, cur = o.currencyCode;
  const costs = d.costs.state === "AVAILABLE" ? d.costs.data : null;
  const codes = discountCodeList(o.discountCodes);
  const profit = d.profit.state === "AVAILABLE" ? d.profit.data : null;
  const goods = profit ? (profit.row.amounts.productCosts ?? null) : (costs?.totals.cogs.total ?? null);
  const timeline = timelineOf(d);
  const shopifyUrl = shopifyOrderUrl(store?.myshopifyDomain, o.shopifyOrderId);
  const outcome = d.courier.state === "AVAILABLE" ? d.courier.data.outcome : null;

  const variantLine = (l: OrderLine) => [l.variantTitle && l.variantTitle !== "Default Title" ? l.variantTitle : null, l.sku ? `SKU ${l.sku}` : null].filter(Boolean).join(" · ");

  return (
    <div className="mx-stack" data-testid="order-panel">
      <section className="mx-order-section" aria-label="Order">
        <div className="mx-order-head">
          <h3>{o.name}</h3>
          <ul className="mx-order-chips" aria-label="Status" data-testid="order-status-chips">
            <li><Badge tone={o.displayFinancialStatus === "PAID" ? "success" : "neutral"}>Payment: {label(o.displayFinancialStatus).toLowerCase()}</Badge></li>
            <li><Badge tone={o.displayFulfillmentStatus === "FULFILLED" ? "success" : "neutral"}>Fulfilment: {label(o.displayFulfillmentStatus).toLowerCase()}</Badge></li>
            {outcome ? <li><Badge tone={OUTCOME_LABEL[outcome].tone}>Delivery: {OUTCOME_LABEL[outcome].text.toLowerCase()}</Badge></li> : null}
          </ul>
          {o.isTest || d.flags.length ? (
            <ul className="mx-order-chips" aria-label="Flags" data-testid="order-flags">
              {o.isTest ? <li><Badge tone="neutral">Test order</Badge></li> : null}
              {d.flags.map((f) => <li key={f.code} data-code={f.code}><Badge tone={f.severity === "WARNING" ? "warning" : "neutral"}>{flagText(f.message)}</Badge></li>)}
            </ul>
          ) : null}
        </div>
        <dl className="mx-kv-grid mx-kv-grid-strong">
          <Row label="Placed">{when(o.shopifyCreatedAt, timeZone)}</Row>
          <Row label="Payment">{label(o.displayFinancialStatus)}</Row>
          <Row label="Fulfilment">{label(o.displayFulfillmentStatus)}</Row>
        </dl>
        <dl className="mx-kv-grid">
          <Row label="Sales channel">{o.sourceName ? channelText(o.sourceName) : <span className="mx-note">Not recorded</span>}</Row>
          <Row label="Currency">{o.currencyCode}{o.presentmentCurrencyCode && o.presentmentCurrencyCode !== o.currencyCode ? <span className="mx-note"> (customer saw {o.presentmentCurrencyCode})</span> : null}</Row>
          <Row label="Processed">{when(o.processedAt, timeZone)}</Row>
          <Row label="Last updated">{when(o.shopifyUpdatedAt, timeZone)}</Row>
          {o.cancelledAt ? <Row label="Cancelled">{when(o.cancelledAt, timeZone)}{o.cancelReason ? <span className="mx-note"> · {label(o.cancelReason)}</span> : null}</Row> : null}
        </dl>
      </section>

      {money$ ? (
        <section aria-label="Summary" data-testid="order-summary">
          <div className="mx-grid">
            <KpiTile label="Order total" state={num(o.currentTotalAmount) === null ? { kind: "unknown" } : { kind: "number", value: num(o.currentTotalAmount)! }} format={(n) => money(n, cur)} hint={o.currentSubtotalLineItemsQuantity !== null ? unitsText(o.currentSubtotalLineItemsQuantity) : undefined} />
            <KpiTile label="Product costs" state={goods === null ? { kind: "unknown" } : { kind: "number", value: goods }} format={profit ? profitText(profit) : (n) => money(n, cur)} hint={profit?.row.delivery === "NOT_DELIVERED" ? "Not sold, so not counted" : costs ? coverageText(costs.totals.cogs) : undefined} />
            {profit ? <KpiTile label={profitLabel(profit)} state={profit.row.amounts.profit == null ? { kind: "unknown" } : { kind: "number", value: profit.row.amounts.profit }} format={profitText(profit)} hint={missingWords(missingOf(profit)) ?? "Before ads and expenses"} /> : null}
          </div>
        </section>
      ) : null}

      <section className="mx-order-section" aria-label="Customer" data-testid="order-customer">
        <h3 className="mx-section-title">Customer</h3>
        <dl className="mx-kv-grid">
          <Row label="New or returning">{d.customer.kind === "UNKNOWN" ? unknown(d.customer.reason) : <Badge tone={d.customer.kind === "NEW" ? "info" : "success"}>{d.customer.kind === "NEW" ? "New customer" : "Returning customer"}</Badge>}</Row>
          <Row label="Order number for this customer">{d.customer.orderNumber === null ? unknown(d.customer.reason) : qty(d.customer.orderNumber)}</Row>
          <Row label="Days from first visit to order">{d.customer.daysToConversion === null ? unknown("Not enough visit data") : qty(d.customer.daysToConversion)}</Row>
        </dl>
        {d.customer.kind === "UNKNOWN" ? <p className="mx-note" style={{ margin: 0 }}>{d.customer.reason}</p> : null}
        <p className="mx-note" style={{ margin: 0 }}>Metrico does not store who the customer is: no name, email, phone or address.</p>
      </section>

      <section className="mx-order-section" aria-label="Money" data-testid="order-money">
        <h3 className="mx-section-title">Money</h3>
        {!money$ ? <RestrictedState title="Order money" what="Items, discounts, shipping charged, tax and the order total." /> : (
          <>
        <dl className="mx-kv-grid">
          <Row label="Items">{money(o.currentSubtotalAmount, cur)}{o.currentSubtotalLineItemsQuantity !== null ? <span className="mx-note"> · {unitsText(o.currentSubtotalLineItemsQuantity)}</span> : null}</Row>
          <Row label="Discounts">{money(o.currentTotalDiscountsAmount, cur)}</Row>
          <Row label="Shipping charged">{money(o.currentShippingAmount, cur)}</Row>
          <Row label="Tax">{money(o.currentTotalTaxAmount, cur)}</Row>
          <Row label="Total">{money(o.currentTotalAmount, cur)}</Row>
          <Row label="Refunded units">{o.refunds === null ? <RestrictedValue /> : qty(refundedUnits(o.refunds))}</Row>
        </dl>
        {codes.length ? <p style={{ margin: 0 }} data-testid="order-codes">Discount codes: {codes.map((c) => <Badge key={c} tone="neutral">{c}</Badge>)}</p> : <p className="mx-note" style={{ margin: 0 }}>No discount code was used.</p>}
          </>
        )}
      </section>

      <section className="mx-order-section" aria-label="Items" data-testid="order-lines">
        <h3 className="mx-section-title">Items and cost</h3>
        {d.costs.state === "UNAVAILABLE" ? <Unavailable s={d.costs} name="costs" /> : null}
        {o.lineItems.length === 0 ? <EmptyState title="No items" /> : (
          <ul className="mx-order-lines" aria-label="Order items">
            {o.lineItems.map((l) => {
              const all = allocationText(l.discountAllocations, cur), v = variantLine(l);
              // One discount that only repeats the amount beside it adds nothing.
              const a = all.length === 1 && all[0] === money(lineDiscount(l), cur) ? [] : all;
              const lc = costFor(costs, l);
              const cost = lc?.cogs.status === "KNOWN" && lc.cogs.total !== null ? lc.cogs.total : null;
              return (
                <li key={l.id} data-line={l.id} className="mx-order-line-rich">
                  <span className="mx-line-media"><ProductImage productId={l.product?.id ?? null} title={l.title} size="md" /></span>
                  <div><span className="mx-line-title">{l.title}</span>{v ? <span className="mx-note"> · {v}</span> : null}</div>
                  <div className="mx-line-total">{money$ ? money(lineNet(l), cur) : null}</div>
                  <div className="mx-line-sub">
                    <span title={`Ordered ${l.quantity}, now ${l.currentQuantity}${l.refundableQuantity === null ? "" : `, refundable ${l.refundableQuantity}`}`}>{qty(l.quantity)}{money$ ? <> × {money(l.originalUnitPrice, cur)}</> : null}{l.currentQuantity !== l.quantity ? ` (now ${qty(l.currentQuantity)})` : ""}</span>
                    {money$ ? <span>Discount: {lineDiscount(l) === null ? unknown(null) : money(lineDiscount(l), cur)}{a.length ? ` (Shopify lists ${a.join(" · ")})` : ""}</span> : null}
                    {money$ && l.netTax !== undefined ? <span data-testid="line-vat">VAT in the price, not counted as sales: {l.netTax === null ? unknown("The VAT of this order is not read from Shopify yet.") : money(l.netTax, cur)}</span> : null}
                  </div>
                  {money$ ? (
                    <ul className="mx-line-chips" aria-label="Cost">
                      <li className="mx-line-chip" data-chip="cost"><span>Cost</span><strong>{cost === null ? unknown(lc ? costReason(lc.cogs.reason) : "No cost was returned for this line.") : money(cost, cur)}</strong>{lc?.cogs.source ? <span>{lc.cogs.source === "MANUAL" ? "set in Metrico" : lc.cogs.source === "STOCK_ORDER" ? "from your stock order" : "from Shopify"}</span> : null}</li>
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {costs && money$ ? (
          <dl className="mx-kv-grid" data-testid="order-cogs">
            <Row label="Order COGS">{costs.totals.cogs.total === null ? unknown(coverageText(costs.totals.cogs)) : money(costs.totals.cogs.total, costs.currency)}</Row>
            {costs.totals.cogs.status === "INCOMPLETE" ? <Row label="Known part of COGS">{`At least ${money(costs.totals.cogs.knownSubtotal, costs.currency)}`}</Row> : null}
            <Row label="Cost coverage">{coverageText(costs.totals.cogs)}</Row>
            {Object.entries(costs.totals.otherByCategory).map(([k, v]) => <Row key={k} label={label(k)}>{money(v, costs.currency)}</Row>)}
            {costs.totals.unknownItems > 0 ? <Row label="Custom costs with no amount">{qty(costs.totals.unknownItems)}</Row> : null}
          </dl>
        ) : null}
        {costs && money$ && costs.orderItems.length ? <ul className="mx-plain" aria-label="Other costs on this order">{costs.orderItems.map((i) => <li key={i.itemKey ?? i.name} className="mx-note">{i.name} ({label(i.category)}): {i.amount === null ? <UnknownValue /> : money(i.amount, costs.currency)}</li>)}</ul> : null}
      </section>

      {money$ ? <OrderProfitSection s={d.profit} /> : null}

      <section className="mx-order-section" aria-label="Refunds" data-testid="order-refunds">
        <h3 className="mx-section-title">Refunds and returns</h3>
        {o.refunds === null ? <RestrictedValue /> : o.refunds.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No refunds on this order.</p> : o.refunds.map((r) => (
          <div key={r.id} className="mx-stack" data-testid={`refund-${r.id}`}>
            <p style={{ margin: 0 }}><strong>{money(r.totalRefunded, r.currencyCode ?? cur)}</strong> <span className="mx-note">refunded {when(r.processedAt ?? r.shopifyCreatedAt, timeZone)}</span></p>
            <ul className="mx-order-lines" aria-label={`Refund lines ${r.id}`}>
              {r.lineItems.map((l) => (
                <li key={l.id}>
                  <div className="mx-line-title">{o.lineItems.find((x) => x.id === l.orderLineItemId)?.title ?? <span className="mx-note">Not matched</span>}</div>
                  <div className="mx-line-total">{money(l.subtotal, r.currencyCode ?? cur)}</div>
                  <div className="mx-line-sub">
                    <span>{qty(l.quantity)} {l.quantity === 1 ? "unit" : "units"}</span>
                    <span>Tax: {money(l.tax, r.currencyCode ?? cur)}</span>
                    <span>Back in stock: {l.restocked === null ? unknown(null) : l.restocked ? `Yes${l.location ? ` · ${l.location.name}` : ""}` : "No"}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="mx-order-section" aria-label="Shipping cost" data-testid="order-shipping">
        <h3 className="mx-section-title">Shipping cost</h3>
        {!money$ ? <RestrictedState title="Shipping cost" what="What shipping cost you and the profit or loss on it." /> : (
          <>
        {d.shipping.state === "UNAVAILABLE" ? <Unavailable s={d.shipping} name="shipping" /> : (
          <>
            <dl className="mx-kv-grid">
              <Row label="Source">{d.shipping.data.sourceLabel}</Row>
              <Row label="Charged to the customer">{d.shipping.data.charged === null ? unknown("Shopify gave no shipping amount") : money(d.shipping.data.charged, cur)}</Row>
              <Row label="Cost to you">{d.shipping.data.cost === null ? unknown(d.shipping.data.reason ? label(d.shipping.data.reason) : null) : money(d.shipping.data.cost, cur)}</Row>
              <Row label="Profit or loss">{d.shipping.data.profitLoss === null ? unknown(d.shipping.data.reason ? label(d.shipping.data.reason) : null) : money(d.shipping.data.profitLoss, cur)}</Row>
            </dl>
            {d.shipping.data.status === "UNKNOWN" ? <p className="mx-note" style={{ margin: 0 }} data-testid="shipping-reason">Unknown, not 0: {label(d.shipping.data.reason)}.</p> : null}
          </>
        )}
          </>
        )}
      </section>

      <section className="mx-order-section" aria-label="Payment fees" data-testid="order-fees">
        <h3 className="mx-section-title">Payment fees</h3>
        {!money$ ? <RestrictedState title="Payment fees" what="The payment gateway fees on this order." /> : (
          <>
        {d.paymentFees.state === "UNAVAILABLE" ? <Unavailable s={d.paymentFees} name="fees" /> : (
          <>
            {d.paymentFees.data.lines.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No payment gateway was recorded for this order.</p> : (
              <ul className="mx-plain">{d.paymentFees.data.lines.map((l) => (
                <li key={l.gatewayKey} data-source={l.source}><strong>{l.gatewayName}</strong> <Badge tone={feeSourceTone(l.source)}>{feeSourceText(l.source, l.gatewayName)}</Badge> {l.amount === null ? unknown(feeReason(l.reason)) : money(l.amount, l.currencyCode)}{l.reason ? <span className="mx-note"> {feeReason(l.reason)}</span> : null}{l.fallbackFromActual ? <span className="mx-note"> An estimate stands in because no actual fee was reported.</span> : null}</li>
              ))}</ul>
            )}
            <p style={{ margin: 0 }} data-testid="fees-total">Total: {d.paymentFees.data.total === null ? <>At least {money(d.paymentFees.data.knownSubtotal, cur)} <span className="mx-note">(some fees are Unknown)</span></> : money(d.paymentFees.data.total, cur)}</p>
          </>
        )}
          </>
        )}
      </section>

      <section className="mx-order-section" aria-label="Delivery" data-testid="order-courier">
        <h3 className="mx-section-title">Delivery</h3>
        {d.courier.state === "UNAVAILABLE" ? <Unavailable s={d.courier} name="courier" /> : (
          <>
            <p style={{ margin: 0 }}><Badge tone={OUTCOME_LABEL[d.courier.data.outcome].tone}>{OUTCOME_LABEL[d.courier.data.outcome].text}</Badge>{d.courier.data.customerReturn !== "NONE" ? <> <Badge tone="warning">{d.courier.data.customerReturn === "COMPLETED" ? "Customer return completed" : "Customer return on its way"}</Badge></> : null}</p>
            {d.courier.data.shipments.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No courier shipment is linked to this order.</p> : (
              <ul className="mx-order-lines" aria-label="Order shipments">
                {d.courier.data.shipments.map((s: OrderShipment) => (
                  <li key={s.id}>
                    <div><button type="button" className="mx-link-button" onClick={() => onOpenShipment(s.id)} data-testid={`shipment-${s.id}`}>{s.trackingNumber ?? s.merchantReference ?? s.providerShipmentId ?? s.id.slice(0, 8)}</button></div>
                    <div className="mx-line-total">{label(s.status)}</div>
                    <div className="mx-line-sub"><span>{label(s.kind)}</span><span>Since {when(s.statusOccurredAt, timeZone)}</span>{s.successorShipmentId ? <span>Replaced by a newer shipment</span> : null}</div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <section className="mx-order-section" aria-label="Region" data-testid="order-region">
        <h3 className="mx-section-title">Region</h3>
        {d.region.state === "UNAVAILABLE" ? <Unavailable s={d.region} name="region" /> : (
          <dl className="mx-kv-grid">
            <Row label="Region">{d.region.data.regionKey ?? unknown("The shipping region could not be matched")}</Row>
            <Row label="Match">{label(d.region.data.status)}{d.region.data.method ? <span className="mx-note"> · {label(d.region.data.method)}</span> : null}</Row>
            <Row label="Country">{d.region.data.countryCode ?? <span className="mx-note">Not recorded</span>}</Row>
            <Row label="Province as Shopify has it">{d.region.data.rawProvince ?? <span className="mx-note">Not recorded</span>}{d.region.data.rawProvinceCode ? <span className="mx-note"> ({d.region.data.rawProvinceCode})</span> : null}</Row>
            <Row label="City as Shopify has it">{d.region.data.rawCity ?? <span className="mx-note">Not recorded</span>}</Row>
          </dl>
        )}
      </section>


      <section className="mx-order-section" aria-label="Timeline" data-testid="order-timeline">
        <h3 className="mx-section-title">Timeline</h3>
        <ol className="mx-timeline">
          {timeline.map((e, i) => <li key={`${e.at}-${i}`}><strong>{e.label}</strong> <span className="mx-note">{when(e.at, timeZone)}{e.detail ? ` · ${e.detail}` : ""}</span> <Badge tone="neutral">{e.source}</Badge></li>)}
          {d.courier.state === "AVAILABLE" && d.courier.data.shipments.length === 0 ? <li><strong>Delivery</strong> <Badge tone="info">Not known</Badge> <span className="mx-note">No courier shipment is linked to this order.</span></li> : null}
        </ol>
      </section>
      {shopifyUrl ? <a className="mx-card-link" href={shopifyUrl} target="_blank" rel="noreferrer" data-testid="order-shopify-link">Open this order in Shopify</a> : null}
    </div>
  );
}
