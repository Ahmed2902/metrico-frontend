"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { ReadError, useRead } from "@/modules/expenses/components/expense-kit";
import { MonthPicker } from "@/modules/expenses/components/MonthPicker";
import { monthName } from "@/modules/expenses/expenses.model";
import { closedDay, decimalsOf } from "@/modules/profit-and-loss/profit-and-loss.model";
import { can } from "@/modules/team/roles";
import { addVatInvoice, getVat, getVatMonths, removeVatInvoice, sayExpenseVat, sayPurchaseVat, setGetsVatBack, type FeeCompany, type PaidGroup, type PaidItem, type VatMonth } from "./vat.api";
import { collectedWhy, COMPANY_NAME, unknownBillsText, count, differenceWhy, figure, itemDate, itemName, money, monthDecimals, notSeenText, paidWhy, percent, saidText, typed } from "./vat.model";
import "./vat.css";

type Ctx = { storeId: string; demo: boolean; /** Why nothing can be saved here, or null when it can. */ locked: string | null; currency: string; decimals: number; saved: () => void };
const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Try again in a moment.");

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

/** The quick way to say the VAT of an expense or a purchase. */
function Say({ ctx, item }: { ctx: Ctx; item: PaidItem }) {
  const expense = item.source === "EXPENSE", said = item.missing !== "NOT_SAID";
  const [open, setOpen] = useState(!said), [draft, setDraft] = useState(""), save = useSaving(ctx.saved), id = useId(), name = itemName(item);
  // Only what was saved before is filled in: there is no default for whether the amount already holds the VAT.
  const [where, setWhere] = useState<"" | "top" | "inside">(item.vatPercent ? (item.vatOnTop ? "top" : "inside") : ""), group = useId();
  const put = (value: number | null, onTop?: boolean) => void save.run(() => (expense ? sayExpenseVat(ctx.storeId, item.id, value, onTop) : sayPurchaseVat(ctx.storeId, item.id, value)), () => { setDraft(""); setOpen(false); });
  if (ctx.locked) return null;
  if (!open && said) return <div><Button variant="ghost" onClick={() => setOpen(true)} aria-label={`Change the VAT of ${name}`}>Change</Button></div>;
  const none = <Button variant={item.usuallyNoVat ? "primary" : "secondary"} disabled={save.busy} onClick={() => put(0)} aria-label={`No VAT on ${name}`}>No VAT</Button>;
  return (
    <form className="mx-vat-say" noValidate onSubmit={(e) => {
      e.preventDefault();
      const n = typed(draft);
      if (n === null || (expense && n > 100)) { save.setError(expense ? "Enter a percent from 0 to 100." : "Enter the VAT written on the invoice."); return; }
      if (expense && n > 0 && !where) { save.setError("Choose whether the VAT is in the amount."); return; }
      put(n, expense && n > 0 ? where === "top" : undefined);
    }}>
      {item.usuallyNoVat ? none : null}
      <label className="mx-visually-hidden" htmlFor={id}>{expense ? `VAT percent inside ${name}` : `VAT on the invoice of ${name}, in ${ctx.currency}`}</label>
      <input id={id} inputMode="decimal" autoComplete="off" placeholder={expense ? "VAT %" : `VAT in ${ctx.currency}`} value={draft} onChange={(e) => setDraft(e.target.value)} />
      {expense ? (
        <span className="mx-vat-where" role="radiogroup" aria-label={`Is the VAT in the amount of ${name}?`}>
          <span className="mx-note">Is the VAT in the amount?</span>
          <label><input type="radio" name={group} checked={where === "top"} onChange={() => setWhere("top")} /> No, on top</label>
          <label><input type="radio" name={group} checked={where === "inside"} onChange={() => setWhere("inside")} /> Yes, inside</label>
        </span>
      ) : null}
      <Button type="submit" disabled={save.busy} aria-label={`Save the VAT of ${name}`}>{save.busy ? "Saving…" : "Save"}</Button>
      {item.usuallyNoVat ? null : none}
      {said ? <Button variant="ghost" disabled={save.busy} onClick={() => put(null)} aria-label={`Mark the VAT of ${name} as not said`}>Not said</Button> : null}
      {save.error ? <p role="alert" className="mx-note">{save.error}</p> : null}
    </form>
  );
}

function Remove({ ctx, item }: { ctx: Ctx; item: PaidItem }) {
  const save = useSaving(ctx.saved);
  if (ctx.locked) return null;
  return <div><Button variant="ghost" disabled={save.busy} onClick={() => void save.run(() => removeVatInvoice(ctx.storeId, item.id))} aria-label={`Remove the invoice of ${itemName(item)}`}>Remove</Button>{save.error ? <p role="alert" className="mx-note">{save.error}</p> : null}</div>;
}

