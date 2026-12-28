"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BarList, Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { FigureCard, KpiRow, PageNotes, ReportPage, RowSheet } from "@/shared/design-system/kit";
import { Drawer } from "@/shared/design-system/Interactive";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { CASH_FORECAST_FLAG, PROFIT_AND_LOSS_FLAG } from "@/modules/shell/route-map";
import { can } from "@/modules/team/roles";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { getExpenseMonth, listDepartments, listExpenses, listGroups, listPayments, type Expense, type ExpenseList, type ExpenseMonth, type NamedPart, type Sum } from "../expenses.api";
import { date, groupExpenses, isMonth, lastDay, lastPaymentText, missingRate, monthName, monthOf, nextLabel, repeatText, sections, sumText, type GroupBy } from "../expenses.model";
import { ReadError, readAll, useRead, type Ctx } from "./expense-kit";
import { listSalaries } from "../salaries.api";
import { SalaryForm } from "./SalaryForm";
import { SalaryDetail } from "./SalaryDetail";
import { ExpenseDetail } from "./ExpenseDetail";
import { ExpenseForm } from "./ExpenseForm";
import { TurnOffExpenses, TurnOnExpenses } from "./ExpensesSwitch";
import { ExpenseNames } from "./ExpenseNames";
import { MonthPicker } from "./MonthPicker";
import { OlderCosts } from "./OlderCosts";
import { PaymentRow } from "./PaymentRow";
import "./expenses.css";

type Panel = { is: "salary-add" } | { is: "salary"; id: string; name: string } | { is: "add" } | { is: "names" } | { is: "expense"; id: string; name: string } | null;

const paidWords = (p: { paid: number | null; stillToPay: number | null }, currency: string) => (p.paid === null || p.stillToPay === null ? "" : p.stillToPay === 0 ? "All paid." : `${exactAmount(p.paid, currency)} paid, ${exactAmount(p.stillToPay, currency)} still to pay.`);

function MonthFigures({ m, name }: { m: ExpenseMonth; name: string }) {
  const cash = m.cashOnly.total !== 0;
  const card = (id: string, icon: "wallet" | "money" | "bank", label: string, sum: Sum, text: string) => <FigureCard id={id} icon={icon} label={label} value={sumText(sum, m.currency)} notes={[text, missingRate(sum)]} />;
  return (
    <KpiRow label={name}>
      {card("to-pay-total", "wallet", `To pay in ${name}`, m.expenses, m.expenses.total === 0 ? "No payment is planned." : paidWords(m.expenses, m.currency))}
      {m.cost ? card("cost-total", "money", `Cost of ${name}`, m.cost, "What your profit counts for this month.") : null}
      {cash ? card("cash-only-total", "bank", "Loans and owner withdrawals", m.cashOnly, `Not in profit. ${paidWords(m.cashOnly, m.currency)}`) : null}
    </KpiRow>
  );
}

/** What is to pay in the month, by the merchant's own groups and departments, as the server added them up. */
function Split({ m, name }: { m: ExpenseMonth; name: string }) {
  const bars = (parts: NamedPart[], none: string) => parts.map((p) => ({ key: p.id ?? "none", label: p.name ?? none, value: p.total ?? p.knownTotal, display: sumText(p, m.currency) }));
  const groups = bars(m.groups, "No group"), departments = m.departments.some((d) => d.id) ? bars(m.departments, "No department") : [];
  if (![...groups, ...departments].some((b) => b.value > 0)) return null;
  return (
    <div className="mx-halves" data-testid="expense-split">
      {groups.length ? <Card title={`To pay in ${name}, by group`} money><BarList ariaLabel={`To pay in ${name}, by group`} items={groups} /></Card> : null}
      {departments.length ? <Card title={`To pay in ${name}, by department`} money><BarList ariaLabel={`To pay in ${name}, by department`} items={departments} /></Card> : null}
    </div>
  );
}

function CostNotes({ m, open }: { m: ExpenseMonth | null; /** The month is not over. */ open: boolean }) {
  const statement = useStoreFlag(PROFIT_AND_LOSS_FLAG);
  return (
    <PageNotes>
      {m?.cost ? <p className="mx-note">&quot;To pay&quot; and &quot;Cost&quot; can differ: a year of rent paid in one month is all in &quot;To pay&quot;, and only one month of it is in &quot;Cost&quot;. VAT can make them differ too: &quot;Cost&quot; leaves out VAT your business gets back, and adds VAT on top that it does not get back.</p> : null}
      {m?.cost && open && statement ? <p className="mx-note" data-testid="cost-and-pnl">&quot;Cost&quot; is for the whole month. Profit and loss counts the days up to today, so the two are the same once the month is over.</p> : null}
      <p className="mx-note">Ad spend, shipping, payment fees and product costs are counted on their own. <Link className="mx-card-link" href="/app/finance?tab=costs">See your costs</Link></p>
    </PageNotes>
  );
}

