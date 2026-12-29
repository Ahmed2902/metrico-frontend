"use client";

import { useId, useState } from "react";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { VAT_FLAG } from "@/modules/shell/route-map";
import { Button, UnknownValue } from "@/shared/design-system";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { formatStoreDate } from "@/shared/lib/store-time";
import { createPurchase, editPurchase, type PlanSupplier, type Purchase, type Supplier } from "../buying-plan.api";
import { money, PAYMENT_LABEL, blankLine, blankPayment, checkDraft, chosenLine, gapText, isUnsure, itemName, laterItems, noDueDateReason, paymentsNote, refusedText, profitUse, savedDiffers, totalReason, typedAmount, withOrderDate, withStatus, type Choice, type LineDraft, type PurchaseDraft } from "../buying-plan.model";
import type { PanelHandle } from "./BuyingPlan";
import { PaymentFields, PaymentsRule } from "./PaymentFields";
import { Focused } from "./SupplierTerms";

const day = (d: string) => formatStoreDate(d, "UTC");

type Props = {
  storeId: string; currency: string; initial: PurchaseDraft; purchase?: Purchase; requestId?: string; /** Opened again after a save that got no clear answer. */ retry?: boolean; /** The plan's supplier this started from. */ group?: PlanSupplier; /** null: not read yet, or it failed. */ suppliers: Supplier[] | null; choices: Choice[];
  now: () => string; panel: PanelHandle; onSaved: (p: Purchase) => void; /** Reads everything again. */ onUnsure: () => void; /** Keeps a new purchase whose save got no clear answer. */ onKeep: (d: PurchaseDraft) => void;
};

