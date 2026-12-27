"use client";

import { useState } from "react";
import { Button, Card, LoadingState } from "@/shared/design-system";
import { RowSheet } from "@/shared/design-system/kit";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { changeFixedCost, deleteOneOff, endFixedCost, listOneOffs } from "@/modules/costs/operating-costs.api";
import { setPaymentDay, type OlderCost } from "../expenses.api";
import { AMOUNT_ERROR, addMonths, date, monthName, monthOf, readAmount } from "../expenses.model";
import { NameSelect, ReadError, useRead, useSave, type Ctx } from "./expense-kit";

/* Costs from before payment days existed. They keep counting in profit by the day; without a payment day they are in no list of payments. */
function OlderRow({ c, ctx }: { c: OlderCost; ctx: Ctx }) {
  const now = monthOf(ctx.today);
  const [open, setOpen] = useState<"day" | "change" | null>(null);
  const [d, setD] = useState({ day: "", groupId: "", departmentId: "", track: false, amount: String(c.amount), from: now });
  const save = useSave();
  const show = (which: "day" | "change") => { save.setErrors([]); setOpen(open === which ? null : which); };
  const setDay = () => {
    const n = Number(d.day), errors = [...(/^\d{1,2}$/.test(d.day.trim()) && n >= 1 && n <= 31 ? [] : ["Enter a payment day from 1 to 31."]), ...(d.groupId ? [] : ["Choose a group."])];
    if (errors.length) { save.setErrors(errors); return; }
    void save.run(() => setPaymentDay(ctx.storeId, c.costKey, { payDay: n, groupId: d.groupId, departmentId: d.departmentId || null, trackPayments: d.track }), (e) => ctx.changed(`"${c.name}" has a payment day now.${e.nextPayment ? ` Next payment: ${date(e.nextPayment.date, ctx.today)}.` : ""}`));
  };
  const change = () => {
    const amount = readAmount(d.amount);
    if (amount === null) { save.setErrors([AMOUNT_ERROR]); return; }
    void save.run(() => changeFixedCost(ctx.storeId, c.costKey, { fromMonth: d.from, amount }), () => ctx.changed(`"${c.name}" changes from ${monthName(d.from, ctx.today)}. Earlier months stay as they were.`));
  };
  return (
    <li data-older={c.costKey}>
      <div className="mx-exp-line"><span className="mx-exp-what"><strong>{c.name}</strong><span className="mx-note">Every month · No payment day</span></span><span className="mx-exp-amount"><strong>{exactAmount(c.amount, c.currency)}</strong></span></div>
      {ctx.canEdit ? <div className="mx-exp-acts">
        <Button aria-expanded={open === "day"} aria-label={`Add a payment day to ${c.name}`} onClick={() => show("day")}>Add a payment day</Button>
        <Button variant="ghost" aria-expanded={open === "change"} aria-label={`Change the amount of ${c.name}`} onClick={() => show("change")}>Change amount</Button>
        <Button variant="ghost" disabled={save.busy} aria-label={`End ${c.name} after this month`} onClick={() => void save.run(() => endFixedCost(ctx.storeId, c.costKey, now), () => ctx.changed(`"${c.name}" ends after ${monthName(now, ctx.today)}.`))}>End after this month</Button>
      </div> : null}
      {open === "day" ? (
        <form className="mx-exp-inline" noValidate aria-label={`Payment day of ${c.name}`} onSubmit={(e) => { e.preventDefault(); setDay(); }}>
          <Field label="Payment day" hint="1 to 31. 29 to 31 is the last day of a shorter month."><input inputMode="numeric" value={d.day} onChange={(e) => setD({ ...d, day: e.target.value })} /></Field>
          <NameSelect of="groups" value={d.groupId} onChange={(groupId) => setD((p) => ({ ...p, groupId }))} ctx={ctx} />
          <NameSelect of="departments" value={d.departmentId} onChange={(departmentId) => setD((p) => ({ ...p, departmentId }))} ctx={ctx} />
          <label className="mx-exp-check"><input type="checkbox" checked={d.track} onChange={(e) => setD({ ...d, track: e.target.checked })} /><span>I will mark each payment as paid myself<small>If not, a payment is taken as paid on its day.</small></span></label>
          <p className="mx-note">It starts this month, or next month if that day has passed. Earlier months keep their numbers.</p>
          <FormErrors errors={save.errors} />
          <div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy}>{save.busy ? "Saving…" : "Save payment day"}</Button></div>
        </form>
      ) : open === "change" ? (
        <form className="mx-exp-inline" noValidate aria-label={`Change ${c.name}`} onSubmit={(e) => { e.preventDefault(); change(); }}>
          <div className="mx-exp-two">
            <Field label={`New amount a month (${c.currency})`}><input inputMode="decimal" value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} /></Field>
            <Field label="Starting with"><select value={d.from} onChange={(e) => setD({ ...d, from: e.target.value })}>{Array.from({ length: 13 }, (_, i) => addMonths(now, i)).map((m) => <option key={m} value={m}>{monthName(m, ctx.today)}</option>)}</select></Field>
          </div>
          <FormErrors errors={save.errors} />
          <div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy}>{save.busy ? "Saving…" : "Save change"}</Button></div>
        </form>
      ) : <FormErrors errors={save.errors} />}
    </li>
  );
}

function OneOffRow({ x, ctx }: { x: { id: string; name: string; amount: number; currencyCode: string | null; expenseDate: string }; ctx: Ctx }) {
  const save = useSave();
  return (
    <li><div className="mx-exp-line"><span className="mx-exp-what"><strong>{x.name}</strong><span className="mx-note">Once, on {date(x.expenseDate, ctx.today)}</span></span><span className="mx-exp-amount"><strong>{exactAmount(x.amount, x.currencyCode ?? ctx.currency)}</strong></span>
      {ctx.canEdit ? <Button variant="ghost" disabled={save.busy} aria-label={`Remove ${x.name}`} onClick={() => void save.run(() => deleteOneOff(ctx.storeId, x.id), () => ctx.changed(`"${x.name}" removed.`))}>Remove</Button> : null}</div>
      <FormErrors errors={save.errors} /></li>
  );
}

export function OlderCosts({ costs, ctx }: { costs: OlderCost[]; ctx: Ctx }) {
  const read = useRead(() => (ctx.demo ? Promise.resolve({ expenses: [] }) : listOneOffs(ctx.storeId)), ctx.storeId, ctx.version), once = read.data?.expenses ?? [];
  if (!costs.length && !once.length && !read.error) return null;
  return (
    <>
      {costs.length ? <Card title="No payment day" padded={false} money><div data-testid="older-costs"><p className="mx-note mx-sheet-note">These count in your costs, spread over each month. They are not in &quot;To pay&quot; until they have a payment day.</p><RowSheet head={["Cost", "Amount"]}><ul>{costs.map((c) => <OlderRow key={c.costKey} c={c} ctx={ctx} />)}</ul></RowSheet></div></Card> : null}
      {read.error || once.length ? <Card title="One-off expenses added before" padded={false} money><div data-testid="older-once">{read.error ? <ReadError what="your older one-off expenses" error={read.error} retry={read.reload} /> : !read.data ? <LoadingState lines={2} compact /> : <RowSheet head={["Expense", "Amount"]}><ul>{once.map((x) => <OneOffRow key={x.id} x={x} ctx={ctx} />)}</ul></RowSheet>}</div></Card> : null}
    </>
  );
}