function ToPay({ month, ctx, open }: { month: string; ctx: Ctx; open: (id: string, name: string) => void }) {
  const current = month === monthOf(ctx.today), name = monthName(month, ctx.today), demo = ctx.demo;
  const read = useRead(async () => {
    const [inMonth, late] = await Promise.all([
      readAll((page) => listPayments(ctx.storeId, { from: `${month}-01`, to: lastDay(month), limit: 100, page }, demo)),
      current ? readAll((page) => listPayments(ctx.storeId, { status: "LATE", limit: 100, page }, demo)) : null,
    ]);
    return sections(late?.items ?? [], inMonth.items);
  }, `${ctx.storeId}:${month}`, ctx.version);
  return (
    <Card title={`Payments in ${name}`} padded={false} money>
      <RowSheet data-testid="to-pay" aria-busy={read.loading} head={["Payment", "Day", "State", "Amount"]} cols="minmax(0, 1.5fr) minmax(0, 1.5fr) minmax(0, 0.8fr) minmax(0, 1fr)">
        {read.error ? <ReadError what="the payments" error={read.error} retry={read.reload} /> : null}
        {!read.data ? (read.error ? null : <LoadingState lines={4} compact />) : read.data.length === 0 ? <p className="mx-note">No payment in {name}.</p> : read.data.map((s) => (
          <section key={s.id} aria-label={s.title} data-section={s.id}>
            <h3>{s.title}</h3>
            <ul className="mx-exp-list">{s.items.map((p) => <PaymentRow key={`${p.expenseId}/${p.periodStart}`} p={p} ctx={ctx} onOpen={() => open(p.expenseId, p.name)} />)}</ul>
          </section>
        ))}
      </RowSheet>
    </Card>
  );
}

function ExpenseRow({ e, ctx, open }: { e: Expense; ctx: Ctx; open: () => void }) {
  const next = e.state === "ENDED" && e.lastPayment ? lastPaymentText(e.lastPayment, ctx.today) : [e.nextPayment ? `${nextLabel(e.nextPayment)}: ${date(e.nextPayment.date, ctx.today)}.` : "", e.lastPayment ? lastPaymentText(e.lastPayment, ctx.today) : ""].filter(Boolean).join(" ");
  return (
    <li data-expense={e.id}>
      <div className="mx-cells">
        <span className="mx-exp-what"><button type="button" className="mx-link-button" onClick={open}>{e.name}</button></span><span className="mx-note">{repeatText(e, ctx.today)}</span><span className="mx-note">{next}</span>
        <span className="mx-exp-amount"><strong>{exactAmount(e.amount, e.currencyCode)}</strong>{e.nextChange ? <span className="mx-note">{exactAmount(e.nextChange.amount, e.currencyCode)} from {date(e.nextChange.fromDate, ctx.today)}</span> : null}</span>
      </div>
    </li>
  );
}

/** The expenses of one salary stand together, under its name, in the place of the first of them. */
function withSalaries(items: Expense[]): ({ salaryId: null; e: Expense } | { salaryId: string; name: string; parts: Expense[] })[] {
  const seen = new Set<string>();
  return items.flatMap((e): ReturnType<typeof withSalaries> => {
    if (!e.salaryId) return [{ salaryId: null, e }];
    if (seen.has(e.salaryId)) return [];
    seen.add(e.salaryId);
    const order = ["PAY", "INCOME_TAX", "EMPLOYEE_INSURANCE", "COMPANY_INSURANCE"], parts = items.filter((x) => x.salaryId === e.salaryId).sort((a, b) => order.indexOf(a.salaryPart!) - order.indexOf(b.salaryPart!)), pay = parts.find((x) => x.salaryPart === "PAY");
    // The pay carries the name as typed; the other parts add what they are after it.
    return [{ salaryId: e.salaryId, name: pay?.name ?? e.name.replace(/, (?:income tax|insurance \((?:employee|company)\))$/, ""), parts }];
  });
}