/** A new purchase, or a change to an open one. The total and the payments come back from the server: nothing is worked out while typing. What was typed stays when saving fails. */
export function PurchaseForm({ storeId, currency, initial, purchase, requestId, retry = false, group, suppliers, choices, now, panel, onSaved, onUnsure, onKeep }: Props) {
  const [d, setD] = useState(initial);
  const [errors, setErrors] = useState<string[]>([]);
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  const [unsure, setUnsure] = useState(retry);
  const [older, setOlder] = useState(false);
  const [saved, setSaved] = useState<Purchase | null>(null);
  const [pick, setPick] = useState("");
  const list = useId(), vatOn = useStoreFlag(VAT_FLAG);
  const vatText = d.vat ?? (purchase?.vatAmount === null || purchase?.vatAmount === undefined ? "" : String(purchase.vatAmount));
  const left = choices.filter((c) => !d.lines.some((l) => l.variantId === c.variantId));
  const picked = left.find((c) => c.variantId === pick);
  const later = group ? laterItems(group).filter((i) => !d.lines.some((l) => l.variantId === i.variantId)) : [];
  const change = (next: PurchaseDraft) => { setD(next); if (unsure && !purchase) onKeep(next); else panel.dirty(); };
  const set = (patch: Partial<PurchaseDraft>) => change({ ...d, ...patch });
  const line = (key: string, patch: Partial<LineDraft>) => set({ lines: d.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) });
  async function save() {
    const r = checkDraft(d, now(), purchase);
    // Only what was typed is sent: an untouched field leaves what the server has.
    const typed = vatOn ? d.vat?.trim() : undefined, vatAmount = typed === undefined ? undefined : typed === "" ? null : Number(typed);
    const vatWrong = typeof vatAmount === "number" && !(Number.isFinite(vatAmount) && vatAmount >= 0);
    setErrors([...(r.errors ?? []), ...(vatWrong ? ["Enter the VAT written on the invoice, or leave it empty."] : [])]); setTries((n) => n + 1);
    if (!r.value || vatWrong) return;
    const body = vatAmount === undefined ? r.value : { ...r.value, vatAmount };
    setBusy(true); panel.saving(true);
    try {
      const p = purchase ? await editPurchase(storeId, purchase.id, body) : await createPurchase(storeId, { ...body, status: d.status, ...(d.status === "RECEIVED" ? { receivedDate: d.receivedDate } : {}), clientRequestId: requestId! });
      setOlder(!purchase && unsure && savedDiffers({ ...body, status: d.status }, p)); setSaved(p); panel.saved(); onSaved(p);
    } catch (e) {
      setErrors([refusedText(e)]); setTries((n) => n + 1);
      if (isUnsure(e)) { onUnsure(); if (!purchase) { setUnsure(true); onKeep(d); panel.saved(); } }
    } finally { setBusy(false); panel.saving(false); }
  }
  if (saved) return <Saved purchase={saved} older={older} onClose={panel.close} />;
  return (
    <form className="mx-buy-form" aria-label={purchase ? "Edit purchase" : "New purchase"} noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <fieldset className="mx-stack mx-buy-lock" disabled={busy}>
      <div className="mx-buy-fields">
        <Field label="Supplier"><input aria-label="Supplier" list={list} value={d.supplierName} onChange={(e) => set({ supplierName: e.target.value })} /></Field>
        <datalist id={list}>{(suppliers ?? []).map((s) => <option key={s.supplierName} value={s.supplierName} />)}</datalist>
        {purchase ? null : <Field label="Status"><select aria-label="Status" value={d.status} onChange={(e) => change(withStatus(d, e.target.value as PurchaseDraft["status"], now()))}><option value="PLANNED">Planned, not ordered yet</option><option value="ORDERED">Ordered, on its way</option><option value="RECEIVED">Already here</option></select></Field>}
        <Field label="Order date"><input type="date" aria-label="Order date" max={d.status === "PLANNED" ? undefined : now()} value={d.orderDate} onChange={(e) => change(withOrderDate(d, e.target.value))} /></Field>
        {!purchase && d.status === "RECEIVED" ? <Field label="Arrived on"><input type="date" aria-label="Arrived on" max={now()} value={d.receivedDate ?? ""} onChange={(e) => set({ receivedDate: e.target.value })} /></Field> : <Field label="Expected arrival" hint={d.expectedArrivalDate ? undefined : "Without it, payments due on arrival have no date."}><input type="date" aria-label="Expected arrival" value={d.expectedArrivalDate} onChange={(e) => set({ expectedArrivalDate: e.target.value })} /></Field>}
      </div>
      <fieldset className="mx-status-box">
        <legend>Items</legend>
        {d.lines.map((l, i) => {
          const name = l.title.trim() || `item ${i + 1}`;
          return (
            <div key={l.key} className="mx-buy-line" data-testid="purchase-line">
              {l.variantId ? <strong>{l.title}</strong> : <Field label="Item"><input aria-label={`Name of item ${i + 1}`} value={l.title} onChange={(e) => line(l.key, { title: e.target.value })} /></Field>}
              <Field label="Units"><input aria-label={`Units of ${name}`} inputMode="numeric" value={l.units} onChange={(e) => line(l.key, { units: e.target.value })} /></Field>
              <Field label={currency ? `Unit cost (${currency})` : "Unit cost"}><input aria-label={`Unit cost of ${name}`} inputMode="decimal" placeholder="Not known" value={l.unitCost} onChange={(e) => line(l.key, { unitCost: e.target.value })} /></Field>
              <Button variant="ghost" aria-label={`Remove ${name}`} onClick={() => set({ lines: d.lines.filter((x) => x.key !== l.key) })}>Remove</Button>
              {l.orderBy && l.orderBy > d.orderDate ? <p className="mx-note mx-buy-line-note" data-testid="line-later">The plan suggests these units for an order on {day(l.orderBy)}.</p> : null}
            </div>
          );
        })}
        {d.lines.length === 0 ? <p className="mx-note">No items yet. Choose a product, or type an item.</p> : null}
        {later.length ? <p className="mx-note" data-testid="left-out">Not added, because you can order them later: {later.map((i) => `${itemName(i)}${i.orderBy ? ` (by ${day(i.orderBy)})` : ""}`).join(", ")}. Choose them below to add them now.</p> : null}
        <div className="mx-buy-add">
          <Field label="Product"><select aria-label="Product to add" value={picked ? pick : ""} disabled={left.length === 0} onChange={(e) => setPick(e.target.value)}><option value="">{left.length ? "Choose a product" : choices.length ? "Every product is added" : "The products are not loaded"}</option>{left.map((c) => <option key={c.variantId} value={c.variantId}>{itemName(c)}{c.sku ? ` · ${c.sku}` : ""}</option>)}</select></Field>
          <Button disabled={!picked} onClick={() => { if (picked) set({ lines: [...d.lines, chosenLine(picked)] }); setPick(""); }}>Add product</Button>
          <Button onClick={() => set({ lines: [...d.lines, blankLine()] })}>Type another item</Button>
        </div>
        <p className="mx-note" data-testid="typed-note">An item you type is not counted in the plan. Choose the product when it is in the list.</p>
        <p className="mx-note" data-testid="total-after">The total appears after you save.</p>
      </fieldset>
      <fieldset className="mx-status-box" data-testid="purchase-extras">
        <legend>Freight and customs</legend>
        <ExtraFields currency={currency} freight={d.freight ?? typedAmount(purchase?.freightAmount)} customs={d.customs ?? typedAmount(purchase?.customsAmount)} onChange={set} />
        <p className="mx-note">They are part of the total and of what each unit costs you. A deposit is a share of the goods only.</p>
      </fieldset>
      <fieldset className="mx-status-box" data-testid="purchase-payments">
        <legend>Payments</legend>
        {d.ownPayments ? <PaymentFields currency={currency} payments={d.payments} nothingToPay={d.nothingToPay} canBeNone={Boolean(purchase)} today={purchase ? undefined : now()} onChange={set} />
          : <p className="mx-note" data-testid="payments-note">{purchase ? (purchase.payments.length ? "The payments are not changed by hand." : "This purchase has no payments.") : paymentsNote(d, suppliers, group)}</p>}
        {purchase && d.ownPayments ? <PaymentsRule purchase={purchase} /> : null}
        {purchase ? <p className="mx-note" data-testid="payments-follow">Unpaid payments made from the supplier&apos;s terms follow the order date, the arrival date and the total. A payment you type or change stays as you set it.</p> : null}
        <div className="mx-row">
          <Button variant={d.ownPayments ? "ghost" : "secondary"} onClick={() => set({ ownPayments: !d.ownPayments, payments: purchase || d.payments.length || d.ownPayments ? d.payments : [blankPayment()] })}>{d.ownPayments ? (purchase ? "Leave the payments as they are" : "Do not enter my own payments") : purchase ? "Change the payments" : "Enter my own payments"}</Button>
        </div>
      </fieldset>
      {vatOn ? <Field label={currency ? `VAT on the invoice (${currency})` : "VAT on the invoice"} hint="Leave empty if you do not know yet. 0 means no VAT."><input aria-label="VAT on the invoice" inputMode="decimal" value={vatText} onChange={(e) => set({ vat: e.target.value })} /></Field> : null}
      <Field label="Details (optional)" hint="Sizes, colours, what was agreed: anything you want to remember."><textarea aria-label="Details" rows={3} value={d.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      {errors.length ? <Focused key={tries}><FormErrors errors={errors} /></Focused> : null}
      <div className="mx-row"><Button variant="primary" type="submit">{busy ? "Saving…" : "Save purchase"}</Button></div>
      </fieldset>
    </form>
  );
}

