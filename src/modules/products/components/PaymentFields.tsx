"use client";

import { Button } from "@/shared/design-system";
import { Field } from "@/modules/settings/components/form-kit";
import { formatStoreDate } from "@/shared/lib/store-time";
import type { PaymentLabel } from "../buying-plan.api";
import { PAYMENT_LABEL, blankPayment, type PaymentDraft } from "../buying-plan.model";

type Value = { payments: PaymentDraft[]; nothingToPay: boolean };

/** The payments of a purchase, typed by hand. A paid one is locked. With `canBeNone`, an empty list needs a tick that says there is nothing to pay: empty alone means nobody knows yet. */
export function PaymentFields({ currency, payments, nothingToPay, canBeNone, onChange }: Value & { currency: string; canBeNone: boolean; onChange: (v: Value) => void }) {
  const list = (next: PaymentDraft[]) => onChange({ payments: next, nothingToPay: false });
  const patch = (key: string, change: Partial<PaymentDraft>) => list(payments.map((p) => (p.key === key ? { ...p, ...change } : p)));
  return (
    <>
      {payments.map((p, i) => (
        <div key={p.key} className="mx-buy-line" data-testid="payment-line">
          <Field label="Payment"><select aria-label={`Kind of payment ${i + 1}`} disabled={p.paidDate !== null} value={p.label} onChange={(e) => patch(p.key, { label: e.target.value as PaymentLabel })}>{(Object.keys(PAYMENT_LABEL) as PaymentLabel[]).map((k) => <option key={k} value={k}>{PAYMENT_LABEL[k]}</option>)}</select></Field>
          <Field label={currency ? `Amount (${currency})` : "Amount"}><input aria-label={`Amount of payment ${i + 1}`} inputMode="decimal" disabled={p.paidDate !== null} value={p.amount} onChange={(e) => patch(p.key, { amount: e.target.value })} /></Field>
          <Field label="Due date"><input type="date" aria-label={`Due date of payment ${i + 1}`} disabled={p.paidDate !== null} value={p.dueDate} onChange={(e) => patch(p.key, { dueDate: e.target.value })} /></Field>
          {p.paidDate ? <span className="mx-note">Paid on {formatStoreDate(p.paidDate, "UTC")}. Mark it as unpaid in the list first if you need to change it.</span> : <Button variant="ghost" aria-label={`Remove payment ${i + 1}`} onClick={() => list(payments.filter((x) => x.key !== p.key))}>Remove</Button>}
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
