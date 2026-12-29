"use client";

import { useId, useRef, useState } from "react";
import { Button, Card, LoadingState, UnknownValue } from "@/shared/design-system";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { MonthPicker } from "@/modules/expenses/components/MonthPicker";
import { ReadError, useRead, useSave } from "@/modules/expenses/components/expense-kit";
import { date as dayText, monthName } from "@/modules/expenses/expenses.model";
import { addVatInvoice, getVat, removeVatInvoice, type FeeCompany, type VatMonth } from "./vat.api";
import { typed } from "./vat.model";

const COMPANY: Record<FeeCompany, string> = { BOSTA: "Bosta", PAYMOB: "Paymob", KASHIER: "Kashier", META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads" };
const ADS = ["META", "TIKTOK", "GOOGLE_ADS"];

function AddForm({ storeId, d, onDone, onClose }: { storeId: string; d: VatMonth; onDone: (text: string) => void; onClose: () => void }) {
  const [v, setV] = useState({ date: "", name: "", vat: "", covers: "" }), save = useSave();
  // The same request id until what is typed changes, so a second tap or a retry adds it once.
  const request = useRef({ of: "", id: "" });
  const set = (change: Partial<typeof v>) => setV((p) => ({ ...p, ...change }));
  return (
    <form className="mx-exp-form" aria-label="Add a VAT invoice" noValidate onSubmit={(e) => {
      e.preventDefault();
      const vatAmount = typed(v.vat);
      if (!v.date || !v.name.trim() || !vatAmount) { save.setErrors(["Enter the date, who it is from and the VAT on it."]); return; }
      const of = JSON.stringify(v);
      if (request.current.of !== of) request.current = { of, id: crypto.randomUUID() };
      // A server that does not know the companies' own fees is not asked what the invoice replaces.
      const covers = !d.paid.fees || v.covers === "" ? {} : { covers: v.covers === "NONE" ? null : (v.covers as FeeCompany) };
      void save.run(() => addVatInvoice(storeId, { clientRequestId: request.current.id, date: v.date, name: v.name.trim(), vatAmount, ...covers }), () => { onDone(`Added. It counts in ${monthName(v.date.slice(0, 7))}.`); onClose(); });
    }}>
      <div className="mx-exp-two">
        <Field label="Invoice date"><input type="date" max={d.month === d.currentMonth ? d.range.to : undefined} value={v.date} onChange={(e) => set({ date: e.target.value })} /></Field>
        <Field label="From"><input maxLength={120} autoComplete="off" placeholder="Customs, a payment company" value={v.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      </div>
      <div className="mx-exp-two">
        <Field label={`VAT on it (${d.currency})`}><input inputMode="decimal" autoComplete="off" value={v.vat} onChange={(e) => set({ vat: e.target.value })} /></Field>
        {d.paid.fees ? <Field label="It replaces the fees of"><select value={v.covers} onChange={(e) => set({ covers: e.target.value })}><option value="">Tell from the name</option>{Object.entries(COMPANY).filter(([k]) => d.paid.ads || !ADS.includes(k)).map(([k, name]) => <option key={k} value={k}>{name}</option>)}<option value="NONE">None of these</option></select></Field> : null}
      </div>
      <FormErrors errors={save.errors} />
      <div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy}>{save.busy ? "Adding…" : "Add invoice"}</Button><Button variant="ghost" type="button" onClick={onClose}>Cancel</Button></div>
    </form>
  );
}

/** VAT that is on no payment Metrico knows, like customs. An invoice added here counts until it is removed. */
export function VatInvoices({ storeId, demo, locked }: { storeId: string; demo: boolean; /** Why nothing can be saved here, or null when it can. */ locked: string | null }) {
  const [month, setMonth] = useState<string | null>(null), [version, setVersion] = useState(0), [open, setOpen] = useState(false), [said, setSaid] = useState(""), save = useSave(), title = useId();
  const read = useRead(() => getVat(storeId, month, demo), `${storeId}:${month ?? "now"}`, version), d = read.data;
  const done = (text: string) => { setSaid(text); setVersion((v) => v + 1); };
  if (!d) return read.error ? <ReadError what="your VAT invoices" error={read.error} retry={read.reload} /> : <Card title="Other VAT invoices"><LoadingState lines={2} compact /></Card>;
  const items = d.paid.invoices.items;
  return (
    <Card title="Other VAT invoices" money actions={locked || open ? null : <Button onClick={() => { setSaid(""); setOpen(true); }}>Add a VAT invoice</Button>}>
      <div className="mx-stack" data-testid="vat-invoices" aria-busy={read.loading}>
        <p className="mx-note" id={title}>VAT you paid that is on no payment here, like customs, or a payment company that did not report its VAT.</p>
        {open ? <AddForm storeId={storeId} d={d} onDone={done} onClose={() => setOpen(false)} /> : null}
        <MonthPicker month={d.month} current={d.currentMonth} first={d.firstMonth} last={d.currentMonth} choose={(m) => { setSaid(""); setMonth(m === d.currentMonth ? null : m); }} />
        {items.length === 0 ? <p className="mx-note">No invoice added in {monthName(d.month)}.</p> : (
          <ul className="mx-exp-list" aria-labelledby={title}>{items.map((i) => (
            <li key={i.id} data-item={i.id}><div className="mx-exp-line">
              <span className="mx-exp-what"><strong>{i.name ?? "Invoice"}</strong><span className="mx-note">{dayText(i.date, d.range.to)}{i.covers ? ` · in place of the fees of ${COMPANY[i.covers]}` : ""}</span></span>
              <strong>{i.vat === null ? <UnknownValue /> : `${exactAmount(i.vat, d.currency)} VAT`}</strong>
              {locked ? null : <Button variant="ghost" disabled={save.busy} aria-label={`Remove the invoice of ${i.name ?? "this day"}`} onClick={() => void save.run(() => removeVatInvoice(storeId, i.id), () => done("Removed. It no longer counts."))}>Remove</Button>}
            </div></li>
          ))}</ul>
        )}
        <FormErrors errors={save.errors} />
        <p role="status" className="mx-note">{said}</p>
      </div>
    </Card>
  );
}
