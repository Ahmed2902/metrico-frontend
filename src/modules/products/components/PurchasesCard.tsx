"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, LoadingState, UnknownValue, figure } from "@/shared/design-system";
import { FilterChips } from "@/shared/design-system/kit";
import { formatStoreDate } from "@/shared/lib/store-time";
import { setPaymentPaid, setPurchaseStatus, type Payment, type Purchase, type PurchaseList, type PurchaseStatus } from "../buying-plan.api";
import { money, NO_SUPPLIER, PAYMENT_LABEL, STATUS, count, isOpen, isUnsure, noDueDateReason, pastDateError, paymentState, profitUse, refusedText, totalReason, unitCostLabel, whenText } from "../buying-plan.model";
import type { useRead } from "./useRead";

export const PURCHASES_PER_PAGE = 10;
export type PurchaseQuery = { status: PurchaseStatus | ""; page: number };
const FILTERS = [{ id: "", label: "All", count: null }, ...(Object.keys(STATUS) as PurchaseStatus[]).map((id) => ({ id, label: STATUS[id].text, count: null }))];
const day = (d: string) => formatStoreDate(d, "UTC");
type Common = { storeId: string; demo: boolean; canEdit: boolean; today: string; now: () => string; onSaved: (p: Purchase) => void; onUnsure: () => void; onEdit: (p: Purchase) => void; onPayments: (p: Purchase) => void; onCosts: (p: Purchase) => void; /** A form is open, so nothing here may take the keyboard. */ formOpen: () => boolean };
type CardProps = Common & { list: ReturnType<typeof useRead<PurchaseList>>; query: PurchaseQuery; onQuery: (q: PurchaseQuery) => void; onNew: () => void; /** A new purchase whose save got no clear answer. */ kept: { open: () => void; discard: () => void } | null };

/** Purchases planned, ordered, received or cancelled, with what is still to pay. Nothing is ever deleted. */
export function PurchasesCard({ list, query: { status, page }, onQuery, onNew, kept, ...rest }: CardProps) {
  const { demo, canEdit } = rest;
  const d = list.data;
  const pages = d ? Math.max(1, Math.ceil(d.pagination.total / d.pagination.limit)) : 1;
  // The last purchase of a page can leave it, for example when it is cancelled under a filter.
  useEffect(() => { if (d && !list.busy && page > pages) onQuery({ status, page: pages }); }, [d, list.busy, page, pages, status, onQuery]);
  if (list.missing) return null;
  return (
    <Card title="Purchases" money actions={canEdit ? <Button disabled={demo} onClick={onNew}>New purchase</Button> : null}>
      <div className="mx-stack" data-testid="purchases" aria-busy={list.busy}>
        {kept ? (
          <div className="mx-buy-kept" role="status" data-testid="kept-purchase">
            <p><strong>Your last new purchase may or may not have been saved.</strong> Look for it in this list. If it is not here, open it again and save.</p>
            <div className="mx-row"><Button disabled={list.busy} onClick={kept.open}>Open it again</Button><Button variant="ghost" onClick={kept.discard}>Discard it</Button></div>
          </div>
        ) : null}
        <FilterChips ariaLabel="Show purchases" chips={FILTERS} value={status} onChange={(id) => onQuery({ status: id as PurchaseStatus | "", page: 1 })} />
        {list.error ? <EmptyState title="Could not load the purchases" description={list.error} action={<Button onClick={list.retry}>Try again</Button>} /> : !d ? <LoadingState /> : d.items.length === 0 ? (
          <EmptyState title={status ? `No ${STATUS[status].text.toLowerCase()} purchases` : "No purchases yet"} description={status ? "Choose All to see every purchase." : "Create one from a supplier in the list above."} />
        ) : <ul className="mx-plain mx-buy-list">{d.items.map((p) => <PurchaseRow key={p.id} purchase={p} reading={list.busy} {...rest} />)}</ul>}
        {pages > 1 ? (
          <div className="mx-row mx-pager" role="navigation" aria-label="Purchase pages">
            <Button disabled={page <= 1} onClick={() => onQuery({ status, page: page - 1 })}>Previous</Button>
            <span className="mx-note">Page {page} of {pages} · {count(d!.pagination.total, "purchase")}</span>
            <Button disabled={page >= pages} onClick={() => onQuery({ status, page: page + 1 })}>Next</Button>
          </div>
        ) : null}
      </div>
    </Card>
  );
}