/** A company's fees: nothing is typed on the row. The courier's VAT is said once on its card; a payment company's comes with its invoice. */
function FeeHelp({ ctx, item, addInvoice }: { ctx: Ctx; item: PaidItem; addInvoice: (c: FeeCompany) => void }) {
  if (item.missing !== "NOT_SAID") return null;
  if (item.source === "COURIER") return item.canSay ? <p className="mx-note"><Link className="mx-card-link" href="/app/integrations">Say what a Bosta invoice shows</Link></p> : null;
  return <div><p className="mx-note">{itemName(item)} did not report the VAT.</p>{ctx.locked ? null : <Button variant="ghost" onClick={() => addInvoice(item.id as FeeCompany)}>Add its invoice</Button>}</div>;
}

function Group({ ctx, title, group, near, addInvoice }: { ctx: Ctx; title: string; group: PaidGroup; near: string; addInvoice: (c: FeeCompany) => void }) {
  if (group.items.length === 0) return null;
  return (
    <div>
      <div className="mx-vat-head"><h3 className="mx-section-title">{title}</h3><span className="mx-note">VAT known: {money(group.knownAmount, ctx.currency, ctx.decimals)}</span></div>
      <ul className="mx-vat-items">{group.items.map((i) => (
        <li key={`${i.source}:${i.id}`} data-item={i.id} data-missing={i.missing ?? undefined}>
          <div className="mx-vat-head"><strong>{itemName(i)}</strong><span>{saidText(i, ctx.currency, ctx.decimals)}</span></div>
          <p className="mx-note">{[itemDate(i, near), i.group, i.bills > 1 ? count(i.bills, i.source === "COURIER" ? "parcel" : i.source === "PAYMENT_COMPANY" ? "payment" : "bill", i.source === "COURIER" ? "parcels" : i.source === "PAYMENT_COMPANY" ? "payments" : "bills") : null, unknownBillsText(i), i.covers ? `takes the place of ${COMPANY_NAME[i.covers]}'s own fees this month` : null, i.source === "INVOICE" ? null : i.amount === null ? "amount Unknown" : money(i.amount, ctx.currency, ctx.decimals)].filter(Boolean).join(" · ")}</p>
          {i.source === "INVOICE" ? <Remove ctx={ctx} item={i} />
            : i.source === "COURIER" || i.source === "PAYMENT_COMPANY" ? <FeeHelp ctx={ctx} item={i} addInvoice={addInvoice} />
            : i.canSay ? <Say ctx={ctx} item={i} />
            : <p className="mx-note">This older cost has no place for VAT. <Link className="mx-card-link" href="/app/finance?tab=entries">Enter it again in Expenses</Link></p>}
        </li>
      ))}</ul>
    </div>
  );
}

