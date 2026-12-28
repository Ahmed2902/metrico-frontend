"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { BarList } from "@/shared/design-system";
import { FigureCard, KpiRow, PageNotes, ReportPage, RowSheet } from "@/shared/design-system/kit";
import { dayText } from "@/modules/business-performance/ad-freshness.model";
import { saveCashSettings } from "@/modules/business/cash-forecast.api";
import { ReadError, useRead } from "@/modules/expenses/components/expense-kit";
import { can } from "@/modules/team/roles";
import { getOwedOrders, getWhoOwesWhat, savePaidUpTo, type Payout, type Supplier, type WhoOwesWhat } from "./who-owes-what.api";
import { basisText, BILL_LABEL, count, figure, money, notIncludedText, pageDecimals, reasonText, stateText } from "./who-owes-what.model";
import "./who-owes-what.css";

type Ctx = { storeId: string; demo: boolean; /** Why nothing can be saved here, or null when it can. */ locked: string | null; currency: string; today: string; decimals: number; saved: () => void };
const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Try again in a moment.");

/** One save at a time for a form, with what went wrong said under it. */
function useSaving(saved: () => void) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function run(work: () => Promise<unknown>, done?: () => void) {
    setBusy(true); setError("");
    try { await work(); done?.(); saved(); }
    catch (e) { setError(messageOf(e)); }
    finally { setBusy(false); }
  }
  return { busy, error, setError, run };
}

/** The usual days a courier, or every payment company, takes to pay. */
function DaysForm({ ctx, p }: { ctx: Ctx; p: Payout }) {
  const field = p.key === "cod" ? "codPayoutDelayDays" : "cardPayoutDelayDays";
  const [draft, setDraft] = useState<string | null>(null), save = useSaving(ctx.saved), id = useId(), value = draft ?? (p.payoutDays === null ? "" : String(p.payoutDays));
  const label = p.payoutDays === null ? `Tell us how many days ${p.name} takes to pay you` : `Days ${p.name} takes to pay you`;
  return (
    <form className="mx-owe-form" noValidate onSubmit={(e) => {
      e.preventDefault();
      const text = value.trim(), days = text === "" ? null : Number(text);
      if (days !== null && !(Number.isInteger(days) && days >= 0 && days <= 60)) { save.setError("Enter a whole number of days from 0 to 60."); return; }
      void save.run(() => saveCashSettings(ctx.storeId, { [field]: days }, ctx.demo), () => setDraft(null));
    }}>
      <label htmlFor={id}>{label}</label>
      <div className="mx-owe-inline"><input id={id} inputMode="numeric" autoComplete="off" value={value} disabled={Boolean(ctx.locked)} onChange={(e) => setDraft(e.target.value)} /><Button type="submit" disabled={Boolean(ctx.locked) || save.busy}>{save.busy ? "Saving…" : "Save days"}</Button></div>
      <p className="mx-note">{p.kind === "PAYMENT_COMPANY" ? "The same number is used for every payment company. " : ""}{ctx.locked}</p>
      {save.error ? <p role="alert" className="mx-note">{save.error}</p> : null}
    </form>
  );
}

function PaidUpTo({ ctx, p }: { ctx: Ctx; p: Payout }) {
  const [draft, setDraft] = useState<string | null>(null), save = useSaving(ctx.saved), id = useId(), value = draft ?? p.paidUpTo ?? "";
  const put = (day: string | null) => void save.run(() => savePaidUpTo(ctx.storeId, p.key, day), () => setDraft(null));
  return (
    <form className="mx-owe-form" noValidate onSubmit={(e) => { e.preventDefault(); if (!value) save.setError("Pick a day first."); else if (value > ctx.today) save.setError("This day cannot be after today."); else put(value); }}>
      <label htmlFor={id}>{p.name} has paid everything up to</label>
      <div className="mx-owe-inline">
        <input id={id} type="date" max={ctx.today} value={value} disabled={Boolean(ctx.locked)} onChange={(e) => setDraft(e.target.value)} />
        <Button type="submit" disabled={Boolean(ctx.locked) || save.busy}>{save.busy ? "Saving…" : "Save"}</Button>
        {p.paidUpTo ? <Button variant="ghost" disabled={Boolean(ctx.locked) || save.busy} onClick={() => put(null)}>Remove</Button> : null}
      </div>
      <p className="mx-note">Metrico does not see your bank, so this is how you tell it what arrived. {ctx.locked}</p>
      {save.error ? <p role="alert" className="mx-note">{save.error}</p> : null}
    </form>
  );
}