/** One purchase with its payments and its next step. */
export function PurchaseRow({ purchase: p, reading, storeId, demo, canEdit, today, now, onSaved, onUnsure, onEdit, onPayments, onCosts, formOpen, inPanel = false }: Common & { purchase: Purchase; /** In the panel of the cost, which already says the details. */ inPanel?: boolean; /** The list is being read again, so what is on screen may be old. */ reading: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Empty until it is changed, so a page left open past midnight still says today.
  const [date, setDate] = useState<string | null>(null);
  const name = p.supplierName ?? NO_SUPPLIER;
  const who = `${name}, order date ${day(p.orderDate)}`;
  const locked = demo || busy || reading;
  const run = async (write: () => Promise<Purchase>) => {
    setBusy(true); setError(null);
    try {
      const next = await write();
      // The button that was pressed goes away, so the keyboard stays on this purchase, unless it has moved somewhere else since.
      const row = document.getElementById(`purchase-${p.id}`), at = document.activeElement;
      if (!formOpen() && (at === document.body || row?.contains(at))) row?.focus({ preventScroll: true });
      setDate(null); onSaved(next);
    } catch (e) { setError(isUnsure(e) ? "The connection failed, so this may or may not have been saved. Check this purchase before you try again." : refusedText(e)); if (isUnsure(e)) onUnsure(); } finally { setBusy(false); }
  };
  const dated = (chosen: string | null, write: (d: string) => Promise<Purchase>) => {
    const d = chosen ?? now(), wrong = pastDateError(d, now());
    if (wrong) setError(wrong); else void run(() => write(d));
  };
  const next = p.status === "PLANNED" ? { status: "ORDERED" as const, button: "Mark as ordered", label: "Ordered on", note: "This becomes the order date." } : { status: "RECEIVED" as const, button: "Mark as received", label: "Received on", note: "This does not change your stock in Shopify. Update it there yourself." };
  return (
    <li id={`purchase-${p.id}`} tabIndex={-1} data-testid={`purchase-${p.id}`} aria-label={`Purchase from ${name}`}>
      <div className="mx-buy-top">
        <div><h3 className="mx-buy-h">{name} <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].text}</Badge></h3></div>
        <div data-testid="purchase-total">{p.total === null ? <UnknownValue /> : <strong>{money(p.total, p.currency)}</strong>}{p.total === null ? <span className="mx-note">{totalReason(p)}</span> : null}</div>
      </div>
      <dl>
        <div><dt>Order date</dt><dd>{figure(day(p.orderDate))}</dd></div>
        {p.receivedDate ? <div><dt>Received</dt><dd>{figure(day(p.receivedDate))}</dd></div> : <div><dt>Expected arrival</dt><dd>{p.expectedArrivalDate ? day(p.expectedArrivalDate) : "—"}</dd></div>}
        {p.freightAmount != null || p.customsAmount != null ? <>
          <div><dt>Goods</dt><dd>{p.goodsTotal == null ? <UnknownValue /> : money(p.goodsTotal, p.currency)}</dd></div>
          <div><dt>Freight</dt><dd>{p.freightAmount == null ? "—" : money(p.freightAmount, p.currency)}</dd></div>
          <div><dt>Customs</dt><dd>{p.customsAmount == null ? "—" : money(p.customsAmount, p.currency)}</dd></div>
        </> : null}
      </dl>
      <Lines purchase={p} />
      {p.status === "RECEIVED" ? profitUse(p, day).map((t) => <p key={t} className="mx-buy-use" data-testid="profit-use">{t}</p>) : null}
      {p.notes && !inPanel ? <p className="mx-note">Details: {p.notes}</p> : null}
      {p.payments.length === 0 ? <p className="mx-note" data-testid="no-payments">No payments are listed.{!canEdit ? "" : isOpen(p) ? " Open Edit to add them." : p.status === "RECEIVED" ? " Enter what you still owe, or that there is nothing to pay." : ""}</p> : (
        <ul className="mx-plain mx-buy-pay" aria-label={`Payments to ${name}`}>
          {p.payments.map((x) => <PaymentRow key={x.id} payment={x} purchase={p} today={today} who={who} canEdit={canEdit} locked={locked} onPaid={(d) => dated(d, (on) => setPaymentPaid(storeId, p.id, x.id, on))} onUndo={() => void run(() => setPaymentPaid(storeId, p.id, x.id, null))} />)}
        </ul>
      )}
      {canEdit && isOpen(p) ? (
        <div className="mx-row mx-buy-actions">
          <span className="mx-buy-step">
            <DateField label={next.label} name={`${next.label}: ${who}`} value={date ?? today} max={today} disabled={locked} onChange={setDate} />
            <Button variant="primary" disabled={locked} aria-label={`${next.button}: ${who}`} onClick={() => dated(date, (on) => setPurchaseStatus(storeId, p.id, { status: next.status, date: on }))}>{next.button}</Button>
          </span>
          <Button disabled={locked} onClick={() => onEdit(p)} aria-label={`Edit: ${who}`}>Edit</Button>
          <Button variant="ghost" disabled={locked} aria-label={`Cancel purchase: ${who}`} onClick={() => { if (window.confirm(`Cancel this purchase from ${name}? It stays in the list as cancelled and cannot be opened again.`)) void run(() => setPurchaseStatus(storeId, p.id, { status: "CANCELLED" })); }}>Cancel purchase</Button>
          <span className="mx-note">{next.note}</span>
        </div>
      ) : null}
      {canEdit && p.status === "RECEIVED" ? <div className="mx-row mx-buy-actions">{p.setsProductCost === undefined ? null : <Button disabled={locked} onClick={() => onCosts(p)} aria-label={`Edit costs: ${who}`}>Edit costs</Button>}<Button disabled={locked} onClick={() => onPayments(p)} aria-label={`${p.payments.length ? "Change payments" : "Enter payments"}: ${who}`}>{p.payments.length ? "Change payments" : "Enter payments"}</Button></div> : null}
      {error ? <p role="alert" className="mx-buy-error">{error}</p> : null}
    </li>
  );
}