function AddInvoice({ ctx, maxDay, fees, covers, setCovers }: { ctx: Ctx; maxDay: string | undefined; /** The server knows the companies' own fees. */ fees: boolean; covers: string; setCovers: (c: string) => void }) {
  const [date, setDate] = useState(""), [name, setName] = useState(""), [vat, setVat] = useState(""), [added, setAdded] = useState("");
  const save = useSaving(ctx.saved), ids = [useId(), useId(), useId(), useId()];
  // The same request id until what is typed changes, so a second tap or a retry adds it once.
  const request = useRef<{ key: string; id: string }>({ key: "", id: "" });
  return (
    <form className="mx-vat-invoice" aria-label="Add VAT from another invoice" noValidate onSubmit={(e) => {
      e.preventDefault(); setAdded("");
      const vatAmount = typed(vat);
      if (!date || !name.trim() || !vatAmount) { save.setError("Enter the date, who it is from and the VAT on it."); return; }
      const key = `${date}|${name.trim()}|${vatAmount}|${covers}`;
      const about = !fees || covers === "" ? {} : { covers: covers === "NONE" ? null : (covers as FeeCompany) };
      if (request.current.key !== key) request.current = { key, id: crypto.randomUUID() };
      void save.run(() => addVatInvoice(ctx.storeId, { clientRequestId: request.current.id, date, name: name.trim(), vatAmount, ...about }), () => {
        setAdded(`Added. It counts in ${monthName(date.slice(0, 7))}.`); setDate(""); setName(""); setVat(""); setCovers(""); request.current = { key: "", id: "" };
      });
    }}>
      <fieldset disabled={Boolean(ctx.locked)}>
        <label htmlFor={ids[0]}><span>Invoice date</span><input id={ids[0]} type="date" max={maxDay} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label htmlFor={ids[1]}><span>From</span><input id={ids[1]} maxLength={120} autoComplete="off" placeholder="Ads, courier, customs…" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label htmlFor={ids[2]}><span>VAT on it, in {ctx.currency}</span><input id={ids[2]} inputMode="decimal" autoComplete="off" value={vat} onChange={(e) => setVat(e.target.value)} /></label>
        {fees ? <label htmlFor={ids[3]}><span>This invoice is about the fees of</span><select id={ids[3]} value={covers} onChange={(e) => setCovers(e.target.value)}><option value="">Tell from the name</option>{Object.entries(COMPANY_NAME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}<option value="NONE">None of these</option></select></label> : null}
        <Button type="submit" variant="primary" disabled={Boolean(ctx.locked) || save.busy}>{save.busy ? "Adding…" : "Add invoice"}</Button>
      </fieldset>
      {ctx.locked ? <p className="mx-note">{ctx.locked}</p> : null}
      {save.error ? <p role="alert" className="mx-note">{save.error}</p> : null}
      <p role="status" className="mx-note">{added}</p>
    </form>
  );
}

const ANSWERS: [string, boolean | null][] = [["Yes", true], ["No", false], ["Not sure", null]];
/** One question that changes how courier and payment company fees count in profit. */
function GetsVatBack({ ctx, value }: { ctx: Ctx; value: boolean | null }) {
  const save = useSaving(ctx.saved), id = useId();
  return (
    <Card title="Does your business get back the VAT it pays?" money>
      <div data-testid="vat-back">
        <div className="mx-segmented" role="group" aria-labelledby={id}>{ANSWERS.map(([label, answer]) => <button key={label} type="button" aria-pressed={value === answer} disabled={Boolean(ctx.locked) || save.busy} onClick={() => void save.run(() => setGetsVatBack(ctx.storeId, answer))}>{label}</button>)}</div>
        <p className="mx-note" id={id}>If yes, courier and payment company fees count in profit without their VAT.</p>
        {ctx.locked ? <p className="mx-note">{ctx.locked}</p> : null}
        {save.error ? <p role="alert" className="mx-note">{save.error}</p> : null}
      </div>
    </Card>
  );
}

function ByRate({ ctx, d }: { ctx: Ctx; d: VatMonth }) {
  const r = d.collected.byRate, m = (n: number | null) => money(n, ctx.currency, ctx.decimals);
  if (!r) return <p className="mx-note">There are too many orders this month to split per rate. The total above does not need the split.</p>;
  const rows: { key: string; label: string; sales: number | null; vat: number | null }[] = [
    ...r.rates.map((x) => ({ key: `${x.rate}-${x.title}`, label: `${x.title ?? "Tax"} ${percent(x.rate)}`, sales: x.sales, vat: x.vat })),
    ...(r.shipping ? [{ key: "shipping", label: "Shipping", sales: r.shipping.sales, vat: r.shipping.vat }] : []),
    { key: "without", label: "Sales without VAT", sales: r.withoutVat.sales, vat: null },
    ...(r.notSplit ? [{ key: "notSplit", label: `Not split by rate (${count(r.notSplit.orders, "order", "orders")})`, sales: r.notSplit.sales, vat: r.notSplit.vat }] : []),
  ];
  return (
    <>
      <table role="table" className="mx-table mx-vat-rates">
        <caption className="mx-visually-hidden">VAT collected per rate, in {ctx.currency}</caption>
        <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Rate</th><th role="columnheader" scope="col" data-align="end">Sales without VAT</th><th role="columnheader" scope="col" data-align="end">VAT</th></tr></thead>
        <tbody role="rowgroup">{rows.map((x) => <tr role="row" key={x.key} data-rate={x.key}><th role="rowheader" scope="row">{x.label}</th><td role="cell" data-label="Sales without VAT" data-align="end">{m(x.sales)}</td><td role="cell" data-label="VAT" data-align="end">{x.key === "without" ? "—" : m(x.vat)}</td></tr>)}</tbody>
        <tfoot role="rowgroup"><tr role="row" data-rate="total"><th role="rowheader" scope="row">All VAT collected</th><td role="cell" /><td role="cell" data-label="VAT" data-align="end">{figure(d.collected, ctx.currency, ctx.decimals)}</td></tr></tfoot>
      </table>
      {r.notSplit ? <p className="mx-note">Orders read before Metrico stored the rate are not split, and are not guessed.</p> : null}
    </>
  );
}

function MonthView({ ctx, d }: { ctx: Ctx; d: VatMonth }) {
  const [covers, setCovers] = useState(""), form = useRef<HTMLDivElement>(null);
  const addInvoice = (c: FeeCompany) => { setCovers(c); form.current?.scrollIntoView({ block: "center" }); form.current?.querySelector("input")?.focus(); };
  const m = (n: number | null) => money(n, ctx.currency, ctx.decimals), why = collectedWhy(d), paid = paidWhy(d.paid), diff = differenceWhy(d);
  const today = d.month === d.currentMonth ? d.range.to : undefined, items = [d.paid.expenses, d.paid.purchases, d.paid.fees ?? { items: [] }, d.paid.invoices].some((g) => g.items.length > 0);
  return (
    <>
      <dl className="mx-tiles mx-vat-totals">
        <div data-testid="vat-collected"><dt>VAT collected{d.complete ? "" : " so far"}</dt><dd>{figure(d.collected, ctx.currency, ctx.decimals)}</dd>{why ? <dd className="mx-note">{why}</dd> : null}</div>
        <div data-testid="vat-paid"><dt>VAT paid{d.complete ? "" : " so far"}</dt><dd>{figure(d.paid, ctx.currency, ctx.decimals)}</dd>{paid.map((t) => <dd key={t} className="mx-note">{t}</dd>)}</div>
        <div data-testid="vat-difference"><dt>Difference</dt><dd>{m(d.difference)}</dd>{diff ? <dd className="mx-note">{diff}</dd> : null}</div>
      </dl>
      {d.closing?.changed ? <p className="mx-note" data-testid="vat-closed">This month was closed on {closedDay(d.closing.closedAt, d.timezone)} with {m(d.closing.collected)} of VAT collected; it is {m(d.collected.amount)} now.</p> : null}
      {d.collected.otherCurrencyOrders > 0 ? <p className="mx-note">{count(d.collected.otherCurrencyOrders, "order", "orders")} in another currency {d.collected.otherCurrencyOrders === 1 ? "is" : "are"} left out.</p> : null}
      <Card title="VAT collected from customers" money><div data-testid="vat-rates"><ByRate ctx={ctx} d={d} /></div></Card>
      <Card title="VAT paid" money>
        <div className="mx-stack" data-testid="vat-items">
          {items ? null : <p className="mx-note">Nothing recorded yet for {monthName(d.month)}. Expenses, received purchases and the invoices you add appear here.</p>}
          <Group ctx={ctx} title="Expenses" group={d.paid.expenses} near={d.range.to} addInvoice={addInvoice} />
          <Group ctx={ctx} title="Stock purchases" group={d.paid.purchases} near={d.range.to} addInvoice={addInvoice} />
          {d.paid.fees ? <Group ctx={ctx} title="Courier and payment company fees" group={d.paid.fees} near={d.range.to} addInvoice={addInvoice} /> : null}
          <Group ctx={ctx} title="Other invoices" group={d.paid.invoices} near={d.range.to} addInvoice={addInvoice} />
          {ctx.locked && items ? <p className="mx-note">{ctx.locked}</p> : null}
        </div>
      </Card>
      {d.getsVatBack === undefined ? null : <GetsVatBack ctx={ctx} value={d.getsVatBack} />}
      <Card title="Add VAT from another invoice" money>
        <p className="mx-note">{notSeenText(d.paid.notIncluded)}</p>
        <div ref={form}><AddInvoice ctx={ctx} maxDay={today} fees={d.paid.fees !== undefined} covers={covers} setCovers={setCovers} /></div>
      </Card>
    </>
  );
}

/** Months side by side with their total, for a return that covers more than one month. */
function Months({ storeId, demo, first, current, open }: { storeId: string; demo: boolean; first: string; current: string; open: (month: string) => void }) {
  const [from, setFrom] = useState(""), [to, setTo] = useState(""), fromId = useId(), toId = useId();
  const read = useRead(() => getVatMonths(storeId, from || null, to || null, demo), storeId, `${from}:${to}`), d = read.data;
  const decimals = d ? decimalsOf([...d.months.flatMap((r) => [r.collected.knownAmount, r.paid.knownAmount, r.difference]), d.total.collected.knownAmount, d.total.paid.knownAmount]) : 0;
  return (
    <div className="mx-stack" data-testid="vat-months">
      <div className="mx-vat-range">
        <label htmlFor={fromId}><span>From</span><input id={fromId} type="month" min={first} max={current} value={from || d?.months[0]?.month || ""} onChange={(e) => setFrom(e.target.value)} /></label>
        <label htmlFor={toId}><span>To</span><input id={toId} type="month" min={first} max={current} value={to || d?.months.at(-1)?.month || ""} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      {read.error ? <ReadError what="these months" error={read.error} retry={read.reload} /> : null}
      {!d ? (read.error ? null : <Card title="Several months"><LoadingState lines={6} /></Card>) : (
        <Card title={`Several months, in ${d.currency}`} money>
          <table role="table" className="mx-table mx-vat-table" aria-busy={read.loading}>
            <caption className="mx-visually-hidden">VAT by month, in {d.currency}</caption>
            <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Month</th><th role="columnheader" scope="col" data-align="end">Collected</th><th role="columnheader" scope="col" data-align="end">Paid</th><th role="columnheader" scope="col" data-align="end">Difference</th></tr></thead>
            <tbody role="rowgroup">{d.months.map((r) => (
              <tr role="row" key={r.month} data-month={r.month}>
                <th role="rowheader" scope="row"><button type="button" className="mx-link-button" onClick={() => open(r.month)}>{monthName(r.month)}</button>{r.complete ? null : <span className="mx-note"> so far</span>}</th>
                <td role="cell" data-label="Collected" data-align="end">{figure(r.collected, d.currency, decimals)}</td><td role="cell" data-label="Paid" data-align="end">{figure(r.paid, d.currency, decimals)}</td><td role="cell" data-label="Difference" data-align="end">{money(r.difference, d.currency, decimals)}</td>
              </tr>
            ))}</tbody>
            <tfoot role="rowgroup"><tr role="row" data-month="total"><th role="rowheader" scope="row">Total</th><td role="cell" data-label="Collected" data-align="end">{figure(d.total.collected, d.currency, decimals)}</td><td role="cell" data-label="Paid" data-align="end">{figure(d.total.paid, d.currency, decimals)}</td><td role="cell" data-label="Difference" data-align="end">{money(d.total.difference, d.currency, decimals)}</td></tr></tfoot>
          </table>
          <p className="mx-note">A total is not known while one of its months is not.</p>
        </Card>
      )}
    </div>
  );
}

/* Finance > VAT: what customers paid as VAT, what the business paid on what it bought, and the difference. */
export function VatScreen({ storeId, demo, role }: { storeId: string; demo: boolean; role: string | null | undefined }) {
  const [month, setMonth] = useState<string | null>(null), [several, setSeveral] = useState(false), [version, setVersion] = useState(0);
  const [limits, setLimits] = useState<{ first: string; current: string } | null>(null);
  const read = useRead(async () => { const a = await getVat(storeId, month, demo); setLimits({ first: a.firstMonth, current: a.currentMonth }); return a; }, `${storeId}:${month ?? "now"}`, version), d = read.data;
  if (read.status === 404 && read.code === "VAT_REPORT_NOT_ENABLED") return <EmptyState title="The VAT page is not switched on" description="It is not available for this store yet." />;
  const locked = demo ? "Demo data cannot be changed." : can(role, "editCosts") ? null : "Only owners and admins can change this.";
  const choose = (m: string) => setMonth(m === limits?.current ? null : m), shown = month ?? d?.month ?? null;
  return (
    <div className="mx-stack mx-exp mx-vat" data-testid="vat-page" aria-busy={read.loading}>
      <div className="mx-segmented" role="group" aria-label="View"><button type="button" aria-pressed={!several} onClick={() => setSeveral(false)}>One month</button><button type="button" aria-pressed={several} onClick={() => setSeveral(true)}>Several months</button></div>
      {several && limits ? <Months storeId={storeId} demo={demo} first={limits.first} current={limits.current} open={(m) => { choose(m); setSeveral(false); }} /> : (
        <>
          {shown && limits ? <div className="mx-exp-top"><MonthPicker month={shown} current={limits.current} first={limits.first} last={limits.current} choose={choose} /></div> : null}
          {read.error ? <ReadError what="your VAT" error={read.error} retry={read.reload} /> : null}
          {!d ? (read.error ? null : <Card title="VAT"><LoadingState lines={8} /></Card>)
            : <MonthView key={d.month} d={d} ctx={{ storeId, demo, locked, currency: d.currency, decimals: monthDecimals(d), saved: () => setVersion((v) => v + 1) }} />}
        </>
      )}
      <p className="mx-note">A refund lowers the month the order was placed in. This page helps whoever files the VAT return; it is not the return itself.</p>
    </div>
  );
}
