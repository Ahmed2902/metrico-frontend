"use client";

import { useState } from "react";
import { Badge, Button } from "@/shared/design-system";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { markPaid, setPayment, type Payment } from "../expenses.api";
import { AMOUNT_ERROR, STATUS, coversText, date, hasVatOnTop, isDate, moneyText, paymentAmount, readAmount, statusLabel, vatOnTopText } from "../expenses.model";
import { useSave, type Ctx } from "./expense-kit";

/** One payment: what it is, its state from the server, and what can be done with it. */
export function PaymentRow({ p, ctx, onOpen }: { p: Payment; ctx: Ctx; /** Opens the expense. Absent inside it. */ onOpen?: () => void }) {
  const [open, setOpen] = useState<"paid" | "change" | null>(null);
  const [amount, setAmount] = useState("");
  const [paidDate, setPaidDate] = useState("");
  const save = useSave();
  const when = date(p.date, ctx.today), what = `${p.name}, ${when}`, byHand = p.paid !== null && !p.paidAssumed, onTop = hasVatOnTop(p), without = onTop ? ", without the VAT on top" : "";
  const show = (which: "paid" | "change") => { save.setErrors([]); setAmount(String(p.planned.amount)); setPaidDate(p.date < ctx.today ? p.date : ctx.today); setOpen(open === which ? null : which); };
  const done = (text: string) => () => { setOpen(null); ctx.changed(text); };
  const pay = () => {
    const n = readAmount(amount), errors = [...(isDate(paidDate) && paidDate <= ctx.today ? [] : ["Choose the day it was paid, today or earlier."]), ...(n === null ? [AMOUNT_ERROR] : [])];
    if (errors.length || n === null) { save.setErrors(errors); return; }
    void save.run(() => markPaid(ctx.storeId, p, { paidDate, amount: n }), done(`${what}: marked as paid.`));
  };
  const change = () => {
    const n = readAmount(amount);
    if (n === null) { save.setErrors([AMOUNT_ERROR]); return; }
    void save.run(() => setPayment(ctx.storeId, p, { amount: n }), done(`${what}: this payment has its own amount now.`));
  };
  const day = <span className={onOpen ? "mx-note" : undefined}>{when} {coversText(p.covers, ctx.today)}{p.kind === "CASH_ONLY" ? " · not in profit" : ""}</span>, state = <Badge tone={STATUS[p.status].tone}>{statusLabel(p)}</Badge>;
  return (
    <li className="mx-exp-pay" data-status={p.status} data-payment={`${p.expenseId}/${p.periodStart}`}>
      <div className={onOpen ? "mx-cells" : "mx-exp-line"}>
        <span className="mx-exp-what">
          {onOpen ? <button type="button" className="mx-link-button" onClick={onOpen}>{p.name}</button> : day}
        </span>
        {onOpen ? <>{day}<span>{state}</span></> : null}
        <span className="mx-exp-amount"><strong>{moneyText(paymentAmount(p), ctx.currency)}</strong>
          {onTop ? <span className="mx-note" data-testid="vat-on-top">{vatOnTopText(p, ctx.currency)}</span> : null}
          {byHand ? <span className="mx-note">{p.paid!.amount !== p.planned.amount ? `planned ${moneyText(p.planned, ctx.currency)}${without}, ` : ""}paid on {date(p.paid!.date, ctx.today)}</span> : p.changed && p.status !== "SKIPPED" ? <span className="mx-note">changed for this payment</span> : null}
        </span>
        {onOpen ? null : state}
      </div>
      {ctx.canEdit ? (
        <div className="mx-exp-acts">
          {byHand ? <Button variant="ghost" disabled={save.busy} aria-label={`Undo paid: ${what}`} onClick={() => void save.run(() => markPaid(ctx.storeId, p, { paidDate: null }), done(`${what}: no longer marked as paid.`))}>Undo paid</Button> : p.status === "SKIPPED" ? null : <>
            <Button aria-expanded={open === "paid"} aria-label={`${p.status === "PAID" ? "Enter what was paid" : "Mark as paid"}: ${what}`} onClick={() => show("paid")}>{p.status === "PAID" ? "Enter what was paid" : "Mark as paid"}</Button>
            <Button variant="ghost" aria-expanded={open === "change"} aria-label={`Change this payment: ${what}`} onClick={() => show("change")}>Change</Button>
          </>}
          {(p.changed || p.status === "SKIPPED") && !byHand ? <Button variant="ghost" disabled={save.busy} aria-label={`Back to the plan: ${what}`} onClick={() => void save.run(() => setPayment(ctx.storeId, p, { reset: true }), done(`${what}: back to the plan.`))}>{p.status === "SKIPPED" ? "Do not skip" : "Back to the plan"}</Button> : null}
        </div>
      ) : null}
      {open === "paid" ? (
        <form className="mx-exp-inline" aria-label={`Mark as paid: ${what}`} noValidate onSubmit={(e) => { e.preventDefault(); pay(); }}>
          <div className="mx-exp-two">
            <Field label="Paid on"><input type="date" max={ctx.today} value={paidDate} onChange={(e) => setPaidDate(e.target.value)} /></Field>
            <Field label={`What you paid${without} (${p.planned.currency})`} hint={p.kind === "CASH_ONLY" ? undefined : "Profit then uses this amount, in the same days as before."}><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          </div>
          <FormErrors errors={save.errors} />
          <div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy}>{save.busy ? "Saving…" : "Save as paid"}</Button><Button type="button" variant="ghost" onClick={() => setOpen(null)}>Cancel</Button></div>
        </form>
      ) : open === "change" ? (
        <form className="mx-exp-inline" aria-label={`Change this payment: ${what}`} noValidate onSubmit={(e) => { e.preventDefault(); change(); }}>
          <Field label={`Amount of this payment only${without} (${p.planned.currency})`} hint="Other payments stay as they are."><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <FormErrors errors={save.errors} />
          <div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy}>{save.busy ? "Saving…" : "Save amount"}</Button><Button type="button" disabled={save.busy} onClick={() => void save.run(() => setPayment(ctx.storeId, p, { skipped: true }), done(`${what}: skipped.`))}>Skip this payment</Button><Button type="button" variant="ghost" onClick={() => setOpen(null)}>Cancel</Button></div>
        </form>
      ) : <FormErrors errors={save.errors} />}
    </li>
  );
}