function Orders({ ctx, party, name }: { ctx: Ctx; party: string; name: string }) {
  const [page, setPage] = useState(1);
  const read = useRead(() => getOwedOrders(ctx.storeId, party, page, ctx.demo), `${ctx.storeId}:${party}`, page), d = read.data;
  if (read.error) return <ReadError what="these orders" error={read.error} retry={read.reload} />;
  if (!d) return <LoadingState lines={4} compact />;
  if (d.items.length === 0) return <p className="mx-note">No orders to list.</p>;
  const day = (v: string | null) => (v ? dayText(v, ctx.today) : "—");
  return (
    <div aria-busy={read.loading}>
      <table role="table" className="mx-table mx-table-compact mx-table-blocks mx-owe-orders">
        <caption className="mx-visually-hidden">Orders behind {name}, in {d.currency}</caption>
        <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Order</th><th role="columnheader" scope="col">Ordered</th><th role="columnheader" scope="col">Collected</th><th role="columnheader" scope="col">Expected</th><th role="columnheader" scope="col">State</th><th role="columnheader" scope="col" data-align="end">Amount</th></tr></thead>
        <tbody role="rowgroup">{d.items.map((o) => (
          <tr role="row" key={o.orderId} data-order={o.orderId}>
            <th role="rowheader" scope="row">{ctx.demo ? o.name : <Link className="mx-card-link" href={`/app/orders?orderId=${encodeURIComponent(o.orderId)}`}>{o.name}</Link>}</th>
            <td role="cell" data-label="Ordered">{day(o.orderDate)}</td><td role="cell" data-label="Collected">{day(o.date)}</td><td role="cell" data-label="Expected">{day(o.expectedOn)}</td>
            <td role="cell" data-label="State">{stateText(o.state)}</td><td role="cell" data-label="Amount" data-align="end">{money(o.amount, d.currency, ctx.decimals)}</td>
          </tr>
        ))}</tbody>
      </table>
      {d.pagination.pages > 1 ? <div className="mx-owe-inline mx-owe-pages"><Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span className="mx-note">Page {page} of {d.pagination.pages}</span><Button disabled={page >= d.pagination.pages} onClick={() => setPage(page + 1)}>Next</Button></div> : null}
    </div>
  );
}

/** One line that opens: a courier, a company or the customers. */
function Row({ id, title, value, notes, extra, children }: { id: string; title: string; value: string; notes: (string | null)[]; extra?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false), panel = useId();
  return (
    <li data-party={id}>
      <button type="button" className="mx-owe-head" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}>
        <span><span aria-hidden="true">{open ? "▾" : "▸"}</span> {title}</span><strong>{value}</strong>
      </button>
      {notes.filter(Boolean).map((n) => <p key={n} className="mx-note">{n}</p>)}
      {extra}
      {open ? <div className="mx-owe-panel" id={panel}>{children}</div> : null}
    </li>
  );
}