/** Both are optional: empty means not known yet, which is not the same as 0. */
export function ExtraFields({ currency, freight, customs, onChange }: { currency: string; freight: string; customs: string; onChange: (v: { freight?: string; customs?: string }) => void }) {
  const unit = currency ? ` (${currency})` : "", hint = "Leave empty if you do not know yet. 0 means there was none.";
  return (
    <div className="mx-buy-fields">
      <Field label={`Freight${unit}`} hint={hint}><input aria-label="Freight" inputMode="decimal" value={freight} onChange={(e) => onChange({ freight: e.target.value })} /></Field>
      <Field label={`Customs${unit}`} hint={hint}><input aria-label="Customs" inputMode="decimal" value={customs} onChange={(e) => onChange({ customs: e.target.value })} /></Field>
    </div>
  );
}

/** What the server saved: the total and the payments it worked out. */
export function Saved({ purchase: p, older = false, what = "Purchase", onClose }: { purchase: Purchase; /** The first try was saved, without the later changes. */ older?: boolean; what?: "Purchase" | "Payments" | "Costs"; onClose: () => void }) {
  return (
    <Focused role="status" data-testid="purchase-saved">
      <p style={{ margin: 0 }}><strong>{older ? "The first try was already saved. What you changed after it is not in this purchase." : `${what} saved.`}</strong></p>
      {older ? <p style={{ margin: 0 }}>Press Done, then Edit on this purchase in the list, and make the change there.</p> : null}
      <p style={{ margin: 0 }}>Total: {p.total === null ? <><UnknownValue />. <span className="mx-note">{totalReason(p)}</span></> : <strong>{money(p.total, p.currency)}</strong>}</p>
      {profitUse(p, day).map((t) => <p key={t} style={{ margin: 0 }} data-testid="saved-profit-use">{t}</p>)}
      {p.payments.length ? (
        <ul className="mx-plain">{p.payments.map((x) => <li key={x.id}><strong>{PAYMENT_LABEL[x.label]}: {money(x.amount, p.currency)}</strong> <span className="mx-note">{x.paidDate ? `Paid on ${day(x.paidDate)}` : x.dueDate ? `Due ${day(x.dueDate)}` : noDueDateReason(p)}</span></li>)}</ul>
      ) : <p className="mx-note">{what === "Payments" ? "There is nothing to pay for this purchase." : what === "Costs" ? "No payments are listed." : "This purchase has no payments. Open it with Edit to add them."}</p>}
      {gapText(p) ? <p data-testid="saved-gap" style={{ margin: 0 }}>{gapText(p)}</p> : null}
      <div><Button variant="primary" onClick={onClose}>Done</Button></div>
    </Focused>
  );
}
