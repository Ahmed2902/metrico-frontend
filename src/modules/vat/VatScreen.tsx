"use client";

import Link from "next/link";
import { useId, useRef, useState, type ReactNode } from "react";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { FigureCard, KpiRow, MonthPairCard, PageNotes, ReportPage, RowSheet } from "@/shared/design-system/kit";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { shortMonth } from "@/modules/profit-and-loss/profit-and-loss.model";
import { ReadError, useRead } from "@/modules/expenses/components/expense-kit";
import { MonthPicker } from "@/modules/expenses/components/MonthPicker";
import { monthName } from "@/modules/expenses/expenses.model";
import { closedDay, decimalsOf } from "@/modules/profit-and-loss/profit-and-loss.model";
import { can } from "@/modules/team/roles";
import { addVatInvoice, getVat, getVatMonths, removeVatInvoice, sayAdVat, sayExpenseVat, sayProductCostVat, sayPurchaseVat, setGetsVatBack, type AdCompany, type FeeCompany, type PaidGroup, type PaidItem, type ProductCostVat, type VatMonth, type VatMonths } from "./vat.api";
import { collectedWhy, COMPANY_NAME, unknownBillsText, count, differenceWhy, figure, isAdCompany, itemDate, itemName, money, monthDecimals, notSeenText, otherAdBills, paidWhy, percent, productCostText, rateText, saidText, typed } from "./vat.model";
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

type Answer = { vatPercent: number | null; vatOnTop?: boolean };
/** A rate typed by the merchant, with "No VAT" and "Not said". It never fills in a rate by itself. `where`: asks whether the amount already holds the VAT. */
function SayRate({ name, said, first, where: asks, label, amount, placeholder = "VAT %", wrong = "Enter a percent from 0 to 100.", put, cancel }: {
  name: string; /** What was saved before. */ said: Answer | null; /** "No VAT" is the likely answer. */ first?: boolean; where?: { question: string; label: string; top: string; inside: string }; label: string; /** Typed as an amount, not a percent. */ amount?: boolean;
  placeholder?: string; wrong?: string; put: (a: Answer) => Promise<unknown>; /** After it is saved. */ cancel: () => void;
}) {
  const [draft, setDraft] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), id = useId(), group = useId();
  // Only what was saved before is filled in: there is no default for whether the amount already holds the VAT.
  const [where, setWhere] = useState<"" | "top" | "inside">(said?.vatPercent ? (said.vatOnTop ? "top" : "inside") : "");
  const send = async (a: Answer) => { setBusy(true); setError(""); try { await put(a); setDraft(""); cancel(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); } };
  const none = <Button variant={first ? "primary" : "secondary"} disabled={busy} onClick={() => void send({ vatPercent: 0 })} aria-label={`No VAT on ${name}`}>No VAT</Button>;
  return (
    <form className="mx-vat-say" noValidate onSubmit={(e) => {
      e.preventDefault();
      const n = typed(draft);
      if (n === null || (!amount && n > 100)) { setError(wrong); return; }
      if (asks && n > 0 && !where) { setError("Choose whether the VAT is in the amount."); return; }
      void send({ vatPercent: n, ...(asks && n > 0 ? { vatOnTop: where === "top" } : {}) });
    }}>
      {first ? none : null}
      <label className="mx-visually-hidden" htmlFor={id}>{label}</label>
      <input id={id} inputMode="decimal" autoComplete="off" placeholder={placeholder} value={draft} onChange={(e) => setDraft(e.target.value)} />
      {asks ? (
        <span className="mx-vat-where" role="radiogroup" aria-label={asks.label}>
          <span className="mx-note">{asks.question}</span>
          <label><input type="radio" name={group} checked={where === "top"} onChange={() => setWhere("top")} /> {asks.top}</label>
          <label><input type="radio" name={group} checked={where === "inside"} onChange={() => setWhere("inside")} /> {asks.inside}</label>
        </span>
      ) : null}
      <Button type="submit" disabled={busy} aria-label={`Save the VAT of ${name}`}>{busy ? "Saving…" : "Save"}</Button>
      {first ? null : none}
      {said ? <Button variant="ghost" disabled={busy} onClick={() => void send({ vatPercent: null })} aria-label={`Mark the VAT of ${name} as not said`}>Not said</Button> : null}
      {error ? <p role="alert" className="mx-note">{error}</p> : null}
    </form>
  );
}