function PayoutRow({ ctx, p }: { ctx: Ctx; p: Payout }) {
  const text = (f: { amount: number | null; knownAmount: number }) => figure(f, ctx.currency, ctx.decimals);
  const late = p.late === null ? null : p.late.orders === 0 ? "Nothing is late." : `Late: ${text(p.late)}, ${count(p.late.orders, "order", "orders")}.`;
  return (
    <Row id={p.key} title={p.name} value={text(p)}
      notes={[basisText(p, ctx.today), p.assumed ? "No courier is connected, so cash orders are taken as delivered." : null, reasonText(p.reason), late]}
      extra={p.payoutDays === null ? <DaysForm ctx={ctx} p={p} /> : null}>
      {p.late === null ? <p className="mx-note">To see which money is late, enter the day {p.name} has paid up to{p.payoutDays === null ? " and the days it takes to pay" : ""}.</p> : null}
      {p.notCollectedYet && p.notCollectedYet.orders > 0 ? <p className="mx-note">Not collected yet: {text(p.notCollectedYet)}, {count(p.notCollectedYet.orders, "order", "orders")}. It is in no total.</p> : null}
      {p.fees ? <dl className="mx-owe-pairs"><div><dt>Fees for these orders</dt><dd>{text(p.fees)}</dd></div><div><dt>Should arrive after fees</dt><dd>{money(p.amountAfterFees, ctx.currency, ctx.decimals)}</dd></div></dl> : null}
      {p.expected.length > 0 ? (
        <div>
          <h4>Expected</h4>
          <ul className="mx-owe-list">{p.expected.map((e) => <li key={e.date}><span>{dayText(e.date, ctx.today)}</span><span>{money(e.amount, ctx.currency, ctx.decimals)}</span></li>)}</ul>
        </div>
      ) : null}
      <PaidUpTo ctx={ctx} p={p} />
      {p.payoutDays !== null ? <DaysForm ctx={ctx} p={p} /> : null}
      <h4>Orders</h4>
      <Orders ctx={ctx} party={p.key} name={p.name} />
    </Row>
  );
}

function SupplierRow({ ctx, s }: { ctx: Ctx; s: Supplier }) {
  const name = s.name ?? "No supplier set";
  return (
    <li data-supplier={name}>
      <div className="mx-owe-head"><span>{name}</span><strong>{figure(s, ctx.currency, ctx.decimals)}</strong></div>
      {s.lateAmount === null ? <p className="mx-note">How much of it is late is not known.</p> : s.lateAmount > 0 ? <p className="mx-note">Late: {money(s.lateAmount, ctx.currency, ctx.decimals)}.</p> : null}
      {s.purchasesWithoutPayments > 0 ? <p className="mx-note">{count(s.purchasesWithoutPayments, "purchase has", "purchases have")} no payments entered, so what you owe is not fully known.</p> : null}
      {s.bills.length > 0 ? <ul className="mx-owe-list">{s.bills.map((b, i) => (
        <li key={`${b.purchaseId}-${i}`}><span>{BILL_LABEL[b.label] ?? "Payment"}, {b.dueDate ? `due ${dayText(b.dueDate, ctx.today)}` : "no due date"}{b.late ? ", late" : ""}</span><span>{money(b.amount, ctx.currency, ctx.decimals)}</span></li>
      ))}</ul> : null}
      <p className="mx-note"><Link className="mx-card-link" href="/app/finance?tab=expenses&view=order">Mark it paid under What to order</Link></p>
    </li>
  );
}

/** Both sides on one scale, one bar for each. A part that is not fully known shows what is known. */
function Sides({ ctx, d }: { ctx: Ctx; d: WhoOwesWhat }) {
  const { payouts, customers } = d.owedToYou, { suppliers, expenses } = d.youOwe, color = "var(--mx-chart-2)";
  const bar = (key: string, label: string, f: { amount: number | null; knownAmount: number }, more = {}) => ({ key, label, value: f.amount ?? f.knownAmount, display: figure(f, ctx.currency, ctx.decimals), ...more });
  const you = [...payouts.map((p) => bar(p.key, p.name, p)), ...(customers.orders > 0 ? [bar("customers", "Customers", customers)] : [])];
  const them = [...suppliers.map((s, i) => bar(`s-${i}`, s.name ?? "No supplier set", s, { color })), ...(expenses.payments > 0 ? [bar("expenses", "Late expenses", expenses, { color })] : [])];
  const max = Math.max(0, ...you.map((b) => b.value), ...them.map((b) => b.value));
  if (max <= 0) return null;
  return (
    <div className="mx-halves" data-testid="owe-bars">
      {you.length ? <Card title="Who owes you" money><BarList ariaLabel="Owed to you, by who owes it" items={you} max={max} /></Card> : null}
      {them.length ? <Card title="Who you owe" money><BarList ariaLabel="What you owe, by who it is owed to" items={them} max={max} /></Card> : null}
    </div>
  );
}

