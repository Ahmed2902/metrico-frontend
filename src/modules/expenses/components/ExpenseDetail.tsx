"use client";

import { useState, type ReactNode } from "react";
import { Button, EmptyState, LoadingState } from "@/shared/design-system";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { VAT_FLAG } from "@/modules/shell/route-map";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { changeExpense, checkEnd, checkRemoval, editExpense, endExpense, getExpense, listPayments, removeExpense, type EndCheck, type Expense, type Removal } from "../expenses.api";
import { AMOUNT_ERROR, MAX_TEXT, addMonths, amountHint, byDayOfMonth, date, endDateFor, hintTexts, isDate, lastDay, lastPaymentText, monthName, monthOf, nextLabel, readAmount, removalText, repeatText } from "../expenses.model";
import { NameSelect, ReadError, readAll, useRead, useSave, type Ctx } from "./expense-kit";
import { ExpenseVat } from "@/modules/vat/VatQuestions";
import { PaymentRow } from "./PaymentRow";

const MonthSelect = ({ label, hint, value, from, count, now, onChange }: { label: string; hint?: string; value: string; from: string; count: number; now: string; onChange: (m: string) => void }) => (
  <Field label={label} hint={hint}><select value={value} onChange={(e) => onChange(e.target.value)}>{Array.from({ length: count }, (_, i) => addMonths(from, i)).map((m) => <option key={m} value={m}>{monthName(m, now)}</option>)}</select></Field>
);
/** A part of the panel that opens in place. */
function Part({ title, open, toggle, children }: { title: string; open: boolean; toggle: () => void; children: ReactNode }) {
  return <section className="mx-exp-part"><Button aria-expanded={open} onClick={toggle}>{title}</Button>{open ? children : null}</section>;
}

function ChangeForm({ e, ctx }: { e: Expense; ctx: Ctx }) {
  const vatOn = useStoreFlag(VAT_FLAG);
  const monthly = byDayOfMonth(e.repeat), cash = e.kind === "CASH_ONLY", now = monthOf(ctx.today);
  const [d, setD] = useState({ from: monthly ? now : ctx.today, amount: String(e.amount), payDay: String(e.payDay ?? ""), groupId: e.groupId ?? "", departmentId: e.departmentId ?? "" });
  const save = useSave();
  async function submit(x: React.FormEvent) {
    x.preventDefault();
    const amount = readAmount(d.amount), payDay = Number(d.payDay), errors: string[] = [];
    if (amount === null) errors.push(AMOUNT_ERROR);
    if (monthly && !(Number.isInteger(payDay) && payDay >= 1 && payDay <= 31)) errors.push("Enter a payment day from 1 to 31.");
    if (!monthly && !isDate(d.from)) errors.push("Choose the date this starts.");
    if (!cash && !d.groupId) errors.push("Choose a group.");
    const change = {
      ...(amount !== null && amount !== e.amount ? { amount } : {}), ...(monthly && payDay !== e.payDay ? { payDay } : {}), ...(!cash && d.groupId !== (e.groupId ?? "") ? { groupId: d.groupId } : {}),
      ...(d.departmentId !== (e.departmentId ?? "") ? { departmentId: d.departmentId || null } : {}),
    };
    if (!errors.length && Object.keys(change).length === 0) errors.push("Nothing is different yet.");
    if (errors.length) { save.setErrors(errors); return; }
    const words = monthly ? monthName(d.from, ctx.today) : date(d.from, ctx.today);
    await save.run(() => changeExpense(ctx.storeId, e.id, { fromDate: monthly ? `${d.from}-01` : d.from, ...change }), () => ctx.changed(`"${e.name}" changes from ${words}. Earlier payments stay as they were.`));
  }
  return (
    <form className="mx-exp-inline" aria-label={`Change ${e.name}`} noValidate onSubmit={(x) => void submit(x)}>
      {monthly ? <MonthSelect label="Starting with" hint={e.coversMonth === "BEFORE" ? "The month the payment is for, not the month it is paid in." : undefined} value={d.from} from={now} count={25} now={ctx.today} onChange={(from) => setD({ ...d, from })} />
        : <Field label="Starting on" hint="From the first payment on or after this day."><input type="date" min={`${now}-01`} value={d.from} onChange={(x) => setD({ ...d, from: x.target.value })} /></Field>}
      <div className="mx-exp-two">
        <Field label={`New amount (${e.currencyCode})`} hint={amountHint(e, vatOn)}><input inputMode="decimal" value={d.amount} onChange={(x) => setD({ ...d, amount: x.target.value })} /></Field>
        {monthly ? <Field label="Payment day" hint="29 to 31 is the last day of a shorter month."><input inputMode="numeric" value={d.payDay} onChange={(x) => setD({ ...d, payDay: x.target.value })} /></Field> : null}
      </div>
      {cash ? null : <NameSelect of="groups" value={d.groupId} onChange={(groupId) => setD({ ...d, groupId })} ctx={ctx} keep={e.groupId ? { id: e.groupId, name: e.groupName ?? "This group" } : null} />}
      <NameSelect of="departments" value={d.departmentId} onChange={(departmentId) => setD({ ...d, departmentId })} ctx={ctx} keep={e.departmentId ? { id: e.departmentId, name: e.departmentName ?? "This department" } : null} />
      <FormErrors errors={save.errors} />
      <div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy}>{save.busy ? "Saving…" : "Save change"}</Button></div>
    </form>
  );
}

