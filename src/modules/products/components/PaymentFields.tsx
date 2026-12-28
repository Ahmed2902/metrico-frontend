"use client";

import { Button } from "@/shared/design-system";
import { Field } from "@/modules/settings/components/form-kit";
import { formatStoreDate } from "@/shared/lib/store-time";
import type { PaymentLabel, Purchase } from "../buying-plan.api";
import { PAYMENT_LABEL, blankPayment, gapText, type PaymentDraft } from "../buying-plan.model";

type Value = { payments: PaymentDraft[]; nothingToPay: boolean };

/** The payments of a purchase, typed by hand. A paid one is locked. With `canBeNone`, an empty list needs a tick that says there is nothing to pay: empty alone means nobody knows yet. */
export function PaymentFields({ currency, payments, nothingToPay, canBeNone, today, onChange }: Value & { currency: string; canBeNone: boolean; /** A new purchase: a payment may say it is paid already, on this day or before. */ today?: string; onChange: (v: Value) => void }) {
  const locked = (p: PaymentDraft) => !today && p.paidDate !== null;
  const list = (next: PaymentDraft[]) => onChange({ payments: next, nothingToPay: false });
  const patch = (key: string, change: Partial<PaymentDraft>) => list(payments.map((p) => (p.key === key ? { ...p, ...change } : p)));
  return (
    <>
      {payments.map((p, i) => (
        <div key={p.key} className="mx-buy-line" data-testid="payment-line">
          <Field label="Payment"><select aria-label={`Kind of payment ${i + 1}`} disabled={locked(p)} value={p.label} onChange={(e) => patch(p.key, { label: e.target.value as PaymentLabel })}>{(Object.keys(PAYMENT_LABEL) as PaymentLabel[]).map((k) => <option key={k} value={k}>{PAYMENT_LABEL[k]}</option>)}</select></Field>
          <Field label={currency ? `Amount (${currency})` : "Amount"}><input aria-label={`Amount of payment ${i + 1}`} inputMode="decimal" disabled={locked(p)} value={p.amount} onChange={(e) => patch(p.key, { amount: e.target.value })} /></Field>
          <Field label="Due date"><input type="date" aria-label={`Due date of payment ${i + 1}`} disabled={locked(p)} value={p.dueDate} onChange={(e) => patch(p.key, { dueDate: e.target.value })} /></Field>
          {today ? <Field label="Paid on (if paid)"><input type="date" max={today} aria-label={`Day payment ${i + 1} was paid`} value={p.paidDate ?? ""} onChange={(e) => patch(p.key, { paidDate: e.target.value || null })} /></Field> : null}
          {locked(p) ? <span className="mx-note">Paid on {formatStoreDate(p.paidDate!, "UTC")}. Mark it as unpaid in the list first if you need to change it.</span> : <Button variant="ghost" aria-label={`Remove payment ${i + 1}`} onClick={() => list(payments.filter((x) => x.key !== p.key))}>Remove</Button>}
        </div>
      ))}
      {canBeNone && payments.length === 0 ? (
        <div data-testid="payments-none">
          <p className="mx-note">No payments yet. Add each one, or tick the box if you owe nothing.</p>
          <label className="mx-buy-check"><input type="checkbox" checked={nothingToPay} onChange={(e) => onChange({ payments, nothingToPay: e.target.checked })} /><span>There is nothing to pay for this purchase</span></label>
        </div>
      ) : null}
      <div className="mx-row"><Button onClick={() => list([...payments, blankPayment()])}>Add a payment</Button></div>
    </>
  );
}

/** What saving does to the balance made from the supplier's terms, and what the saved payments leave out of the total. */
export function PaymentsRule({ purchase: p }: { purchase: Purchase }) {
  const gap = gapText(p), follows = p.total !== null && p.payments.some((x) => x.label === "BALANCE" && x.fromTerms && !x.paidDate);
  return (
    <>
      {gap ? <p data-testid="payments-gap" style={{ margin: 0 }}><strong>{gap}</strong></p> : null}
      {follows ? <p className="mx-note" data-testid="payments-add-up">When you save, the unpaid balance changes so that all payments add up to the total. If you lower or remove the balance itself, the difference is left out.</p> : null}
    </>
  );
}