function AllExpenses({ ctx, month, figures, open, names, salary }: { ctx: Ctx; month: string; figures: ExpenseMonth | null; open: (id: string, name: string) => void; names: () => void; salary: (id: string, name: string) => void }) {
  const cashOn = useStoreFlag(CASH_FORECAST_FLAG);
  const [by, setBy] = useState<GroupBy>("group");
  const [state, setState] = useState<"ACTIVE" | "ENDED">("ACTIVE");
  const read = useRead(() => readAll((page) => listExpenses(ctx.storeId, { state, page, limit: 100 }, ctx.demo)), `${ctx.storeId}:${state}`, ctx.version);
  const parts: NamedPart[] = (by === "group" ? figures?.groups : figures?.departments) ?? [];
  const inMonth = (id: string | null) => parts.find((p) => p.id === id), name = monthName(month, ctx.today);
  return (
    <Card title="All expenses" padded={false} money actions={<Button variant="ghost" onClick={names}>Groups and departments</Button>}>
      <div data-testid="all-expenses" aria-busy={read.loading}>
        <div className="mx-exp-choices mx-sheet-note">
          <div className="mx-segmented" role="group" aria-label="Show by"><button type="button" aria-pressed={by === "group"} onClick={() => setBy("group")}>By group</button><button type="button" aria-pressed={by === "department"} onClick={() => setBy("department")}>By department</button></div>
          <div className="mx-segmented" role="group" aria-label="Which expenses"><button type="button" aria-pressed={state === "ACTIVE"} onClick={() => setState("ACTIVE")}>Active</button><button type="button" aria-pressed={state === "ENDED"} onClick={() => setState("ENDED")}>Ended</button></div>
        </div>
        <RowSheet head={["Expense", "Repeats", "Next payment", "Amount"]} cols="minmax(0, 1.5fr) minmax(0, 1.5fr) minmax(0, 1.2fr) minmax(0, 0.8fr)">
        {read.error ? <ReadError what="the expenses" error={read.error} retry={read.reload} /> : null}
        {!read.data ? (read.error ? null : <LoadingState lines={4} compact />) : read.data.items.length === 0 ? <p className="mx-note">{state === "ACTIVE" ? "Nothing here yet. Add salaries, rent and every other payment your business makes." : "No expense has ended."}</p> : groupExpenses(read.data.items, by).map((g) => {
          const part = g.cashOnly ? figures?.cashOnly : inMonth(g.id);
          return (
            <section key={g.key} aria-label={g.name} data-group={g.key}>
              <h3><span>{g.name}</span>{part && figures ? <span className="mx-note" data-testid="group-total">{name}: {sumText(part, figures.currency)}</span> : null}</h3>
              {g.cashOnly ? <p className="mx-note">Loan repayments and money the owner takes out. {cashOn ? "They lower your cash forecast, never your profit." : "They never lower your profit."}</p> : null}
              <ul className="mx-exp-list">{withSalaries(g.items).map((row) => (row.salaryId === null ? <ExpenseRow key={row.e.id} e={row.e} ctx={ctx} open={() => open(row.e.id, row.e.name)} /> : (
                <li key={row.salaryId} data-salary={row.salaryId} className="mx-exp-salary">
                  <div className="mx-exp-line"><span className="mx-exp-what"><strong>{row.name}</strong><span className="mx-note">Salary</span></span><Button variant="ghost" onClick={() => salary(row.salaryId!, row.name)} aria-label={`Open the salary of ${row.name}`}>Open salary</Button></div>
                  <ul className="mx-exp-list">{row.parts.map((e) => <ExpenseRow key={e.id} e={e} ctx={ctx} open={() => open(e.id, e.name)} />)}</ul>
                </li>
              )))}</ul>
            </section>
          );
        })}
        </RowSheet>
      </div>
    </Card>
  );
}

/* Finance > Expenses: what has to be paid in a month, what the month costs, and every expense in the merchant's own groups.
   `older` shows instead while the store does not have it yet. */
