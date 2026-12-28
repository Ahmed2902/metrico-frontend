"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/shared/design-system";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { createSalary, getInsurance, previewSalary, type Insurance, type SalaryPreview } from "../salaries.api";
import { date, moneyText } from "../expenses.model";
import { amountsOf, blankSalary, buildSalary, PART_LABEL, readGross, type Choice, type SalaryDraft } from "../salaries.model";
import { NameSelect, useSave, type Ctx } from "./expense-kit";

export function AmountChoice({ label, value, onChange }: { label: string; value: Choice; onChange: (c: Choice) => void }) {
  return (
    <div className="mx-exp-two">
      <Field label={label}><select aria-label={`${label}: what is known`} value={value.mode} onChange={(e) => onChange({ ...value, mode: e.target.value as Choice["mode"] })}><option value="amount">Amount</option><option value="none">None</option><option value="unknown">I don&apos;t know yet</option></select></Field>
      {value.mode === "amount" ? <Field label="A month"><input aria-label={`${label} a month`} inputMode="decimal" autoComplete="off" value={value.text} onChange={(e) => onChange({ ...value, text: e.target.value })} /></Field> : null}
    </div>
  );
}

/** Fills both shares from the server's rates. The percents can be changed and asked again. */
export function Suggest({ storeId, demo, gross, currency, fill }: { storeId: string; demo?: boolean; gross: string; currency: string; fill: (employee: number, company: number) => void }) {
  const [answer, setAnswer] = useState<Insurance | null>(null), [percents, setPercents] = useState<{ employee: string; company: string }>({ employee: "", company: "" }), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function ask(own: boolean) {
    const wage = readGross(gross);
    if (!wage) { setError("Enter the gross salary first."); return; }
    const e = Number(percents.employee), c = Number(percents.company);
    if (own && !(percents.employee.trim() && percents.company.trim() && e >= 0 && c >= 0 && e <= 100 && c <= 100)) { setError("Enter both percents."); return; }
    setBusy(true); setError("");
    try {
      const a = await getInsurance(storeId, { wage, ...(own ? { employeePercent: e, companyPercent: c } : {}) }, demo);
      setAnswer(a);
      if (a.available) { setPercents({ employee: String(a.employeePercent), company: String(a.companyPercent) }); fill(a.employeeInsurance!, a.companyInsurance!); }
    } catch (x) { setError(x instanceof Error ? x.message : "Could not suggest the insurance. Try again."); }
    finally { setBusy(false); }
  }
  return (
    <div className="mx-stack" data-testid="salary-insurance" style={{ gap: 8 }}>
      <div><Button disabled={busy} onClick={() => void ask(false)}>{busy ? "Asking…" : "Suggest insurance"}</Button></div>
      {answer ? (
        <>
          {!answer.available ? <p className="mx-note">Metrico has no insurance rates for {currency}. Enter the percents.</p> : null}
          {answer.rates?.outOfDate ? <p className="mx-exp-warn">These limits are of {answer.rates.year} and may have changed.</p> : null}
          {answer.available && answer.insuredWage !== undefined ? <p className="mx-note">Worked out on a wage of {exactAmount(answer.insuredWage, currency)}.</p> : null}
          <div className="mx-exp-two">
            <Field label="Employee %"><input inputMode="decimal" value={percents.employee} onChange={(e) => setPercents({ ...percents, employee: e.target.value })} /></Field>
            <Field label="Company %"><input inputMode="decimal" value={percents.company} onChange={(e) => setPercents({ ...percents, company: e.target.value })} /></Field>
          </div>
          <div><Button variant="ghost" disabled={busy} onClick={() => void ask(true)}>Use these percents</Button></div>
        </>
      ) : null}
      {error ? <p role="alert" className="mx-note">{error}</p> : null}
    </div>
  );
}

function PreviewBox({ preview, error, ctx }: { preview: SalaryPreview | null; error: string | null; ctx: Ctx }) {
  const money = (n: number) => exactAmount(n, preview!.currency);
  return (
    <section className="mx-exp-preview" aria-label="What this will do" aria-live="polite" data-testid="salary-preview">
      <h3>What this will do</h3>
      {error ? <p>Could not check this. {error}</p> : !preview ? <p className="mx-note">Fill in the name and the amounts to see the pay and the payments.</p> : (
        <>
          <p><strong>The employee is paid {money(preview.pay)} a month. It costs you {money(preview.total)} a month.</strong></p>
          {preview.notEntered.length ? <p className="mx-exp-warn">Not in these figures: {preview.notEntered.map((p) => PART_LABEL[p].toLowerCase()).join(", ")}.</p> : null}
          <ul>{preview.parts.map((p) => <li key={p.part}><span>{PART_LABEL[p.part]}</span> <strong>{money(p.amount)}</strong> <span className="mx-note">{p.payments[0] ? `first ${date(p.payments[0].date, ctx.today)}, ${moneyText(p.payments[0].planned, ctx.currency)}` : "no payment from today on"}</span></li>)}</ul>
        </>
      )}
    </section>
  );
}