function DetailsForm({ e, ctx }: { e: Expense; ctx: Ctx }) {
  const [d, setD] = useState({ name: e.name, paidTo: e.paidTo ?? "", notes: e.notes ?? "", trackPayments: e.trackPayments });
  const save = useSave();
  return (
    <form className="mx-exp-inline" aria-label={`Details of ${e.name}`} noValidate onSubmit={(x) => { x.preventDefault(); if (!d.name.trim()) { save.setErrors(["Enter a name."]); return; }
      void save.run(() => editExpense(ctx.storeId, e.id, { name: d.name.trim(), paidTo: d.paidTo.trim() || null, notes: d.notes.trim() || null, trackPayments: d.trackPayments }), () => ctx.changed(`"${d.name.trim()}" saved.`)); }}>
      <div className="mx-exp-two">
        <Field label="Name"><input value={d.name} maxLength={MAX_TEXT.name} onChange={(x) => setD({ ...d, name: x.target.value })} /></Field>
        <Field label="Paid to (optional)"><input value={d.paidTo} maxLength={MAX_TEXT.paidTo} onChange={(x) => setD({ ...d, paidTo: x.target.value })} /></Field>
      </div>
      <Field label="Details (optional)"><textarea rows={2} maxLength={MAX_TEXT.notes} value={d.notes} onChange={(x) => setD({ ...d, notes: x.target.value })} /></Field>
      <label className="mx-exp-check"><input type="checkbox" checked={d.trackPayments} onChange={(x) => setD({ ...d, trackPayments: x.target.checked })} /><span>I will mark each payment as paid myself<small>If not, a payment is taken as paid on its day.</small></span></label>
      <FormErrors errors={save.errors} />
      <div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy}>{save.busy ? "Saving…" : "Save details"}</Button></div>
    </form>
  );
}

function EndForm({ e, ctx }: { e: Expense; ctx: Ctx }) {
  const now = monthOf(ctx.today), byMonth = e.repeat === "MONTHLY" && e.kind === "EXPENSE", first = addMonths(now, -1);
  const [month, setMonth] = useState(now);
  const [typed, setTyped] = useState(ctx.today);
  /** The earliest end, when the server named one. */
  const [earliest, setEarliest] = useState<string | null>(null);
  const endDate = earliest ?? (byMonth ? endDateFor(e, month) : typed), valid = isDate(endDate);
  const check = useRead<EndCheck | null>(() => (valid ? checkEnd(ctx.storeId, e.id, endDate) : Promise.resolve(null)), endDate, ctx.version);
  const save = useSave();
  return (
    <form className="mx-exp-inline" aria-label={`End ${e.name}`} noValidate onSubmit={(x) => { x.preventDefault(); if (check.data?.allowed) void save.run(() => endExpense(ctx.storeId, e.id, endDate), (r) => ctx.changed(`"${e.name}" ends. ${lastPaymentText(r.lastPayment, ctx.today)}`)); }}>
      {byMonth ? <MonthSelect label="Last month it is for" value={month} from={first} count={26} now={ctx.today} onChange={(m) => { setEarliest(null); setMonth(m); }} />
        : <Field label="Last day" hint="No payment after this day."><input type="date" value={typed} onChange={(x) => { setEarliest(null); setTyped(x.target.value); }} /></Field>}
      <div role="status" data-testid="end-check">
        {!valid ? "Choose a valid day." : check.error ? <ReadError what="the last payment" error={check.error} retry={check.reload} /> : !check.data ? "Checking the last payment…" : check.data.allowed ? <strong>{lastPaymentText(check.data.lastPayment, ctx.today)}</strong>
          : <>It cannot end that early: it would change months that are over, or drop a payment you marked as paid. The earliest end is {date(check.data.earliestEndDate, ctx.today)}. <button type="button" className="mx-link-button" onClick={() => setEarliest(check.data!.earliestEndDate)}>End it then</button></>}
      </div>
      <FormErrors errors={save.errors} />
      <div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy || !check.data?.allowed}>{save.busy ? "Saving…" : "End this expense"}</Button></div>
    </form>
  );
}