/** The quick way to say the VAT of an expense, a purchase or an ad bill. */
function Say({ ctx, item }: { ctx: Ctx; item: PaidItem }) {
  const said = item.missing !== "NOT_SAID", [open, setOpen] = useState(!said), name = itemName(item);
  if (ctx.locked) return null;
  if (!open && said) return <div><Button variant="ghost" onClick={() => setOpen(true)} aria-label={`Change the VAT of ${name}`}>Change</Button></div>;
  const shared = { name, said: said ? { vatPercent: item.vatPercent, vatOnTop: item.vatOnTop } : null, first: item.usuallyNoVat, cancel: () => { setOpen(false); ctx.saved(); } };
  if (item.source === "AD_PLATFORM") return <SayRate {...shared} label={`VAT percent ${name} adds to its bill`} put={(a) => sayAdVat(ctx.storeId, item.id as AdCompany, a.vatPercent)} />;
  if (item.source === "EXPENSE") return <SayRate {...shared} label={`VAT percent inside ${name}`} where={{ question: "Is the VAT in the amount?", label: `Is the VAT in the amount of ${name}?`, top: "No, on top", inside: "Yes, inside" }} put={(a) => sayExpenseVat(ctx.storeId, item.id, a.vatPercent, a.vatOnTop)} />;
  return <SayRate {...shared} amount label={`VAT on the invoice of ${name}, in ${ctx.currency}`} placeholder={`VAT in ${ctx.currency}`} wrong="Enter the VAT written on the invoice." put={(a) => sayPurchaseVat(ctx.storeId, item.id, a.vatPercent)} />;
}

/** A platform with no bill of its own this month: its rate holds for every month, so it can be said here too. */
function OtherAdBill({ ctx, bill }: { ctx: Ctx; bill: ReturnType<typeof otherAdBills>[number] }) {
  const said = bill.vatPercent !== null, [open, setOpen] = useState(!said);
  return (
    <li data-item={bill.provider}>
      <div className="mx-cells"><strong>{bill.name}</strong><p className="mx-note">{bill.why}</p><span>{rateText(bill.vatPercent, "on top")}</span></div>
      {ctx.locked ? null : !open && said ? <div><Button variant="ghost" onClick={() => setOpen(true)} aria-label={`Change the VAT of ${bill.name}`}>Change</Button></div>
        : <SayRate name={bill.name} said={said ? { vatPercent: bill.vatPercent } : null} label={`VAT percent ${bill.name} adds to its bill`} put={(a) => sayAdVat(ctx.storeId, bill.provider, a.vatPercent)} cancel={() => { setOpen(false); ctx.saved(); }} />}
    </li>
  );
}

