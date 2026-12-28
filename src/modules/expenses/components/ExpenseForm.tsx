"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { CASH_FORECAST_FLAG, VAT_FLAG } from "@/modules/shell/route-map";
import { Button } from "@/shared/design-system";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { createExpense, previewExpense, type Preview, type Repeat } from "../expenses.api";
import { MAX_TEXT, REPEATS, amountHint, asksLastDay, blankExpense, buildExpense, coversChoice, coversText, date, hasVatOnTop, hintTexts, isDate, lastPaymentText, moneyText, paymentAmount, repeatText, vatOnTopText, type ExpenseDraft } from "../expenses.model";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { NameSelect, useSave, type Ctx } from "./expense-kit";

/** The server answers in the words of the expense: which dates, and what it changes in the past. */
function PreviewBox({ preview, error, ctx, text }: { preview: Preview | null; error: string | null; ctx: Ctx; text: string | null }) {
  const past = preview?.pastMonths;
  return (
    <section className="mx-exp-preview" aria-label="What this will do" aria-live="polite" data-testid="expense-preview">
      <h3>What this will do</h3>
      {error ? <p>Could not check this. {error}</p> : !preview || !text ? <p className="mx-note">Fill in the name, amount, group and date to see the payments.</p> : <>
        <p><strong>{text}.</strong></p>
        {preview.payments.length === 0 ? <p>No payment falls on or after today. Check the dates.</p> : <>
          <p className="mx-note">{preview.payments.length === 1 ? "The payment" : "Next payments"}</p>
          <ul>{preview.payments.map((p) => <li key={p.periodStart}><span>{date(p.date, ctx.today)}</span> <span className="mx-note">{coversText(p.covers, ctx.today)}</span> <strong>{moneyText(paymentAmount(p), ctx.currency)}</strong>{hasVatOnTop(p) ? <span className="mx-note"> {vatOnTopText(p, ctx.currency)}</span> : null}</li>)}</ul>
        </>}
        {preview.lastPayment ? <p>{lastPaymentText(preview.lastPayment, ctx.today)}</p> : null}
        {past && past.count > 0 ? <p className="mx-exp-warn">This also changes {past.count} {past.count === 1 ? "month" : "months"} that already ended{past.amount === null ? "" : `: ${exactAmount(past.amount, ctx.currency)} more cost in total`}.</p> : null}
        {hintTexts(preview.hints).map((h) => <p key={h} className="mx-exp-warn">{h}</p>)}
      </>}
    </section>
  );
}