function RemoveForm({ e, ctx, onEnd, onGone }: { e: Expense; ctx: Ctx; onEnd: () => void; onGone: () => void }) {
  const read = useRead<Removal>(() => checkRemoval(ctx.storeId, e.id), e.id, ctx.version), r = read.data;
  const save = useSave();
  const canEnd = e.state === "ACTIVE" && e.repeat !== "ONCE";
  if (read.error) return <ReadError what="what removing it changes" error={read.error} retry={read.reload} />;
  if (!r) return <LoadingState lines={2} compact />;
  return (
    <div className="mx-exp-inline" data-testid="removal">
      {!r.allowed ? <p>A payment of this expense is marked as paid. Undo that first, then you can remove it.</p> : <>
        <p>Remove it only if it was entered by mistake. It then counts nowhere, also not in past months.{canEnd ? " If you just stopped paying it, end it instead." : ""}</p>
        {r.pastMonths.length ? <><p><strong>These past months change:</strong></p><ul className="mx-exp-months">{r.pastMonths.map((m) => <li key={m.month}><span>{monthName(monthOf(m.month), ctx.today)}</span><span>{removalText(m.amount, ctx.currency)}</span></li>)}</ul></> : <p>No past month changes.</p>}
        {r.restoresOldCost ? <p className="mx-exp-warn">It came from your older monthly cost &quot;{r.restoresOldCost.name}&quot; ({exactAmount(r.restoresOldCost.amount, r.restoresOldCost.currency)} a month). Removing brings that cost back, and it goes on every month.</p> : null}
      </>}
      <FormErrors errors={save.errors} />
      <div className="mx-row">
        {canEnd ? <Button variant="primary" onClick={onEnd}>End it instead</Button> : null}
        {r.allowed ? <Button disabled={save.busy} onClick={() => void save.run(() => removeExpense(ctx.storeId, e.id), () => { ctx.changed(`"${e.name}" removed.`); onGone(); })}>{save.busy ? "Removing…" : "Remove it"}</Button> : null}
      </div>
    </div>
  );
}

function Payments({ e, ctx }: { e: Expense; ctx: Ctx }) {
  const now = monthOf(ctx.today);
  // The server reads up to a year at once, so each step back is a read of its own.
  const [steps, setSteps] = useState(0);
  const from = `${addMonths(now, -3 - 6 * steps)}-01`, to = lastDay(addMonths(now, 3));
  const read = useRead(async () => {
    const spans = [{ from: `${addMonths(now, -3)}-01`, to }, ...Array.from({ length: steps }, (_, i) => ({ from: `${addMonths(now, -9 - 6 * i)}-01`, to: lastDay(addMonths(now, -4 - 6 * i)) }))];
    const parts = await Promise.all(spans.map((s) => readAll((page) => listPayments(ctx.storeId, { expenseId: e.id, ...s, limit: 100, page }, ctx.demo))));
    return parts.reverse().flatMap((r) => r.items);
  }, `${e.id}:${from}`, ctx.version);
  return (
    <section aria-label="Payments"><h3>Payments</h3>
      {read.error ? <ReadError what="the payments" error={read.error} retry={read.reload} /> : !read.data ? <LoadingState lines={3} compact /> : read.data.length === 0 ? <p className="mx-note">No payment between {date(from, ctx.today)} and {date(to, ctx.today)}.</p>
        : <ul className="mx-exp-list">{read.data.map((p) => <PaymentRow key={p.periodStart} p={p} ctx={ctx} />)}</ul>}
      {e.startDate < from ? <Button variant="ghost" onClick={() => setSteps(steps + 1)}>Show 6 months earlier</Button> : null}
    </section>
  );
}