export function ExpensesScreen({ storeId, demo, role, older }: { storeId: string; demo: boolean; role: string | null | undefined; older: ReactNode }) {
  const asked = useSearchParams().get("month");
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const [chosen, setChosen] = useState<string | null>(isMonth(asked) ? asked : null);
  const first = useRead<ExpenseList>(() => listExpenses(storeId, { state: "ACTIVE", limit: 1 }, demo), storeId, version), today = first.data?.today, month = chosen ?? (today ? monthOf(today) : null);
  const names = useRead(async () => (first.data ? { groups: await listGroups(storeId, demo), departments: await listDepartments(storeId, demo) } : null), `${storeId}:${first.data ? "on" : "off"}`, version);
  const figures = useRead(async () => (first.data && month ? getExpenseMonth(storeId, month, demo) : null), `${storeId}:${first.data ? month : "off"}`, version);

  // A server without salaries answers 404: then there is no "Add salary", and nothing else changes.
  const salaries = useRead(async () => (first.data ? listSalaries(storeId, demo) : null), `${storeId}:${first.data ? "on" : "off"}`, version);
  const changed = (text: string) => { setMessage(text); setVersion((v) => v + 1); };
  const canSwitch = can(role, "manageFeatureFlags") && !demo;
  if (first.status === 404) return (
    <div className="mx-stack">
      <p role="status" className="mx-exp-said" data-testid="expenses-said">{message}</p>
      {first.code === "EXPENSES_NOT_ENABLED" && !demo ? <TurnOnExpenses storeId={storeId} canSwitch={canSwitch} onDone={changed} /> : null}
      {older}
    </div>
  );
  if (!first.data || !today || !month) return <Card title="Expenses">{first.error ? <EmptyState title="Could not load your expenses" description={first.error} action={<Button onClick={first.reload}>Try again</Button>} /> : <LoadingState lines={5} />}</Card>;
  const ctx: Ctx = {
    storeId, demo, canEdit: can(role, "editCosts") && !demo, currency: first.data.currency, today, groups: names.data?.groups ?? [], departments: names.data?.departments ?? [], version,
    changed,
  };
  const choose = (m: string) => {
    setChosen(m);
    const q = new URLSearchParams(window.location.search);
    if (m === monthOf(today)) q.delete("month"); else q.set("month", m);
    try { window.history.replaceState(null, "", `${window.location.pathname}?${q}`); } catch { /* the address keeps the last month it took */ }
  };
  const openPanel = (p: Panel) => { setMessage(""); setPanel(p); };
  const close = () => setPanel(null);
  const open = (id: string, name: string) => openPanel({ is: "expense", id, name });
  return (
    <ReportPage testId="expenses" className="mx-exp" controls={<MonthPicker month={month} current={monthOf(today)} choose={choose} />}
      actions={<>{ctx.canEdit ? null : <span className="mx-note">{demo ? "Demo data cannot be changed." : "Only owners and admins can change this."}</span>}{salaries.data && (ctx.canEdit || demo) ? <Button onClick={() => openPanel({ is: "salary-add" })}>{demo ? "Try adding a salary" : "Add salary"}</Button> : null}{ctx.canEdit ? <Button variant="primary" onClick={() => openPanel({ is: "add" })}>Add an expense</Button> : null}</>}>
      <p role="status" className="mx-exp-said" data-testid="expenses-said">{message}</p>
      {salaries.error && salaries.status !== 404 && !salaries.data ? <ReadError what="your salaries" error={salaries.error} retry={salaries.reload} /> : null}
      {names.error ? <ReadError what="your groups and departments" error={names.error} retry={names.reload} /> : null}
      {figures.error ? <ReadError what="the figures of this month" error={figures.error} retry={figures.reload} /> : figures.data ? <><MonthFigures m={figures.data} name={monthName(month, today)} /><Split m={figures.data} name={monthName(month, today)} /></> : <Card title={monthName(month, today)}><LoadingState lines={2} compact /></Card>}
      <ToPay month={month} ctx={ctx} open={open} />
      <AllExpenses ctx={ctx} month={month} figures={figures.data} open={open} names={() => openPanel({ is: "names" })} salary={(id, name) => openPanel({ is: "salary", id, name })} />
      <OlderCosts costs={first.data.withoutPaymentDay} ctx={ctx} />
      <CostNotes m={figures.data} open={month === monthOf(today)} />
      {canSwitch ? <TurnOffExpenses storeId={storeId} onDone={changed} /> : null}
      <Drawer open={panel !== null} onClose={close} title={panel?.is === "salary-add" ? "Add salary" : panel?.is === "salary" ? panel.name : panel?.is === "add" ? "Add an expense" : panel?.is === "names" ? "Groups and departments" : panel?.is === "expense" ? panel.name : ""}>
        {panel?.is === "salary-add" ? <div className="mx-exp"><SalaryForm ctx={ctx} onDone={close} /></div> : panel?.is === "salary" ? <div className="mx-exp"><SalaryDetail key={panel.id} id={panel.id} ctx={ctx} onDone={close} /></div> : panel?.is === "add" ? <div className="mx-exp"><ExpenseForm ctx={ctx} onDone={close} /></div> : panel?.is === "names" ? <ExpenseNames ctx={ctx} message={message} /> : panel?.is === "expense" ? <ExpenseDetail key={panel.id} id={panel.id} ctx={ctx} message={message} onGone={close} /> : null}
      </Drawer>
    </ReportPage>
  );
}
