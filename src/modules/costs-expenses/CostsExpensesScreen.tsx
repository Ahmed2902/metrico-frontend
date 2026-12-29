"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Badge, Button, Card, EmptyState, LoadingState, figure } from "@/shared/design-system";
import { FigureCard, FilterChips, KpiRow, PageNotes, ReportPage, RowSheet } from "@/shared/design-system/kit";
import { Drawer } from "@/shared/design-system/Interactive";
import { can } from "@/modules/team/roles";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { ReadError, useRead, type Ctx } from "@/modules/expenses/components/expense-kit";
import { MonthPicker } from "@/modules/expenses/components/MonthPicker";
import { date as dayText, isMonth, monthName } from "@/modules/expenses/expenses.model";
import { listDepartments, listExpenses, listGroups } from "@/modules/expenses/expenses.api";
import { AddCost, type AddKind } from "./AddCost";
import { RowPanel } from "./RowPanel";
import { getCostMonth, type CostRow, type CostWarning } from "./costs-expenses.api";
import { AUTOMATIC_LINK, amountText, billsText, chips, kindLabel, kindsOf, repeatLabel, rowState, vatLine, warningText } from "./costs-expenses.model";
import "@/modules/expenses/components/expenses.css";
import "./costs-expenses.css";

type Panel = { is: "add"; kind: AddKind | null } | { is: "row"; key: string; name: string; last: CostRow } | null;

function Row({ r, currency, today, open }: { r: CostRow; currency: string; today: string; open: () => void }) {
  const money = (n: number) => exactAmount(n, currency), state = rowState(r), vat = vatLine(r, money);
  return (
    <li data-cost={r.key} data-kind={r.kind}>
      <div className="mx-cells">
        <span className="mx-exp-what">
          <button type="button" className="mx-link-button" onClick={open}>{r.name}</button>
          {r.details ? <span className="mx-note mx-costs-details">{r.details}</span> : null}
          {r.paidTo ? <span className="mx-note">Paid to {r.paidTo}</span> : null}
        </span>
        <span className="mx-costs-kind"><span>{r.kind === "OTHER" && r.group ? r.group : kindLabel(r.kind)}</span><span className="mx-note" data-testid="cost-repeat">{repeatLabel(r)}</span></span>
        <span className="mx-costs-when">{state ? <Badge tone={state.tone}>{state.text}</Badge> : null}{r.date ? <span className="mx-note">{dayText(r.date, today)}</span> : r.source === "AUTOMATIC" ? null : <span className="mx-note">No payment this month</span>}</span>
        <span className="mx-exp-amount"><strong>{figure(amountText({ amount: r.amount, knownAmount: r.knownAmount }, money))}</strong>{vat ? <span className="mx-note" data-testid="cost-vat">{vat}</span> : null}</span>
      </div>
    </li>
  );
}

/** What is probably wrong with the packaging costs, with the rows it is about. It never changes a figure. */
function Warnings({ warnings, open }: { warnings: CostWarning[]; open: (key: string) => void }) {
  const said = warnings.flatMap((w) => { const text = warningText(w); return text ? [{ ...w, text }] : []; });
  if (said.length === 0) return null;
  return (
    <section className="mx-fix" aria-labelledby="costs-check" data-testid="cost-warnings">
      <h3 id="costs-check">Check your packaging costs</h3>
      {said.map((w) => <p key={w.key} data-warning={w.key}>{w.text}</p>)}
      <div className="mx-costs-fix">
        {said.flatMap((w) => w.rows).map((r) => <button key={r.key} type="button" className="mx-link-button" onClick={() => open(r.key)}>Open {r.name}</button>)}
        <Link className="mx-card-link" href={AUTOMATIC_LINK.ORDER_COSTS!.href}>{AUTOMATIC_LINK.ORDER_COSTS!.label}</Link>
      </div>
    </section>
  );
}