type Open = "change" | "vat" | "details" | "end" | "remove" | null;
/** Everything about one expense, and what can be done with it. */
export function ExpenseDetail({ id, ctx, message, onGone }: { id: string; ctx: Ctx; message: string; onGone: () => void }) {
  const read = useRead<Expense>(() => getExpense(ctx.storeId, id, ctx.demo), id, ctx.version), e = read.data;
  const [state, setState] = useState<{ open: Open; version: number }>({ open: null, version: ctx.version });
  const vatOn = useStoreFlag(VAT_FLAG);
  // A save closes its form: the figures above are the answer.
  const open = state.version === ctx.version ? state.open : null;
  const toggle = (which: Open) => setState({ open: open === which ? null : which, version: ctx.version });
  if (!e) return read.error ? <EmptyState title="Could not load this expense" description={read.error} action={<Button onClick={read.reload}>Try again</Button>} /> : <LoadingState lines={4} />;
  const facts: [string, ReactNode][] = [
    ["Amount", exactAmount(e.amount, e.currencyCode)], ["When", repeatText(e, ctx.today)],
    ...(e.nextPayment ? [[nextLabel(e.nextPayment), date(e.nextPayment.date, ctx.today)] as [string, ReactNode]] : []),
    ...(e.nextChange ? [["Changes", `${exactAmount(e.nextChange.amount, e.currencyCode)} from ${date(e.nextChange.fromDate, ctx.today)}`] as [string, ReactNode]] : []),
    ["Group", e.kind === "CASH_ONLY" ? "Not in profit" : e.groupName ?? "No group"], ["Department", e.departmentName ?? "No department"], ["Paid to", e.paidTo ?? "Not set"],
    ["Marked as paid", e.trackPayments ? "By you, one by one" : "Taken as paid on its day"], ...(e.notes ? [["Details", e.notes] as [string, ReactNode]] : []),
  ];
  const active = e.state === "ACTIVE";
  return (
    <div className="mx-exp mx-exp-detail" data-testid="expense-detail" data-state={e.state}>
      {message ? <p className="mx-note" aria-hidden="true">{message}</p> : null}
      {e.lastPayment ? <p><strong>{lastPaymentText(e.lastPayment, ctx.today)}</strong></p> : null}
      <dl className="mx-exp-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {hintTexts(e.hints).map((h) => <p key={h} className="mx-exp-warn">{h}</p>)}
      {ctx.canEdit ? (
        <div className="mx-exp-parts">
          {active && e.repeat !== "ONCE" ? <Part title="Change from a date" open={open === "change"} toggle={() => toggle("change")}><ChangeForm e={e} ctx={ctx} /></Part> : null}
          {vatOn ? <Part title="VAT" open={open === "vat"} toggle={() => toggle("vat")}><ExpenseVat storeId={ctx.storeId} id={e.id} name={e.name} vatPercent={e.vatPercent ?? null} vatOnTop={Boolean(e.vatOnTop)} onSaved={() => ctx.changed(`The VAT of "${e.name}" is saved.`)} /></Part> : null}
          <Part title="Edit name and details" open={open === "details"} toggle={() => toggle("details")}><DetailsForm e={e} ctx={ctx} /></Part>
          {active && e.repeat !== "ONCE" ? <Part title="End it" open={open === "end"} toggle={() => toggle("end")}><EndForm e={e} ctx={ctx} /></Part> : null}
          <Part title="Remove it" open={open === "remove"} toggle={() => toggle("remove")}><RemoveForm e={e} ctx={ctx} onEnd={() => toggle("end")} onGone={onGone} /></Part>
        </div>
      ) : null}
      <Payments e={e} ctx={ctx} />
    </div>
  );
}
