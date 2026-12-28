"use client";

import { useState } from "react";
import { Button, LoadingState } from "@/shared/design-system";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { changeSalary, endSalary, getSalary, removeSalary, type Salary, type SalaryPart, type SalaryRowPart } from "../salaries.api";
import { editExpense } from "../expenses.api";
import { date, monthName } from "../expenses.model";
import { amountsOf, choiceOf, PART_LABEL } from "../salaries.model";
import { ReadError, useRead, useSave, type Ctx } from "./expense-kit";
import { AmountChoice, Suggest } from "./SalaryForm";

const PARTS: [SalaryPart, "pay" | "incomeTax" | "employeeInsurance" | "companyInsurance"][] = [["PAY", "pay"], ["INCOME_TAX", "incomeTax"], ["EMPLOYEE_INSURANCE", "employeeInsurance"], ["COMPANY_INSURANCE", "companyInsurance"]];

function Change({ s, ctx }: { s: Salary; ctx: Ctx }) {
  const start = (part: SalaryPart, p: SalaryRowPart | null) => choiceOf(p ? p.amount : s.none?.includes(part) ? 0 : null);
  const [from, setFrom] = useState(ctx.today.slice(0, 7)), [gross, setGross] = useState(String(s.gross));
  const [tax, setTax] = useState(() => start("INCOME_TAX", s.incomeTax)), [employee, setEmployee] = useState(() => start("EMPLOYEE_INSURANCE", s.employeeInsurance)), [company, setCompany] = useState(() => start("COMPANY_INSURANCE", s.companyInsurance));
  const save = useSave(), [local, setLocal] = useState<string[]>([]);
  return (
    <form className="mx-exp-form" aria-label="Change the salary" noValidate onSubmit={(e) => {
      e.preventDefault();
      const errors: string[] = [], amounts = amountsOf({ gross, tax, employee, company }, errors);
      setLocal(errors);
      if (errors.length) return;
      void save.run(() => changeSalary(ctx.storeId, s.id, { fromMonth: from, ...amounts }), () => ctx.changed(`"${s.name}" changed from ${monthName(from)}.`));
    }}>
      <h3>Change from a month</h3>
      <Field label="From month"><input type="month" min={ctx.today.slice(0, 7)} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
      <Field label={`Gross salary a month (${s.currencyCode})`}><input inputMode="decimal" value={gross} onChange={(e) => setGross(e.target.value)} /></Field>
      <AmountChoice label="Income tax" value={tax} onChange={setTax} />
      <AmountChoice label="Employee's insurance" value={employee} onChange={setEmployee} />
      <AmountChoice label="Company's insurance" value={company} onChange={setCompany} />
      <Suggest storeId={ctx.storeId} gross={gross} currency={s.currencyCode} fill={(e, c) => { setEmployee({ mode: "amount", text: String(e) }); setCompany({ mode: "amount", text: String(c) }); }} />
      <FormErrors errors={local.length ? local : save.errors} />
      <div><Button type="submit" variant="primary" disabled={save.busy}>{save.busy ? "Saving…" : "Save the change"}</Button></div>
    </form>
  );
}

function End({ s, ctx, onDone }: { s: Salary; ctx: Ctx; onDone: () => void }) {
  const [last, setLast] = useState(ctx.today.slice(0, 7)), [asking, setAsking] = useState(false), end = useSave(), remove = useSave();
  return (
    <div className="mx-stack">
      {s.state === "ENDED" ? <p className="mx-note">This salary has ended.</p> : <form className="mx-exp-form" aria-label="End the salary" noValidate onSubmit={(e) => { e.preventDefault(); void end.run(() => endSalary(ctx.storeId, s.id, last), () => ctx.changed(`"${s.name}" ends with ${monthName(last)}.`)); }}>
        <h3>End it</h3>
        <Field label="Last month worked"><input type="month" value={last} onChange={(e) => setLast(e.target.value)} /></Field>
        <FormErrors errors={end.errors} />
        <div><Button type="submit" disabled={end.busy || !last}>{end.busy ? "Saving…" : "End with this month"}</Button></div>
      </form>}
      {s.canRemove ? (
        <div className="mx-stack">
          {asking ? (
            <div role="group" aria-label="Confirm remove" className="mx-exp-actions">
              <span className="mx-note">Remove it only if it was typed by mistake: past months change too.</span>
              <Button variant="primary" disabled={remove.busy} onClick={() => void remove.run(() => removeSalary(ctx.storeId, s.id), () => { ctx.changed(`"${s.name}" removed.`); onDone(); })}>Yes, remove it</Button>
              <Button variant="ghost" onClick={() => setAsking(false)}>Cancel</Button>
            </div>
          ) : <div><Button variant="ghost" onClick={() => setAsking(true)}>Remove salary</Button></div>}
          <FormErrors errors={remove.errors} />
        </div>
      ) : null}
    </div>
  );
}