/** Said once for all unit costs. The server works every order out again afterwards, so the figures follow later. */
function ProductCosts({ ctx, value }: { ctx: Ctx; value: ProductCostVat }) {
  const said = value.vatPercent !== null, [open, setOpen] = useState(!said), [saved, setSaved] = useState(false);
  return (
    <Card title="Is there VAT in your product costs?" money>
      <div className="mx-stack" data-testid="vat-product-costs">
        <p className="mx-note">{productCostText(value)}</p>
        {ctx.locked ? <p className="mx-note">{ctx.locked}</p> : !open && said ? <div><Button onClick={() => { setSaved(false); setOpen(true); }} aria-label="Change the VAT of your product costs">Change</Button></div>
          : <SayRate name="your product costs" said={said ? value : null} label="VAT percent of your product costs" where={{ question: "The VAT", label: "Where is the VAT of your product costs?", top: "comes on top of my costs", inside: "is inside my costs" }}
              put={(a) => sayProductCostVat(ctx.storeId, a.vatPercent, a.vatOnTop ?? false)} cancel={() => { setOpen(false); setSaved(true); ctx.saved(); }} />}
        <p role="status" className="mx-note">{saved ? "Saved. Metrico works out your orders again with it, so your figures follow in a while." : ""}</p>
        <p className="mx-note">This is for the cost of every product, from Shopify or set in Metrico. What it does to profit follows your answer above.</p>
      </div>
    </Card>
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

function Group({ ctx, title, group, near, addInvoice, children }: { ctx: Ctx; title: string; group: PaidGroup; near: string; addInvoice: (c: FeeCompany) => void; /** Rows without a bill of the month. */ children?: ReactNode }) {
  if (group.items.length === 0 && !children) return null;
  return (
    <section aria-label={title}>
      <h3><span>{title}</span><span className="mx-note">VAT known: {money(group.knownAmount, ctx.currency, ctx.decimals)}</span></h3>
      <ul>{group.items.map((i) => (
        <li key={`${i.source}:${i.id}`} data-item={i.id} data-missing={i.missing ?? undefined}>
          <div className="mx-cells"><strong>{itemName(i)}</strong><p className="mx-note">{[i.source === "AD_PLATFORM" ? null : itemDate(i, near), i.group, i.bills > 1 ? count(i.bills, i.source === "COURIER" ? "parcel" : i.source === "PAYMENT_COMPANY" ? "payment" : "bill", i.source === "COURIER" ? "parcels" : i.source === "PAYMENT_COMPANY" ? "payments" : "bills") : null, unknownBillsText(i), i.covers ? `takes the place of ${COMPANY_NAME[i.covers]}'s ${isAdCompany(i.covers) ? "ad bill" : "own fees"} this month` : null, i.source === "INVOICE" ? null : i.amount === null ? "amount Unknown" : `${money(i.amount, ctx.currency, ctx.decimals)}${i.source === "AD_PLATFORM" ? " of ad spend" : ""}`].filter(Boolean).join(" · ")}</p><span>{saidText(i, ctx.currency, ctx.decimals)}</span></div>
          {i.source === "INVOICE" ? <Remove ctx={ctx} item={i} />
            : i.source === "COURIER" || i.source === "PAYMENT_COMPANY" ? <FeeHelp ctx={ctx} item={i} addInvoice={addInvoice} />
            : i.canSay ? <Say ctx={ctx} item={i} />
            : <p className="mx-note">This older cost has no place for VAT. <Link className="mx-card-link" href="/app/finance?tab=entries">Enter it again in Expenses</Link></p>}
        </li>
      ))}{children}</ul>
    </section>
  );
}

function AddInvoice({ ctx, maxDay, fees, ads, covers, setCovers }: { ctx: Ctx; maxDay: string | undefined; /** The server knows the companies' own fees. */ fees: boolean; /** And the ad bills. */ ads: boolean; covers: string; setCovers: (c: string) => void }) {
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
        <label htmlFor={ids[1]}><span>From</span><input id={ids[1]} maxLength={120} autoComplete="off" placeholder="Customs, a courier, software…" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label htmlFor={ids[2]}><span>VAT on it, in {ctx.currency}</span><input id={ids[2]} inputMode="decimal" autoComplete="off" value={vat} onChange={(e) => setVat(e.target.value)} /></label>
        {fees ? <label htmlFor={ids[3]}><span>This invoice is from</span><select id={ids[3]} value={covers} onChange={(e) => setCovers(e.target.value)}><option value="">Tell from the name</option>{Object.entries(COMPANY_NAME).filter(([k]) => ads || !isAdCompany(k)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}<option value="NONE">None of these</option></select></label> : null}
        <Button type="submit" variant="primary" disabled={Boolean(ctx.locked) || save.busy}>{save.busy ? "Adding…" : "Add invoice"}</Button>
      </fieldset>
      {ctx.locked ? <p className="mx-note">{ctx.locked}</p> : null}
      {save.error ? <p role="alert" className="mx-note">{save.error}</p> : null}
      <p role="status" className="mx-note">{added}</p>
    </form>
  );
}

const ANSWERS: [string, boolean | null][] = [["Yes", true], ["No", false], ["Not sure", null]];
/** One question that changes how expenses, product costs, ad bills and the fees of couriers and payment companies count in profit. */
function GetsVatBack({ ctx, value }: { ctx: Ctx; value: boolean | null }) {
  const save = useSaving(ctx.saved), id = useId();
  return (
    <Card title="Does your business get back the VAT it pays?" money>
      <div data-testid="vat-back">
        <div className="mx-segmented" role="group" aria-labelledby={id}>{ANSWERS.map(([label, answer]) => <button key={label} type="button" aria-pressed={value === answer} disabled={Boolean(ctx.locked) || save.busy} onClick={() => void save.run(() => setGetsVatBack(ctx.storeId, answer))}>{label}</button>)}</div>
        <p className="mx-note" id={id}>If yes, expenses, product costs and the fees of couriers and payment companies count in profit without their VAT. If no, with it, and the VAT on your ad bills is a cost too.</p>
        {ctx.locked ? <p className="mx-note">{ctx.locked}</p> : null}
        {save.error ? <p role="alert" className="mx-note">{save.error}</p> : null}
      </div>
    </Card>
  );
}

function ByRate({ ctx, d }: { ctx: Ctx; d: VatMonth }) {
  const r = d.collected.byRate, m = (n: number | null) => money(n, ctx.currency, ctx.decimals);
  if (!r) return <p className="mx-note mx-sheet-note" style={{ paddingBlockEnd: 16 }}>There are too many orders this month to split per rate. The total above does not need the split.</p>;
  const rows: { key: string; label: string; sales: number | null; vat: number | null }[] = [
    ...r.rates.map((x) => ({ key: `${x.rate}-${x.title}`, label: `${x.title ?? "Tax"} ${percent(x.rate)}`, sales: x.sales, vat: x.vat })),
    ...(r.shipping ? [{ key: "shipping", label: "Shipping", sales: r.shipping.sales, vat: r.shipping.vat }] : []),
    { key: "without", label: "Sold with no VAT", sales: r.withoutVat.sales, vat: null },
    ...(r.notSplit ? [{ key: "notSplit", label: `Not split by rate (${count(r.notSplit.orders, "order", "orders")})`, sales: r.notSplit.sales, vat: r.notSplit.vat }] : []),
  ];
  return (
    <>
      <div className="mx-table-wrap"><table role="table" className="mx-table mx-table-blocks mx-table-total">
        <caption className="mx-visually-hidden">VAT collected per rate, in {ctx.currency}</caption>
        <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Rate</th><th role="columnheader" scope="col" data-align="end">Sales before VAT</th><th role="columnheader" scope="col" data-align="end">VAT</th></tr></thead>
        <tbody role="rowgroup">{rows.map((x) => <tr role="row" key={x.key} data-rate={x.key}><th role="rowheader" scope="row">{x.label}</th><td role="cell" data-label="Sales before VAT" data-align="end">{m(x.sales)}</td><td role="cell" data-label="VAT" data-align="end">{x.key === "without" ? "—" : m(x.vat)}</td></tr>)}</tbody>
        <tfoot role="rowgroup"><tr role="row" data-rate="total"><th role="rowheader" scope="row">All VAT collected</th><td role="cell" /><td role="cell" data-label="VAT" data-align="end">{figure(d.collected, ctx.currency, ctx.decimals)}</td></tr></tfoot>
      </table></div>
      <p className="mx-note mx-sheet-note">Each sale is in one row only.{r.notSplit ? " Orders read before Metrico stored the rate are not split, and are not guessed." : ""}</p>
    </>
  );
}

/** What is known of a month. A side with nothing known stays a gap. */
const part = (m: VatMonths["months"][number]) => {
  const side = (f: { amount: number | null; knownAmount: number }) => f.amount ?? (f.knownAmount > 0 ? f.knownAmount : null);
  return { a: side(m.collected), b: side(m.paid), atLeast: { a: m.collected.amount === null, b: m.paid.amount === null } };
};
const Picture = ({ d }: { d: VatMonths }) => <MonthPairCard title="VAT collected and paid, by month" testId="vat-chart" labelA="VAT collected" labelB="VAT paid" format={(n) => exactAmount(n, d.currency)} points={d.months.map((m) => ({ key: m.month, label: shortMonth(m.month), ...part(m) }))} />;

function MonthView({ ctx, d, picture }: { ctx: Ctx; d: VatMonth; picture: ReactNode }) {
  const [covers, setCovers] = useState(""), form = useRef<HTMLDivElement>(null);
  const addInvoice = (c: FeeCompany) => { setCovers(c); form.current?.scrollIntoView({ block: "center" }); form.current?.querySelector("input")?.focus(); };
  const m = (n: number | null) => money(n, ctx.currency, ctx.decimals), why = collectedWhy(d), paid = paidWhy(d.paid), diff = differenceWhy(d);
  const today = d.month === d.currentMonth ? d.range.to : undefined, items = [d.paid.expenses, d.paid.purchases, d.paid.fees ?? { items: [] }, d.paid.ads ?? { items: [] }, d.paid.invoices].some((g) => g.items.length > 0), moreAds = otherAdBills(d);
  return (
    <>
      <KpiRow>
        <FigureCard id="vat-collected" icon="money" label={`VAT collected${d.complete ? "" : " so far"}`} value={figure(d.collected, ctx.currency, ctx.decimals)} notes={[why]} />
        <FigureCard id="vat-paid" icon="wallet" label={`VAT paid${d.complete ? "" : " so far"}`} value={figure(d.paid, ctx.currency, ctx.decimals)} notes={paid} />
        <FigureCard id="vat-difference" icon="bank" label="Difference" value={m(d.difference)} notes={[diff]} />
      </KpiRow>
      {d.closing?.changed ? <p className="mx-note" data-testid="vat-closed">This month was closed on {closedDay(d.closing.closedAt, d.timezone)} with {m(d.closing.collected)} of VAT collected; it is {m(d.collected.amount)} now.</p> : null}
      {d.collected.otherCurrencyOrders > 0 ? <p className="mx-note">{count(d.collected.otherCurrencyOrders, "order", "orders")} in another currency {d.collected.otherCurrencyOrders === 1 ? "is" : "are"} left out.</p> : null}
      {picture}
      <Card title="VAT collected from customers" padded={false} money><div data-testid="vat-rates"><ByRate ctx={ctx} d={d} /></div></Card>
      <Card title="VAT paid" padded={false} money>
        <RowSheet data-testid="vat-items" head={["Paid for", "Details", "VAT"]} cols="minmax(0, 1fr) minmax(0, 1.3fr) minmax(0, 1fr)">
          {items ? null : <p className="mx-note">Nothing recorded yet for {monthName(d.month)}. Expenses, received purchases and the invoices you add appear here.</p>}
          <Group ctx={ctx} title="Expenses" group={d.paid.expenses} near={d.range.to} addInvoice={addInvoice} />
          <Group ctx={ctx} title="Stock purchases" group={d.paid.purchases} near={d.range.to} addInvoice={addInvoice} />
          {d.paid.fees ? <Group ctx={ctx} title="Courier and payment company fees" group={d.paid.fees} near={d.range.to} addInvoice={addInvoice} /> : null}
          {d.paid.ads ? <Group ctx={ctx} title="Ad bills" group={d.paid.ads} near={d.range.to} addInvoice={addInvoice}>{moreAds.length ? moreAds.map((b) => <OtherAdBill key={b.provider} ctx={ctx} bill={b} />) : null}</Group> : null}
          <Group ctx={ctx} title="Other invoices" group={d.paid.invoices} near={d.range.to} addInvoice={addInvoice} />
          {ctx.locked && items ? <p className="mx-note">{ctx.locked}</p> : null}
        </RowSheet>
      </Card>
      <Card title="Add VAT from another invoice" money>
        <p className="mx-note">{notSeenText(d.paid.notIncluded)}</p>
        <div ref={form}><AddInvoice ctx={ctx} maxDay={today} fees={d.paid.fees !== undefined} ads={d.paid.ads !== undefined} covers={covers} setCovers={setCovers} /></div>
      </Card>
      {d.getsVatBack === undefined ? null : <GetsVatBack ctx={ctx} value={d.getsVatBack} />}
      {d.productCostVat ? <ProductCosts ctx={ctx} value={d.productCostVat} /> : null}
    </>
  );
}

/** Months side by side with their total, for a return that covers more than one month. */
function Months({ storeId, demo, first, current, open, view }: { storeId: string; demo: boolean; first: string; current: string; open: (month: string) => void; view: ReactNode }) {
  const [from, setFrom] = useState(""), [to, setTo] = useState(""), fromId = useId(), toId = useId();
  const read = useRead(() => getVatMonths(storeId, from || null, to || null, demo), storeId, `${from}:${to}`), d = read.data;
  const decimals = d ? decimalsOf([...d.months.flatMap((r) => [r.collected.knownAmount, r.paid.knownAmount, r.difference]), d.total.collected.knownAmount, d.total.paid.knownAmount]) : 0;
  return (
    <ReportPage testId="vat-months" controls={<>{view}<div className="mx-vat-range">
        <label htmlFor={fromId}><span>From</span><input id={fromId} type="month" min={first} max={current} value={from || d?.months[0]?.month || ""} onChange={(e) => setFrom(e.target.value)} /></label>
        <label htmlFor={toId}><span>To</span><input id={toId} type="month" min={first} max={current} value={to || d?.months.at(-1)?.month || ""} onChange={(e) => setTo(e.target.value)} /></label>
      </div></>}>
      {read.error ? <ReadError what="these months" error={read.error} retry={read.reload} /> : null}
      {!d ? (read.error ? null : <Card title="Several months"><LoadingState lines={6} /></Card>) : (
        <>
        <KpiRow>
          <FigureCard icon="money" label="VAT collected" value={figure(d.total.collected, d.currency, decimals)} />
          <FigureCard icon="wallet" label="VAT paid" value={figure(d.total.paid, d.currency, decimals)} />
          <FigureCard icon="bank" label="Difference" value={money(d.total.difference, d.currency, decimals)} notes={[d.total.difference === null ? "A total is not known while one of its months is not." : null]} />
        </KpiRow>
        <Picture d={d} />
        <Card title={`Several months, in ${d.currency}`} padded={false} money>
          <div className="mx-table-wrap"><table role="table" className="mx-table mx-table-blocks mx-table-total mx-vat-table" aria-busy={read.loading}>
            <caption className="mx-visually-hidden">VAT by month, in {d.currency}</caption>
            <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Month</th><th role="columnheader" scope="col" data-align="end">Collected</th><th role="columnheader" scope="col" data-align="end">Paid</th><th role="columnheader" scope="col" data-align="end">Difference</th></tr></thead>
            <tbody role="rowgroup">{d.months.map((r) => (
              <tr role="row" key={r.month} data-month={r.month}>
                <th role="rowheader" scope="row"><button type="button" className="mx-link-button" onClick={() => open(r.month)}>{monthName(r.month)}</button>{r.complete ? null : <span className="mx-note"> so far</span>}</th>
                <td role="cell" data-label="Collected" data-align="end">{figure(r.collected, d.currency, decimals)}</td><td role="cell" data-label="Paid" data-align="end">{figure(r.paid, d.currency, decimals)}</td><td role="cell" data-label="Difference" data-align="end">{money(r.difference, d.currency, decimals)}</td>
              </tr>
            ))}</tbody>
            <tfoot role="rowgroup"><tr role="row" data-month="total"><th role="rowheader" scope="row">Total</th><td role="cell" data-label="Collected" data-align="end">{figure(d.total.collected, d.currency, decimals)}</td><td role="cell" data-label="Paid" data-align="end">{figure(d.total.paid, d.currency, decimals)}</td><td role="cell" data-label="Difference" data-align="end">{money(d.total.difference, d.currency, decimals)}</td></tr></tfoot>
          </table></div>
          <p className="mx-note mx-sheet-note">A total is not known while one of its months is not.</p>
        </Card>
        </>
      )}
    </ReportPage>
  );
}

/* Finance > VAT: what customers paid as VAT, what the business paid on what it bought, and the difference. */
export function VatScreen({ storeId, demo, role }: { storeId: string; demo: boolean; role: string | null | undefined }) {
  const [month, setMonth] = useState<string | null>(null), [several, setSeveral] = useState(false), [version, setVersion] = useState(0);
  const [limits, setLimits] = useState<{ first: string; current: string } | null>(null);
  const read = useRead(async () => { const a = await getVat(storeId, month, demo); setLimits({ first: a.firstMonth, current: a.currentMonth }); return a; }, `${storeId}:${month ?? "now"}`, version), d = read.data;
  // The picture of the page is an extra: when these months cannot be read, the month itself is still here.
  const last = useRead(async () => (limits ? getVatMonths(storeId, null, null, demo) : null), `${storeId}:${limits ? "on" : "off"}`, version);
  if (read.status === 404 && read.code === "VAT_REPORT_NOT_ENABLED") return <EmptyState title="The VAT page is not switched on" description="It is not available for this store yet." />;
  const locked = demo ? "Demo data cannot be changed." : can(role, "editCosts") ? null : "Only owners and admins can change this.";
  const choose = (m: string) => setMonth(m === limits?.current ? null : m), shown = month ?? d?.month ?? null;
  const view = <div className="mx-segmented" role="group" aria-label="View"><button type="button" aria-pressed={!several} onClick={() => setSeveral(false)}>One month</button><button type="button" aria-pressed={several} onClick={() => setSeveral(true)}>Several months</button></div>;
  return (
    <ReportPage testId="vat-page" busy={read.loading} className="mx-exp mx-vat"
      controls={several && limits ? null : <>{view}{shown && limits ? <MonthPicker month={shown} current={limits.current} first={limits.first} last={limits.current} choose={choose} /> : null}</>}>
      {several && limits ? <Months storeId={storeId} demo={demo} view={view} first={limits.first} current={limits.current} open={(m) => { choose(m); setSeveral(false); }} /> : (
        <>
          {read.error ? <ReadError what="your VAT" error={read.error} retry={read.reload} /> : null}
          {!d ? (read.error ? null : <Card title="VAT"><LoadingState lines={8} /></Card>)
            : <MonthView key={d.month} d={d} picture={last.data ? <Picture d={last.data} /> : last.error ? null : <Card title="VAT collected and paid, by month"><LoadingState lines={5} /></Card>} ctx={{ storeId, demo, locked, currency: d.currency, decimals: monthDecimals(d), saved: () => setVersion((v) => v + 1) }} />}
        </>
      )}
      <PageNotes><p className="mx-note">A refund lowers the month its sale was counted in. This page helps whoever files the VAT return; it is not the return itself.</p></PageNotes>
    </ReportPage>
  );
}