function Page({ ctx, d }: { ctx: Ctx; d: WhoOwesWhat }) {
  const text = (f: { amount: number | null; knownAmount: number }) => figure(f, ctx.currency, ctx.decimals);
  const { payouts, customers, unclearOrders } = d.owedToYou, { suppliers, expenses, plannedPurchases } = d.youOwe, outside = notIncludedText(d.notIncluded);
  return (
    <>
      <KpiRow>
        <FigureCard id="owe-to-you" icon="wallet" label="Owed to you" value={text(d.totals.owedToYou)} />
        <FigureCard id="owe-by-you" icon="back" label="You owe" value={text(d.totals.youOwe)} />
        <FigureCard id="owe-net" icon="bank" label="Difference" value={money(d.totals.net, ctx.currency, ctx.decimals)} notes={[d.totals.net === null ? "Not known while a part of either side is missing." : null]} />
      </KpiRow>
      <Sides ctx={ctx} d={d} />
      <Card title="Owed to you" padded={false} money>
        <RowSheet data-testid="owe-owed" head={["Who", "Amount"]}>
          {unclearOrders > 0 ? <p className="mx-note">{count(unclearOrders, "recent order does", "recent orders do")} not say how {unclearOrders === 1 ? "it was" : "they were"} paid, so the total is not complete.</p> : null}
          <ul>
            {payouts.map((p) => <PayoutRow key={p.key} ctx={ctx} p={p} />)}
            {customers.orders > 0 || customers.tooMany ? (
              <Row id="customers" title="Customers" value={text(customers)}
                notes={[customers.tooMany ? "There are too many unpaid orders to add up at once." : `${count(customers.orders, "order", "orders")} not fully paid.`, customers.unknownOrders > 0 ? `${count(customers.unknownOrders, "order has", "orders have")} no amount Metrico can read.` : null]}>
                <Orders ctx={ctx} party="customers" name="Customers" />
              </Row>
            ) : null}
          </ul>
          {payouts.length === 0 && customers.orders === 0 && !customers.tooMany ? <p className="mx-note">Nothing is owed to you that Metrico can see.</p> : null}
        </RowSheet>
      </Card>
      <Card title="You owe" padded={false} money>
        <RowSheet data-testid="owe-you" head={["Who", "Amount"]}>
          {suppliers.length > 0 ? <section><h3>Suppliers</h3><ul>{suppliers.map((s, i) => <SupplierRow key={`${s.name}-${i}`} ctx={ctx} s={s} />)}</ul></section> : null}
          {expenses.payments > 0 ? (
            <section data-testid="owe-expenses">
              <h3>Late expenses</h3>
              <ul><li>
              <p className="mx-owe-head"><span>{count(expenses.payments, "payment is", "payments are")} past {expenses.payments === 1 ? "its" : "their"} day</span><strong>{text(expenses)}</strong></p>
              <ul className="mx-owe-list">{expenses.items.map((i) => <li key={`${i.expenseId}/${i.periodStart}`}><span><Link className="mx-card-link" href={`/app/finance?tab=expenses&month=${i.date.slice(0, 7)}`}>{i.name}</Link>, due {dayText(i.date, ctx.today)}</span><span>{money(i.amount, ctx.currency, ctx.decimals)}</span></li>)}</ul>
              {expenses.items.length < expenses.payments ? <p className="mx-note">{expenses.items.length.toLocaleString("en-US")} of {expenses.payments.toLocaleString("en-US")} are listed.</p> : null}
              </li></ul>
            </section>
          ) : null}
          {suppliers.length === 0 && expenses.payments === 0 ? <p className="mx-note">Nothing is waiting to be paid that Metrico can see.</p> : null}
          {plannedPurchases > 0 ? <p className="mx-note">{count(plannedPurchases, "planned purchase is", "planned purchases are")} not counted until ordered.</p> : null}
        </RowSheet>
      </Card>
      <PageNotes><p className="mx-note">What is still owed today, from the records Metrico has. It does not see your bank.</p>{outside ? <p className="mx-note" data-testid="owe-outside">{outside}</p> : null}</PageNotes>
    </>
  );
}

