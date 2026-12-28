"use client";

import { useState, type ReactNode } from "react";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { ReportPage, RowSheet } from "@/shared/design-system/kit";
import { Drawer } from "@/shared/design-system/Interactive";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { CASH_FORECAST_FLAG } from "@/modules/shell/route-map";
import { can } from "@/modules/team/roles";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { getExpenseMonth, listDepartments, listExpenses, listGroups, type Expense, type ExpenseList, type ExpenseMonth, type NamedPart } from "../expenses.api";
import { date, groupExpenses, lastPaymentText, monthName, monthOf, nextLabel, repeatText, sumText, type GroupBy } from "../expenses.model";
import { ReadError, readAll, useRead, type Ctx } from "./expense-kit";
import { listSalaries } from "../salaries.api";
import { SalaryForm } from "./SalaryForm";
import { SalaryDetail } from "./SalaryDetail";
import { ExpenseDetail } from "./ExpenseDetail";
import { ExpenseForm } from "./ExpenseForm";
import { TurnOffExpenses, TurnOnExpenses } from "./ExpensesSwitch";
import { ExpenseNames } from "./ExpenseNames";
import { OlderCosts } from "./OlderCosts";
import "./expenses.css";

type Panel = { is: "salary-add" } | { is: "salary"; id: string; name: string } | { is: "add" } | { is: "names" } | { is: "expense"; id: string; name: string } | null;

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
    <Card title="All salaries and bills" padded={false} money actions={<Button variant="ghost" onClick={names}>Groups and departments</Button>}>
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

/* Finance > Costs and expenses > Cost settings: every salary, bill and repeating cost in the merchant's own groups, whatever the month. What a month costs is on the page itself.
   `older` shows instead while the store does not have it yet. */
export function ExpensesScreen({ storeId, demo, role, older }: { storeId: string; demo: boolean; role: string | null | undefined; older: ReactNode }) {
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const first = useRead<ExpenseList>(() => listExpenses(storeId, { state: "ACTIVE", limit: 1 }, demo), storeId, version), today = first.data?.today, month = today ? monthOf(today) : null;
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
  const openPanel = (p: Panel) => { setMessage(""); setPanel(p); };
  const close = () => setPanel(null);
  const open = (id: string, name: string) => openPanel({ is: "expense", id, name });
  return (
    <ReportPage testId="expenses" className="mx-exp"
      actions={<>{ctx.canEdit ? null : <span className="mx-note">{demo ? "Demo data cannot be changed." : "Only owners and admins can change this."}</span>}{salaries.data && (ctx.canEdit || demo) ? <Button onClick={() => openPanel({ is: "salary-add" })}>{demo ? "Try adding a salary" : "Add salary"}</Button> : null}{ctx.canEdit ? <Button variant="primary" onClick={() => openPanel({ is: "add" })}>Add an expense</Button> : null}</>}>
      <p role="status" className="mx-exp-said" data-testid="expenses-said">{message}</p>
      {salaries.error && salaries.status !== 404 && !salaries.data ? <ReadError what="your salaries" error={salaries.error} retry={salaries.reload} /> : null}
      {names.error ? <ReadError what="your groups and departments" error={names.error} retry={names.reload} /> : null}
            <AllExpenses ctx={ctx} month={month} figures={figures.data} open={open} names={() => openPanel({ is: "names" })} salary={(id, name) => openPanel({ is: "salary", id, name })} />
      <OlderCosts costs={first.data.withoutPaymentDay} ctx={ctx} />
      {canSwitch ? <TurnOffExpenses storeId={storeId} onDone={changed} /> : null}
      <Drawer open={panel !== null} onClose={close} title={panel?.is === "salary-add" ? "Add salary" : panel?.is === "salary" ? panel.name : panel?.is === "add" ? "Add an expense" : panel?.is === "names" ? "Groups and departments" : panel?.is === "expense" ? panel.name : ""}>
        {panel?.is === "salary-add" ? <div className="mx-exp"><SalaryForm ctx={ctx} onDone={close} /></div> : panel?.is === "salary" ? <div className="mx-exp"><SalaryDetail key={panel.id} id={panel.id} ctx={ctx} onDone={close} /></div> : panel?.is === "add" ? <div className="mx-exp"><ExpenseForm ctx={ctx} onDone={close} /></div> : panel?.is === "names" ? <ExpenseNames ctx={ctx} message={message} /> : panel?.is === "expense" ? <ExpenseDetail key={panel.id} id={panel.id} ctx={ctx} message={message} onGone={close} /> : null}
      </Drawer>
    </ReportPage>
  );
}