/** The merchant's own words. They are kept on the pay, and can change also after the salary has ended. */
function Details({ s, ctx }: { s: Salary; ctx: Ctx }) {
  const [text, setText] = useState<string | null>(null), save = useSave();
  if (text === null) return <>{s.notes ? <p data-testid="salary-details">{s.notes}</p> : null}{ctx.canEdit ? <div><Button variant="ghost" onClick={() => setText(s.notes ?? "")}>{s.notes ? "Change the details" : "Add details"}</Button></div> : null}</>;
  return (
    <form className="mx-exp-form" aria-label="Details of the salary" onSubmit={(e) => { e.preventDefault(); void save.run(() => editExpense(ctx.storeId, s.pay.expenseId, { notes: text.trim() || null }), () => { setText(null); ctx.changed(`The details of "${s.name}" are saved.`); }); }}>
      <Field label="Details"><textarea rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <FormErrors errors={save.errors} />
      <div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy}>{save.busy ? "Saving…" : "Save details"}</Button><Button variant="ghost" type="button" onClick={() => setText(null)}>Cancel</Button></div>
    </form>
  );
}

export function SalaryDetail({ id, ctx, onDone }: { id: string; ctx: Ctx; onDone: () => void }) {
  const read = useRead(() => getSalary(ctx.storeId, id, ctx.demo), `${ctx.storeId}:${id}`, ctx.version), s = read.data;
  if (read.error && !s) return <ReadError what="this salary" error={read.error} retry={read.reload} />;
  if (!s) return <LoadingState lines={5} compact />;
  const money = (n: number) => exactAmount(n, s.currencyCode);
  return (
    <div className="mx-stack" data-testid="salary-detail">
      <p className="mx-note">{s.departmentName ? `${s.departmentName} · ` : ""}from {monthName(s.fromMonth)}{s.lastMonth ? ` to ${monthName(s.lastMonth)}` : ""}</p>
      {s.notes === undefined ? null : <Details s={s} ctx={ctx} />}
      <dl className="mx-tiles"><div><dt>Gross a month</dt><dd>{money(s.gross)}</dd></div><div><dt>Cost a month, with the company&apos;s share</dt><dd>{money(s.total)}</dd></div></dl>
      <ul className="mx-exp-list">{PARTS.map(([key, field]) => { const p = s[field]; return (
        <li key={key} data-part={key}><div className="mx-exp-line"><span className="mx-exp-what"><span>{PART_LABEL[key]}</span>{p?.nextPayment ? <span className="mx-note">next {date(p.nextPayment.date, ctx.today)}</span> : null}{p?.nextChange ? <span className="mx-note">{money(p.nextChange.amount)} from {date(p.nextChange.fromDate, ctx.today)}</span> : null}</span><span className="mx-exp-amount"><strong>{p ? money(p.amount) : s.none?.includes(key) ? "None" : "Not entered"}</strong></span></div></li>
      ); })}</ul>
      {ctx.canEdit ? <>{s.state === "ACTIVE" ? <Change key={`${s.id}-${ctx.version}`} s={s} ctx={ctx} /> : null}<End s={s} ctx={ctx} onDone={onDone} /></> : <p className="mx-note">{ctx.demo ? "Demo data cannot be changed." : "Only owners and admins can change this."}</p>}
    </div>
  );
}