export function SalaryForm({ ctx, onDone }: { ctx: Ctx; onDone: () => void }) {
  const [d, setD] = useState<SalaryDraft>(() => blankSalary(ctx.today.slice(0, 7)));
  const [tried, setTried] = useState(false), [preview, setPreview] = useState<SalaryPreview | null>(null), [previewError, setPreviewError] = useState<string | null>(null);
  const save = useSave(), request = useRef({ of: "", id: "" });
  const set = (change: Partial<SalaryDraft>) => setD((p) => ({ ...p, ...change }));
  const built = useMemo(() => buildSalary(d), [d]), asked = built.value ? JSON.stringify(built.value) : null;
  useEffect(() => {
    setPreview(null); setPreviewError(null);
    if (!asked) return;
    let late = false;
    const t = setTimeout(() => { previewSalary(ctx.storeId, JSON.parse(asked), ctx.demo).then((r) => { if (!late) setPreview(r); }, (e: unknown) => { if (!late) setPreviewError(e instanceof Error ? e.message : ""); }); }, 400);
    return () => { late = true; clearTimeout(t); };
  }, [asked, ctx.storeId, ctx.demo]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setTried(true);
    if (!ctx.canEdit || !built.value || !asked) return;
    if (request.current.of !== asked) request.current = { of: asked, id: crypto.randomUUID() };
    await save.run(() => createSalary(ctx.storeId, { ...built.value!, clientRequestId: request.current.id }), (x) => { ctx.changed(`"${x.name}" added.`); onDone(); });
  }
  const amounts: string[] = [];
  amountsOf(d, amounts);
  return (
    <form className="mx-exp-form" aria-label="Add a salary" noValidate onSubmit={(e) => void submit(e)}>
      <Field label="Name"><input value={d.name} maxLength={60} autoComplete="off" placeholder="A person or a team" onChange={(e) => set({ name: e.target.value })} /></Field>
      <NameSelect of="departments" value={d.departmentId} onChange={(departmentId) => set({ departmentId })} ctx={ctx} />
      <Field label={`Gross salary a month (${ctx.currency})`}><input inputMode="decimal" autoComplete="off" value={d.gross} onChange={(e) => set({ gross: e.target.value })} /></Field>
      <AmountChoice label="Income tax" value={d.tax} onChange={(tax) => set({ tax })} />
      <AmountChoice label="Employee's insurance" value={d.employee} onChange={(employee) => set({ employee })} />
      <AmountChoice label="Company's insurance" value={d.company} onChange={(company) => set({ company })} />
      <Suggest storeId={ctx.storeId} demo={ctx.demo} gross={d.gross} currency={ctx.currency} fill={(employee, company) => set({ employee: { mode: "amount", text: String(employee) }, company: { mode: "amount", text: String(company) } })} />
      <div className="mx-exp-two">
        <Field label="First month worked"><input type="month" value={d.fromMonth} onChange={(e) => set({ fromMonth: e.target.value })} /></Field>
        <Field label="Pay day"><input inputMode="numeric" value={d.payDay} onChange={(e) => set({ payDay: e.target.value })} /></Field>
      </div>
      <Field label="The pay of a month is paid"><select value={d.covers} onChange={(e) => set({ covers: e.target.value as SalaryDraft["covers"] })}><option value="SAME">In that month</option><option value="BEFORE">In the month after</option></select></Field>
      <Field label="Details (optional)"><textarea rows={2} maxLength={500} value={d.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      <details>
        <summary>More</summary>
        <div className="mx-stack">
          <Field label="Last month worked (optional)"><input type="month" min={d.fromMonth} value={d.lastMonth} onChange={(e) => set({ lastMonth: e.target.value })} /></Field>
          <div className="mx-exp-two">
            <Field label="Tax day, month after"><input inputMode="numeric" value={d.taxDay} onChange={(e) => set({ taxDay: e.target.value })} /></Field>
            <Field label="Insurance day, month after"><input inputMode="numeric" value={d.insuranceDay} onChange={(e) => set({ insuranceDay: e.target.value })} /></Field>
          </div>
          <label className="mx-exp-check"><input type="checkbox" checked={d.track} onChange={(e) => set({ track: e.target.checked })} /><span>I will mark each payment as paid myself</span></label>
        </div>
      </details>
      <PreviewBox preview={preview} error={previewError} ctx={ctx} />
      <FormErrors errors={tried && built.errors ? built.errors : save.errors} />
      {ctx.canEdit ? null : <p className="mx-note">Demo data cannot be changed.</p>}
      <div className="mx-exp-actions"><Button type="submit" variant="primary" disabled={save.busy || !ctx.canEdit}>{save.busy ? "Adding…" : "Add salary"}</Button></div>
    </form>
  );
}