export function ExpenseForm({ ctx, onDone, repeat }: { ctx: Ctx; onDone: () => void; /** What was chosen before the form opened. It can still be changed. */ repeat?: Repeat }) {
  const cashOn = useStoreFlag(CASH_FORECAST_FLAG);
  const [d, setD] = useState<ExpenseDraft>(() => ({ ...blankExpense(ctx.today, ctx.currency), ...(repeat ? { repeat } : {}) }));
  const [tried, setTried] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const save = useSave();
  // The same request sent twice makes one expense. A changed form is a new one.
  const request = useRef({ of: "", id: "" });
  const set = (change: Partial<ExpenseDraft>) => setD((p) => ({ ...p, ...change }));
  const built = useMemo(() => buildExpense(d), [d]);
  const vatOn = useStoreFlag(VAT_FLAG);
  const [vat, setVat] = useState<"" | "none" | "percent">(""), [rate, setRate] = useState(""), [where, setWhere] = useState<"" | "top" | "inside">("");
  const percent = vat === "none" ? 0 : vat === "percent" && rate.trim() !== "" && Number(rate) >= 0 && Number(rate) <= 100 ? Number(rate) : null;
  // A percent means nothing until it is said whether the amount already holds it, so there is no default.
  const vatWrong = vatOn && vat === "percent" && (percent === null || (percent > 0 && !where));
  const value = built.value && !vatWrong ? { ...built.value, ...(vatOn && percent !== null ? { vatPercent: percent, ...(percent > 0 ? { vatOnTop: where === "top" } : {}) } : {}) } : null;
  const asked = value ? JSON.stringify(value) : null;
  useEffect(() => {
    setPreview(null); setPreviewError(null);
    if (!asked) return;
    let late = false;
    const t = setTimeout(() => { previewExpense(ctx.storeId, JSON.parse(asked)).then((r) => { if (!late) setPreview(r); }, (e: unknown) => { if (!late) setPreviewError(e instanceof Error ? e.message : ""); }); }, 400);
    return () => { late = true; clearTimeout(t); };
  }, [asked, ctx.storeId]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setTried(true);
    if (!value || !asked) return;
    if (request.current.of !== asked) request.current = { of: asked, id: crypto.randomUUID() };
    await save.run(() => createExpense(ctx.storeId, { ...value, clientRequestId: request.current.id }), (x) => { ctx.changed(`"${x.name}" added.`); onDone(); });
  }
  const once = d.repeat === "ONCE", cash = d.kind === "CASH_ONLY", monthly = d.repeat === "MONTHLY";
  return (
    <form className="mx-exp-form" aria-label="Add an expense" noValidate onSubmit={(e) => void submit(e)}>
      <Field label="Name"><input value={d.name} maxLength={MAX_TEXT.name} autoComplete="off" placeholder="Salaries, rent, a tool you pay for" onChange={(e) => set({ name: e.target.value })} /></Field>
      <div className="mx-exp-two">
        <Field label="Amount" hint={cash ? undefined : amountHint(null, vatOn)}><input inputMode="decimal" autoComplete="off" value={d.amount} onChange={(e) => set({ amount: e.target.value })} /></Field>
        <Field label="Currency"><input value={d.currency} maxLength={3} autoCapitalize="characters" autoComplete="off" onChange={(e) => set({ currency: e.target.value.toUpperCase() })} /></Field>
      </div>
      {cash ? null : <NameSelect of="groups" value={d.groupId} onChange={(groupId) => set({ groupId })} ctx={ctx} />}
      {vatOn ? <div className="mx-exp-inline">
        <Field label="VAT"><select value={vat} onChange={(e) => setVat(e.target.value as typeof vat)}><option value="">Not said</option><option value="none">No VAT</option><option value="percent">VAT %</option></select></Field>
        {vat === "percent" ? <Field label="VAT percent" hint={tried && percent === null ? "Enter a percent from 0 to 100." : undefined}><input inputMode="decimal" autoComplete="off" value={rate} onChange={(e) => setRate(e.target.value)} /></Field> : null}
      </div> : null}
      {vatOn && vat === "percent" ? (
        <fieldset className="mx-exp-choice">
          <legend>Is the VAT in the amount above?</legend>
          <label className="mx-exp-check"><input type="radio" name="vat-where" checked={where === "top"} onChange={() => setWhere("top")} /><span>No, it comes on top</span></label>
          <label className="mx-exp-check"><input type="radio" name="vat-where" checked={where === "inside"} onChange={() => setWhere("inside")} /><span>Yes, it is inside</span></label>
          {where && !cash ? <p className="mx-note" data-testid="vat-in-profit">{where === "inside" ? "If your business gets back the VAT it pays, this counts in profit without its VAT." : "If your business does not get back the VAT it pays, the VAT is added to this cost in your profit."} <Link className="mx-card-link" href="/app/finance?tab=expenses&view=settings&part=vat">Say it once under Cost settings</Link></p> : null}
          {tried && percent !== null && percent > 0 && !where ? <p role="alert" className="mx-note">Choose one.</p> : null}
        </fieldset>
      ) : null}
      <div className="mx-exp-two">
        <Field label="How often"><select value={d.repeat} onChange={(e) => set({ repeat: e.target.value as Repeat })}>{REPEATS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></Field>
        <Field label={once ? "Payment date" : "First payment date"}><input type="date" value={d.first} onChange={(e) => set({ first: e.target.value })} /></Field>
      </div>
      {asksLastDay(d) ? <label className="mx-exp-check"><input type="checkbox" checked={d.lastDayAlways} onChange={(e) => set({ lastDayAlways: e.target.checked })} /><span>Always on the last day of the month</span></label> : null}
      {monthly && !cash ? (
        <fieldset className="mx-exp-choice">
          <legend>This payment is for</legend>
          <label className="mx-exp-check"><input type="radio" name="covers" checked={d.covers === "SAME"} onChange={() => set({ covers: "SAME" })} /><span>The same month</span></label>
          <label className="mx-exp-check"><input type="radio" name="covers" checked={d.covers === "BEFORE"} onChange={() => set({ covers: "BEFORE" })} /><span>The month before, like a salary paid on the 1st</span></label>
          {isDate(d.first) ? <p data-testid="covers-sentence">{coversChoice(d.first, d.covers === "BEFORE", ctx.today)}</p> : null}
        </fieldset>
      ) : null}
      <h3>If you need it</h3>
      <NameSelect of="departments" value={d.departmentId} onChange={(departmentId) => set({ departmentId })} ctx={ctx} />
      <div className="mx-exp-two">
        <Field label="Paid to (optional)"><input value={d.paidTo} maxLength={MAX_TEXT.paidTo} autoComplete="off" onChange={(e) => set({ paidTo: e.target.value })} /></Field>
        {once ? null : <Field label="Last date (optional)" hint="Empty: it goes on until you end it."><input type="date" min={d.first} value={d.end} onChange={(e) => set({ end: e.target.value })} /></Field>}
      </div>
      <Field label="Details (optional)"><textarea rows={2} value={d.notes} maxLength={MAX_TEXT.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      <label className="mx-exp-check"><input type="checkbox" checked={d.track} onChange={(e) => set({ track: e.target.checked })} /><span>I will mark each payment as paid myself<small>If not, a payment is taken as paid on its day.</small></span></label>
      <label className="mx-exp-check"><input type="checkbox" checked={cash} onChange={(e) => set({ kind: e.target.checked ? "CASH_ONLY" : "EXPENSE" })} /><span>Not an expense: a loan repayment, or money the owner takes out<small>{cashOn ? "It lowers your cash forecast and never your profit." : "It never lowers your profit."} Loan interest is an expense: add it on its own.</small></span></label>
      <PreviewBox preview={preview} error={previewError} ctx={ctx} text={built.value ? repeatText(built.value, ctx.today) : null} />
      <FormErrors errors={[...(tried ? built.errors ?? [] : []), ...save.errors]} />
      <div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy}>{save.busy ? "Saving…" : "Add expense"}</Button></div>
    </form>
  );
}
