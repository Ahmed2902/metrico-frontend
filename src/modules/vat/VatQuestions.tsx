"use client";

import { useId, useState } from "react";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { RowSheet } from "@/shared/design-system/kit";
import { ReadError, useRead } from "@/modules/expenses/components/expense-kit";
import { can } from "@/modules/team/roles";
import { getVat, sayAdVat, sayExpenseVat, sayProductCostVat, sayPurchaseVat, setGetsVatBack, type ProductCostVat } from "./vat.api";
import { adBills, productCostText, rateText, typed } from "./vat.model";
import "./vat.css";

type Ctx = { storeId: string; /** Why nothing can be saved here, or null when it can. */ locked: string | null; saved: () => void };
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

/** One ad company. Its rate holds for every month. */
function AdBill({ ctx, bill }: { ctx: Ctx; bill: ReturnType<typeof adBills>[number] }) {
  const said = bill.vatPercent !== null, [open, setOpen] = useState(!said);
  return (
    <li data-item={bill.provider}>
      <div className="mx-cells"><strong>{bill.name}</strong><p className="mx-note">The ad company adds it on top of what you spend.</p><span>{rateText(bill.vatPercent, "on top")}</span></div>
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

/** The VAT of one expense, on its own panel. */
export function ExpenseVat({ storeId, id, name, vatPercent, vatOnTop, onSaved }: { storeId: string; id: string; name: string; vatPercent: number | null; vatOnTop: boolean; onSaved: () => void }) {
  return (
    <div className="mx-exp-inline mx-vat" data-testid="expense-vat">
      <p className="mx-note">{rateText(vatPercent, vatOnTop ? "on top" : "inside")}.</p>
      <SayRate name={name} said={vatPercent === null ? null : { vatPercent, vatOnTop }} label={`VAT percent of ${name}`} where={{ question: "Is the VAT in the amount?", label: `Is the VAT in the amount of ${name}?`, top: "No, on top", inside: "Yes, inside" }}
        put={(a) => sayExpenseVat(storeId, id, a.vatPercent, a.vatOnTop)} cancel={onSaved} />
    </div>
  );
}

/** The VAT written on the invoice of a stock order, also after it is received. */
export function PurchaseVat({ storeId, id, currency, vatAmount, onSaved }: { storeId: string; id: string; currency: string; vatAmount: number | null; onSaved: () => void }) {
  return (
    <div className="mx-vat" data-testid="purchase-vat">
      <p className="mx-note">{vatAmount === null ? "VAT not said." : vatAmount === 0 ? "No VAT on the invoice." : `${currency} ${vatAmount.toLocaleString("en-US", { maximumFractionDigits: 2 })} VAT on the invoice.`}</p>
      <SayRate name="this order" amount said={vatAmount === null ? null : { vatPercent: vatAmount }} label={`VAT on the invoice, in ${currency}`} placeholder={`VAT in ${currency}`} wrong="Enter the VAT written on the invoice." put={(a) => sayPurchaseVat(storeId, id, a.vatPercent)} cancel={onSaved} />
    </div>
  );
}

/* Finance > Costs and expenses > Cost settings: the answers about VAT that change profit, each said once. The VAT of a payment is on the payment itself. */
export function VatQuestions({ storeId, demo, role }: { storeId: string; demo: boolean; role: string | null | undefined }) {
  const [version, setVersion] = useState(0);
  const read = useRead(() => getVat(storeId, null, demo), storeId, version), d = read.data;
  if (read.status === 404 && read.code === "VAT_REPORT_NOT_ENABLED") return <EmptyState title="VAT is not switched on" description="It is not available for this store yet." />;
  if (!d) return read.error ? <ReadError what="your VAT answers" error={read.error} retry={read.reload} /> : <Card title="VAT"><LoadingState lines={5} /></Card>;
  const ctx: Ctx = { storeId, locked: demo ? "Demo data cannot be changed." : can(role, "editCosts") ? null : "Only owners and admins can change this.", saved: () => setVersion((v) => v + 1) }, bills = adBills(d);
  if (d.getsVatBack === undefined && !d.productCostVat && !bills.length) return <EmptyState title="Nothing to answer about VAT yet" description="The VAT of a payment is on the payment itself." />;
  return (
    <div className="mx-stack mx-exp mx-vat" data-testid="vat-questions" aria-busy={read.loading}>
      {d.getsVatBack === undefined ? null : <GetsVatBack ctx={ctx} value={d.getsVatBack} />}
      {d.productCostVat ? <ProductCosts ctx={ctx} value={d.productCostVat} /> : null}
      {bills.length ? (
        <Card title="Do your ad bills have VAT?" padded={false} money>
          <RowSheet data-testid="vat-ad-bills" head={["Company", "How it is billed", "VAT"]} cols="minmax(0, 1fr) minmax(0, 1.3fr) minmax(0, 1fr)">
            <ul>{bills.map((b) => <AdBill key={b.provider} ctx={ctx} bill={b} />)}</ul>
            {ctx.locked ? <p className="mx-note">{ctx.locked}</p> : null}
          </RowSheet>
        </Card>
      ) : null}
    </div>
  );
}
