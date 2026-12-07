"use client";

import { useEffect, useState } from "react";
import { Badge, Button, DataTable, EmptyState, type Column } from "@/shared/design-system";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getOrderDetail, type OrderDetail, type OrderLine, type OrderShipment, type Section } from "../order-detail.api";
import { FEE_SOURCE, OUTCOME_LABEL, allocationText, costFor, coverageText, discountCodeList, feeReason, label, lineMargin, money, num, qty, refundedUnits } from "../order-detail.model";

const unknown = (why: string | null) => <span className="mx-unknown" data-value-state="unknown" title={why ?? undefined}>Unknown</span>;
const Row = ({ label: l, children }: { label: string; children: React.ReactNode }) => <div><dt>{l}</dt><dd>{children}</dd></div>;
const when = (iso: string | null | undefined, tz: string) => (iso ? formatStoreDate(iso, tz, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : <span className="mx-note">Not recorded</span>);

/** A section that could not be read says why instead of showing a number. */
function Unavailable({ s, name }: { s: Extract<Section<unknown>, { state: "UNAVAILABLE" }>; name: string }) {
  return <p className="mx-note" style={{ margin: 0 }} data-testid={`unavailable-${name}`} data-code={s.code}>{unknown(s.reason)} {s.reason}</p>;
}

/* Everything Metrico knows about one order: the Shopify order line by line with cost and margin, discounts, refunds, shipping and payment fees,
   the courier and its shipments, the customer, the region, and why it was attributed. Any section that could not be read says why: it is never 0. */
export function LiveOrderPanel({ storeId, orderId, timeZone, onOpenShipment }: { storeId: string; orderId: string; timeZone: string; onOpenShipment: (id: string) => void }) {
  const [d, setD] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<{ message: string; missing: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setD(null); setError(null);
    getOrderDetail(storeId, orderId)
      .then((r) => { if (!cancelled) setD(r); })
      .catch((e: unknown) => { if (!cancelled) setError({ message: e instanceof Error ? e.message : "Could not load this order.", missing: typeof e === "object" && e !== null && (e as { status?: number }).status === 404 }); });
    return () => { cancelled = true; };
  }, [storeId, orderId, attempt]);
  if (error) return error.missing ? <EmptyState title="This order was not found" description="It may belong to another store, or it may not have synced yet." /> : <EmptyState title="Could not load this order" description={error.message} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!d) return <EmptyState title="Loading…" />;
  const o = d.order, cur = o.currencyCode;
  const costs = d.costs.state === "AVAILABLE" ? d.costs.data : null;
  const codes = discountCodeList(o.discountCodes);

  // Four columns so the table fits the panel: what was bought (with quantity and unit price), what it came to, what it cost, what was left.
  const lineCols: Column<OrderLine>[] = [
    { key: "t", header: "Item", render: (l) => <span className="mx-pcell-text"><span className="mx-pcell-title">{l.title}</span><span className="mx-pcell-sub">{[l.variantTitle && l.variantTitle !== "Default Title" ? l.variantTitle : null, l.sku ? `SKU ${l.sku}` : null].filter(Boolean).join(" · ") || "No SKU"}</span><span className="mx-pcell-sub" title={`Ordered ${l.quantity}, now ${l.currentQuantity}, refundable ${l.refundableQuantity}`}>{qty(l.quantity)} × {money(l.originalUnitPrice, cur)}{l.currentQuantity !== l.quantity ? ` (${qty(l.currentQuantity)} now)` : ""}</span></span> },
    { key: "r", header: "Line total", align: "end", render: (l) => { const a = allocationText(l.discountAllocations, cur); return <span>{money(l.discountedTotal, cur)}<span className="mx-note" style={{ display: "block" }}>{num(l.totalDiscount) === null ? "Discount Unknown" : num(l.totalDiscount) === 0 ? "No discount" : `${money(l.totalDiscount, cur)} off${a.length ? ` · ${a.join(" · ")}` : ""}`}</span></span>; } },
    { key: "c", header: "Cost (COGS)", align: "end", render: (l) => { const c = costFor(costs, l); return c?.cogs.status === "KNOWN" && c.cogs.total !== null ? <span>{money(c.cogs.total, cur)}{c.cogs.source ? <span className="mx-note" style={{ display: "block" }}>{c.cogs.source === "MANUAL" ? "Set in Metrico" : "From Shopify"}</span> : null}</span> : unknown(c ? lineMargin(l, c).reason : (d.costs.state === "UNAVAILABLE" ? d.costs.reason : "No cost was returned for this line.")); } },
    { key: "m", header: "Margin", align: "end", render: (l) => { const m = lineMargin(l, costFor(costs, l)); return m.amount === null ? unknown(m.reason) : <span data-negative={m.amount < 0}>{money(m.amount, cur)}</span>; } },
  ];

  return (
    <div className="mx-stack" data-testid="order-panel">
      <section aria-label="Order">
        <h3 className="mx-section-title">{o.name} {o.isTest ? <Badge tone="neutral">Test order</Badge> : null}</h3>
        {d.flags.length ? <ul className="mx-plain" aria-label="Flags" data-testid="order-flags" style={{ display: "flex", flexWrap: "wrap", gap: "var(--mx-space-2)" }}>{d.flags.map((f) => <li key={f.code} data-code={f.code}><Badge tone={f.severity === "WARNING" ? "warning" : "neutral"}>{f.message}</Badge></li>)}</ul> : null}
        <dl className="mx-finding-meta mx-meta-natural">
          <Row label="Placed">{when(o.shopifyCreatedAt, timeZone)}</Row>
          <Row label="Processed">{when(o.processedAt, timeZone)}</Row>
          <Row label="Last updated">{when(o.shopifyUpdatedAt, timeZone)}</Row>
          <Row label="Payment">{label(o.displayFinancialStatus)}</Row>
          <Row label="Fulfilment">{label(o.displayFulfillmentStatus)}</Row>
          <Row label="Sales channel">{o.sourceName ?? <span className="mx-note">Not recorded</span>}</Row>
          <Row label="Currency">{o.currencyCode}{o.presentmentCurrencyCode && o.presentmentCurrencyCode !== o.currencyCode ? <span className="mx-note"> (customer saw {o.presentmentCurrencyCode})</span> : null}</Row>
          {o.cancelledAt ? <Row label="Cancelled">{when(o.cancelledAt, timeZone)}{o.cancelReason ? <span className="mx-note"> · {label(o.cancelReason)}</span> : null}</Row> : null}
        </dl>
      </section>

      <section aria-label="Customer" data-testid="order-customer">
        <h3 className="mx-section-title">Customer</h3>
        <dl className="mx-finding-meta mx-meta-natural">
          <Row label="New or returning">{d.customer.kind === "UNKNOWN" ? unknown(d.customer.reason) : <Badge tone={d.customer.kind === "NEW" ? "info" : "success"}>{d.customer.kind === "NEW" ? "New customer" : "Returning customer"}</Badge>}</Row>
          <Row label="Order number for this customer">{d.customer.orderNumber === null ? unknown(d.customer.reason) : qty(d.customer.orderNumber)}</Row>
          <Row label="Days from first visit to order">{d.customer.daysToConversion === null ? unknown("Not enough visit data") : qty(d.customer.daysToConversion)}</Row>
        </dl>
        {d.customer.kind === "UNKNOWN" ? <p className="mx-note" style={{ margin: 0 }}>{d.customer.reason}</p> : null}
        <p className="mx-note" style={{ margin: 0 }}>Metrico does not store who the customer is: no name, email, phone or address.</p>
      </section>

      <section aria-label="Money" data-testid="order-money">
        <h3 className="mx-section-title">Money</h3>
        <dl className="mx-finding-meta mx-meta-natural">
          <Row label="Items">{money(o.currentSubtotalAmount, cur)}{o.currentSubtotalLineItemsQuantity !== null ? <span className="mx-note"> · {qty(o.currentSubtotalLineItemsQuantity)} units</span> : null}</Row>
          <Row label="Discounts">{money(o.currentTotalDiscountsAmount, cur)}</Row>
          <Row label="Shipping charged">{money(o.currentShippingAmount, cur)}</Row>
          <Row label="Tax">{money(o.currentTotalTaxAmount, cur)}</Row>
          <Row label="Total">{money(o.currentTotalAmount, cur)}</Row>
          <Row label="Refunded units">{qty(refundedUnits(o.refunds))}</Row>
        </dl>
        {codes.length ? <p style={{ margin: 0 }} data-testid="order-codes">Discount codes: {codes.map((c) => <Badge key={c} tone="neutral">{c}</Badge>)}</p> : <p className="mx-note" style={{ margin: 0 }}>No discount code was used.</p>}
      </section>

      <section aria-label="Items" data-testid="order-lines">
        <h3 className="mx-section-title">Items, cost and margin</h3>
        {d.costs.state === "UNAVAILABLE" ? <Unavailable s={d.costs} name="costs" /> : null}
        <DataTable caption="Order items" rows={o.lineItems} rowKey={(l) => l.id} columns={lineCols} empty={<EmptyState title="No items" />} />
        {costs ? (
          <dl className="mx-finding-meta mx-meta-natural" data-testid="order-cogs">
            <Row label="Order COGS">{costs.totals.cogs.total === null ? unknown(coverageText(costs.totals.cogs)) : money(costs.totals.cogs.total, costs.currency)}</Row>
            {costs.totals.cogs.status === "INCOMPLETE" ? <Row label="Known part of COGS">{`At least ${money(costs.totals.cogs.knownSubtotal, costs.currency)}`}</Row> : null}
            <Row label="Cost coverage">{coverageText(costs.totals.cogs)}</Row>
            {Object.entries(costs.totals.otherByCategory).map(([k, v]) => <Row key={k} label={label(k)}>{money(v, costs.currency)}</Row>)}
            {costs.totals.unknownItems > 0 ? <Row label="Custom costs with no amount">{qty(costs.totals.unknownItems)}</Row> : null}
          </dl>
        ) : null}
        {costs && costs.orderItems.length ? <ul className="mx-plain" aria-label="Other costs on this order">{costs.orderItems.map((i) => <li key={i.itemKey ?? i.name} className="mx-note">{i.name} ({label(i.category)}): {i.amount === null ? "Unknown" : money(i.amount, costs.currency)}</li>)}</ul> : null}
      </section>

      <section aria-label="Refunds" data-testid="order-refunds">
        <h3 className="mx-section-title">Refunds and returns</h3>
        {o.refunds.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No refunds on this order.</p> : o.refunds.map((r) => (
          <div key={r.id} className="mx-stack" data-testid={`refund-${r.id}`}>
            <p style={{ margin: 0 }}><strong>{money(r.totalRefunded, r.currencyCode ?? cur)}</strong> <span className="mx-note">refunded {when(r.processedAt ?? r.shopifyCreatedAt, timeZone)}</span></p>
            <DataTable caption={`Refund lines ${r.id}`} rows={r.lineItems} rowKey={(l) => l.id} columns={[
              { key: "i", header: "Item", render: (l) => o.lineItems.find((x) => x.id === l.orderLineItemId)?.title ?? <span className="mx-note">Not matched</span> },
              { key: "q", header: "Units", align: "end", render: (l) => qty(l.quantity) },
              { key: "s", header: "Amount", align: "end", render: (l) => money(l.subtotal, r.currencyCode ?? cur) },
              { key: "t", header: "Tax", align: "end", render: (l) => money(l.tax, r.currencyCode ?? cur) },
              { key: "r", header: "Back in stock", render: (l) => (l.restocked === null ? unknown(null) : l.restocked ? `Yes${l.location ? ` · ${l.location.name}` : ""}` : "No") },
            ]} />
          </div>
        ))}
      </section>

      <section aria-label="Shipping cost" data-testid="order-shipping">
        <h3 className="mx-section-title">Shipping cost</h3>
        {d.shipping.state === "UNAVAILABLE" ? <Unavailable s={d.shipping} name="shipping" /> : (
          <>
            <dl className="mx-finding-meta mx-meta-natural">
              <Row label="Source">{d.shipping.data.sourceLabel}</Row>
              <Row label="Charged to the customer">{d.shipping.data.charged === null ? unknown("Shopify gave no shipping amount") : money(d.shipping.data.charged, cur)}</Row>
              <Row label="Cost to you">{d.shipping.data.cost === null ? unknown(d.shipping.data.reason ? label(d.shipping.data.reason) : null) : money(d.shipping.data.cost, cur)}</Row>
              <Row label="Profit or loss">{d.shipping.data.profitLoss === null ? unknown(d.shipping.data.reason ? label(d.shipping.data.reason) : null) : money(d.shipping.data.profitLoss, cur)}</Row>
            </dl>
            {d.shipping.data.status === "UNKNOWN" ? <p className="mx-note" style={{ margin: 0 }} data-testid="shipping-reason">Unknown, not 0: {label(d.shipping.data.reason)}.</p> : null}
          </>
        )}
      </section>

      <section aria-label="Payment fees" data-testid="order-fees">
        <h3 className="mx-section-title">Payment fees</h3>
        {d.paymentFees.state === "UNAVAILABLE" ? <Unavailable s={d.paymentFees} name="fees" /> : (
          <>
            {d.paymentFees.data.lines.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No payment gateway was recorded for this order.</p> : (
              <ul className="mx-plain">{d.paymentFees.data.lines.map((l) => (
                <li key={l.gatewayKey} data-source={l.source}><strong>{l.gatewayName}</strong> <Badge tone={FEE_SOURCE[l.source]?.tone ?? "neutral"}>{FEE_SOURCE[l.source]?.text ?? l.source}</Badge> {l.amount === null ? unknown(feeReason(l.reason)) : money(l.amount, l.currencyCode)}{l.reason ? <span className="mx-note"> {feeReason(l.reason)}</span> : null}{l.fallbackFromActual ? <span className="mx-note"> An estimate stands in because no actual fee was reported.</span> : null}</li>
              ))}</ul>
            )}
            <p style={{ margin: 0 }} data-testid="fees-total">Total: {d.paymentFees.data.total === null ? <>At least {money(d.paymentFees.data.knownSubtotal, cur)} <span className="mx-note">(some fees are Unknown)</span></> : money(d.paymentFees.data.total, cur)}</p>
          </>
        )}
      </section>

      <section aria-label="Delivery" data-testid="order-courier">
        <h3 className="mx-section-title">Delivery</h3>
        {d.courier.state === "UNAVAILABLE" ? <Unavailable s={d.courier} name="courier" /> : (
          <>
            <p style={{ margin: 0 }}><Badge tone={OUTCOME_LABEL[d.courier.data.outcome].tone}>{OUTCOME_LABEL[d.courier.data.outcome].text}</Badge>{d.courier.data.customerReturn !== "NONE" ? <> <Badge tone="warning">{d.courier.data.customerReturn === "COMPLETED" ? "Customer return completed" : "Customer return on its way"}</Badge></> : null}</p>
            {d.courier.data.shipments.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No courier shipment is linked to this order.</p> : (
              <DataTable caption="Order shipments" rows={d.courier.data.shipments} rowKey={(s) => s.id} columns={[
                { key: "t", header: "Shipment", render: (s: OrderShipment) => <button type="button" className="mx-link-button" onClick={() => onOpenShipment(s.id)} data-testid={`shipment-${s.id}`}>{s.trackingNumber ?? s.merchantReference ?? s.providerShipmentId ?? s.id.slice(0, 8)}</button> },
                { key: "k", header: "Kind", render: (s: OrderShipment) => label(s.kind) },
                { key: "s", header: "Status", render: (s: OrderShipment) => label(s.status) },
                { key: "w", header: "Since", render: (s: OrderShipment) => when(s.statusOccurredAt, timeZone) },
                { key: "r", header: "", render: (s: OrderShipment) => (s.successorShipmentId ? <span className="mx-note">Replaced by a newer shipment</span> : "") },
              ]} />
            )}
          </>
        )}
      </section>

      <section aria-label="Region" data-testid="order-region">
        <h3 className="mx-section-title">Region</h3>
        {d.region.state === "UNAVAILABLE" ? <Unavailable s={d.region} name="region" /> : (
          <dl className="mx-finding-meta mx-meta-natural">
            <Row label="Region">{d.region.data.regionKey ?? unknown("The shipping region could not be matched")}</Row>
            <Row label="Match">{label(d.region.data.status)}{d.region.data.method ? <span className="mx-note"> · {label(d.region.data.method)}</span> : null}</Row>
            <Row label="Country">{d.region.data.countryCode ?? <span className="mx-note">Not recorded</span>}</Row>
            <Row label="Province as Shopify has it">{d.region.data.rawProvince ?? <span className="mx-note">Not recorded</span>}{d.region.data.rawProvinceCode ? <span className="mx-note"> ({d.region.data.rawProvinceCode})</span> : null}</Row>
            <Row label="City as Shopify has it">{d.region.data.rawCity ?? <span className="mx-note">Not recorded</span>}</Row>
          </dl>
        )}
      </section>

    </div>
  );
}