/* Finance > Costs and expenses: everything that costs money in one month, in one list, once or repeating. Every figure is the server's. */
export function CostsExpensesScreen({ storeId, demo, role, timeZone, month: asked, onMonth }: { storeId: string; demo: boolean; role: string | null | undefined; timeZone: string; /** The month in the address. */ month: string | null; onMonth: (month: string | null) => void }) {
  const [version, setVersion] = useState(0), [message, setMessage] = useState(""), [panel, setPanel] = useState<Panel>(null);
  const [filter, setFilter] = useState(""), [repeats, setRepeats] = useState<"" | "repeating" | "once">(""), [page, setPage] = useState(1);
  const month = isMonth(asked) ? asked : null;
  const read = useRead(() => getCostMonth(storeId, { month: month ?? undefined, kind: kindsOf(filter), repeats: repeats || undefined, page }, demo), `${storeId}:${month ?? "now"}`, `${version}:${filter}:${repeats}:${page}`), d = read.data;
  // Whether the store records expenses yet, and the merchant's own groups. A store without it is asked to turn it on when something is added.
  const lists = useRead(async () => { await listExpenses(storeId, { limit: 1 }, demo); const [groups, departments] = await Promise.all([listGroups(storeId, demo), listDepartments(storeId, demo)]); return { groups, departments }; }, storeId, version);
  const changed = useCallback((text: string) => { setMessage(text); setVersion((v) => v + 1); }, []);
  const close = useCallback(() => setPanel(null), []);
  if (!d) return <Card title="Costs and expenses">{read.error ? <EmptyState title="Could not load your costs and expenses" description={read.error} action={<Button onClick={read.reload}>Try again</Button>} /> : <LoadingState lines={8} />}</Card>;

  const money = (n: number) => exactAmount(n, d.currency), name = monthName(d.month, d.today), canEdit = can(role, "editCosts") && !demo;
  const ctx: Ctx = { storeId, demo, canEdit, currency: d.currency, today: d.today, groups: lists.data?.groups ?? [], departments: lists.data?.departments ?? [], version, changed };
  const show = (next: () => void) => { setPage(1); next(); };
  const open = (r: CostRow) => { setMessage(""); setPanel({ is: "row", key: r.key, name: r.name, last: r }); };
  /** A warning can name a row that is on another page of the list, or filtered out. */
  const openKey = async (key: string) => {
    let row = d.items.find((i) => i.key === key);
    try { for (let n = 1, pages = 1; !row && n <= pages && n <= 20; n += 1) { const next = await getCostMonth(storeId, { month: d.month, page: n }, demo); pages = next.pagination.pages; row = next.items.find((i) => i.key === key); } } catch { /* said below */ }
    if (row) open(row); else setMessage("Could not open that cost. Look for it in the list below.");
  };
  // The panel shows the newest answer. A row that left the list (paid, or filtered out) keeps what it was opened with.
  const row = panel?.is === "row" ? d.items.find((i) => i.key === panel.key) ?? panel.last : null;
  const { inProfit, bills, planned } = d.totals;
  return (
    <ReportPage testId="costs-expenses" busy={read.loading} className="mx-exp mx-costs"
      controls={<MonthPicker month={d.month} current={d.currentMonth} first={d.firstMonth} last={d.lastMonth} choose={(m) => { setPage(1); onMonth(m === d.currentMonth ? null : m); }} />}
      actions={<>{canEdit ? null : <span className="mx-note">{demo ? "Demo data cannot be changed." : "Only owners and admins can change this."}</span>}<Button variant="primary" disabled={!canEdit} onClick={() => { setMessage(""); setPanel({ is: "add", kind: null }); }}>Add</Button></>}>
      <p role="status" className="mx-exp-said" data-testid="costs-said">{message}</p>
      {read.error ? <ReadError what="the newest figures" error={read.error} retry={read.reload} /> : null}
      <KpiRow label={name}>
        <FigureCard id="costs-in-profit" icon="money" label={`Costs in the profit of ${name}`} value={d.range ? amountText(inProfit, money) : "Not yet"} notes={[d.range ? (d.complete ? "The same as the costs in Profit and loss." : `Up to ${dayText(d.range.to, d.today)}, the same as the costs in Profit and loss.`) : "This month has not started.", d.range && inProfit.amount === null ? "A cost with \"At least\" or a dash below is not fully known yet." : null]} />
        <FigureCard id="costs-bills" icon="wallet" label={`Bills of ${name}`} value={bills.total === null ? "Unknown" : money(bills.total)} notes={[...billsText(bills, money), planned ? `${money(planned)} of planned stock orders is not in it.` : null]} />
      </KpiRow>
      <Warnings warnings={d.warnings ?? []} open={(key) => void openKey(key)} />
      <Card title={`Everything in ${name}`} padded={false} money>
        <div className="mx-costs-filters mx-sheet-note">
          <FilterChips ariaLabel="Show one kind of cost" chips={chips(d.totals.byKind, d.totals.rows, filter)} value={filter} onChange={(id) => show(() => setFilter(id))} />
          <div className="mx-segmented" role="group" aria-label="One time or repeating">{([["", "All"], ["once", "One time"], ["repeating", "Repeating"]] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={repeats === id} onClick={() => show(() => setRepeats(id))}>{label}</button>)}</div>
        </div>
        <RowSheet data-testid="cost-list" head={["What", "Kind", "State", "Amount"]} cols="minmax(0, 1.9fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 0.9fr)">
          {d.items.length === 0 ? <p className="mx-note">{d.totals.rows === 0 ? `Nothing in ${name} yet. Add a stock order, a salary or a bill.` : "Nothing matches these filters."}</p>
            : <ul className="mx-exp-list">{d.items.map((r) => <Row key={r.key} r={r} currency={d.currency} today={d.today} open={() => open(r)} />)}</ul>}
        </RowSheet>
        {d.pagination.pages > 1 ? (
          <div className="mx-row mx-pager mx-sheet-note" role="navigation" aria-label="Pages of costs">
            <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span className="mx-note">Page {d.pagination.page} of {d.pagination.pages}</span><Button disabled={page >= d.pagination.pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        ) : null}
      </Card>
      <PageNotes>
        <p className="mx-note">The two figures at the top answer different questions, so they are never added. A stock order is a bill when you pay it and a cost when it sells. A year of software is one bill and a small cost every month.</p>
        <p className="mx-note">Ads, shipping, payment fees and the cost of the products you sold come from your connected accounts and orders. Their companies take the money themselves, so they are in the profit figure and not in your bills.</p>
      </PageNotes>
      <Drawer open={panel !== null} onClose={close} title={panel?.is === "row" ? panel.name : "Add a cost"}>
        {panel?.is === "add" ? <AddCost ctx={ctx} timeZone={timeZone} kind={panel.kind} choose={(kind) => setPanel({ is: "add", kind })} lists={{ missing: lists.status === 404 && lists.code === "EXPENSES_NOT_ENABLED", loading: lists.loading && !lists.data, error: lists.status === 404 ? null : lists.error, reload: lists.reload }} canSwitch={can(role, "manageFeatureFlags")} canRecordLoss={d.warnings !== undefined} onDone={close} />
          : row ? <RowPanel key={row.key} row={row} month={d.month} ctx={ctx} timeZone={timeZone} message={message} onGone={close} onChanged={() => setVersion((v) => v + 1)} /> : null}
      </Drawer>
    </ReportPage>
  );
}