/** On Overview: what is owed both ways and what is late, with the whole list one click away. Nothing is added up here. */
export function OwesCard({ storeId, demo, onOpen }: { storeId: string; demo: boolean; onOpen: () => void }) {
  const read = useRead(() => getWhoOwesWhat(storeId, demo), storeId, 0), d = read.data;
  if (read.status === 404) return null;
  const decimals = d ? pageDecimals(d) : 0, text = (f: { amount: number | null; knownAmount: number }) => figure(f, d!.currency, decimals);
  const late = d ? [
    ...d.owedToYou.payouts.filter((p) => p.late && p.late.orders > 0).map((p) => ({ key: p.key, side: "to you", name: p.name, amount: text(p.late!) })),
    ...d.youOwe.suppliers.filter((s) => (s.lateAmount ?? 0) > 0).map((s, i) => ({ key: `s-${i}`, side: "by you", name: s.name ?? "No supplier set", amount: money(s.lateAmount, d.currency, decimals) })),
    ...(d.youOwe.expenses.payments > 0 ? [{ key: "expenses", side: "by you", name: count(d.youOwe.expenses.payments, "bill", "bills"), amount: text(d.youOwe.expenses) }] : []),
  ] : [];
  return (
    <Card title="Who owes what" money actions={<button type="button" className="mx-card-link mx-link-button" onClick={onOpen}>See the full list</button>}>
      <div data-testid="owes-card" aria-busy={read.loading}>
        {!d ? (read.error ? <ReadError what="who owes what" error={read.error} retry={read.reload} /> : <LoadingState lines={3} compact />) : <>
          <dl className="mx-tiles"><div><dt>Owed to you</dt><dd>{text(d.totals.owedToYou)}</dd></div><div><dt>You owe</dt><dd>{text(d.totals.youOwe)}</dd></div></dl>
          {late.length ? <ul className="mx-owe-list" aria-label="Late">{late.map((l) => <li key={l.key}><span>{l.name}, late {l.side}</span><strong>{l.amount}</strong></li>)}</ul> : <p className="mx-note">Nothing is late that Metrico can see.</p>}
        </>}
      </div>
    </Card>
  );
}

/* Finance > Overview > Who owes what: what others still owe the business today, and what it still owes. */
export function WhoOwesWhatScreen({ storeId, demo, role }: { storeId: string; demo: boolean; role: string | null | undefined }) {
  // Raised after every save. The last read asked for wins, so two quick saves cannot leave an older answer on screen.
  const [version, setVersion] = useState(0);
  const read = useRead(() => getWhoOwesWhat(storeId, demo), storeId, version), d = read.data;
  if (read.status === 404) return <EmptyState title="Who owes what is not switched on" description="It is not available for this store yet." />;
  const locked = demo ? "Demo data cannot be changed." : can(role, "editCosts") ? null : "Only owners and admins can change this.";
  return (
    <ReportPage testId="who-owes-what" busy={read.loading} className="mx-owe">
      {read.error ? <ReadError what="who owes what" error={read.error} retry={read.reload} /> : null}
      {!d ? (read.error ? null : <Card title="Who owes what"><LoadingState lines={8} /></Card>)
        : <Page d={d} ctx={{ storeId, demo, locked, currency: d.currency, today: d.today, decimals: pageDecimals(d), saved: () => setVersion((v) => v + 1) }} />}
    </ReportPage>
  );
}