/** The items, each with what one unit costs once it is here. A server that does not send that names the items alone. */
function Lines({ purchase: p }: { purchase: Purchase }) {
  const name = (l: Purchase["lines"][number]) => `${l.units.toLocaleString("en-US")} × ${l.title}`;
  if (p.lines.every((l) => l.landedUnitCost === undefined)) return <p className="mx-note">{p.lines.map(name).join(", ")}</p>;
  return (
    <ul className="mx-plain mx-buy-units" aria-label="Items" data-testid="purchase-units">
      {p.lines.map((l, i) => <li key={i}><span>{name(l)}</span><span><small>{unitCostLabel(p)}</small> <strong>{l.landedUnitCost == null ? <UnknownValue /> : money(l.landedUnitCost, p.currency)}</strong></span></li>)}
    </ul>
  );
}

const DateField = ({ label, name, value, max, disabled, onChange }: { label: string; name: string; value: string; max: string; disabled: boolean; onChange: (d: string) => void }) => (
  <label className="mx-field"><span>{label}</span><input type="date" aria-label={name} value={value} max={max} disabled={disabled} onChange={(e) => onChange(e.target.value)} /></label>
);

function PaymentRow({ payment: x, purchase: p, today, who, canEdit, locked, onPaid, onUndo }: { payment: Payment; purchase: Purchase; today: string; who: string; canEdit: boolean; locked: boolean; /** null: today, when it is pressed. */ onPaid: (date: string | null) => void; onUndo: () => void }) {
  const [date, setDate] = useState<string | null>(null);
  const state = paymentState(x, p, today);
  const what = `${PAYMENT_LABEL[x.label]}, ${money(x.amount, p.currency)}, ${who}`;
  return (
    <li data-testid={`payment-${x.id}`} data-state={state}>
      <div>
        <strong>{PAYMENT_LABEL[x.label]}: {money(x.amount, p.currency)}</strong>
        <span className="mx-note">{x.dueDate ? `Due ${day(x.dueDate)}${state === "PAID" ? "" : `, ${whenText(x.dueDate, today)}`}` : x.paidDate ? "" : `Due: — ${noDueDateReason(p)}`}</span>
      </div>
      <div className="mx-row">
        {x.paidDate ? <Badge tone="success">Paid on {day(x.paidDate)}</Badge> : <Badge tone={state === "OVERDUE" ? "danger" : "neutral"}>{state === "OVERDUE" ? "Overdue, not paid" : "Not paid"}</Badge>}
{!canEdit ? null : x.paidDate ? <Button disabled={locked} aria-label={`Undo, mark as unpaid: ${what}`} onClick={() => { setDate(null); onUndo(); }}>Undo</Button> : (
          <span className="mx-buy-step">
            <DateField label="Paid on" name={`Paid on: ${what}`} value={date ?? today} max={today} disabled={locked} onChange={setDate} />
            <Button disabled={locked} aria-label={`Mark as paid: ${what}`} onClick={() => onPaid(date)}>Mark as paid</Button>
          </span>
        )}
      </div>
    </li>
  );
}
