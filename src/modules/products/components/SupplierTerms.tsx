"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { saveTerms, type PlanItem, type Supplier, type SupplierTerms } from "../buying-plan.api";
import { BALANCE_CHOICES, checkTerms, count, isUnsure, refusedText, termsDraft, termsSentence, type TermsDraft } from "../buying-plan.model";
import { saveOverride } from "../planning.api";
import { parseSupplier } from "../planning.model";
import type { PanelHandle } from "./BuyingPlan";

/** What each supplier asks for up front and when the rest is due. */
export function SupplierTermsCard({ read, canEdit, locked, onEdit }: { read: { data: { suppliers: Supplier[] } | null; error: string | null; missing: boolean; retry: () => void }; canEdit: boolean; locked: boolean; onEdit: (supplierName: string, terms: SupplierTerms | null) => void }) {
  if (read.missing) return null;
  const list = read.data?.suppliers;
  return (
    <Card title="Supplier payment terms" money>
      {read.error ? <EmptyState title="Could not load the suppliers" description={read.error} action={<Button onClick={read.retry}>Try again</Button>} /> : !list ? <LoadingState lines={2} compact /> : list.length === 0 ? (
        <EmptyState title="No suppliers yet" description={canEdit ? "Set the supplier of a product under What to order above. Then add its payment terms here." : "An owner or admin can set the supplier of each product."} />
      ) : (
        <ul className="mx-plain mx-buy-terms" data-testid="supplier-terms">
          {list.map((s) => (
            <li key={s.supplierName}>
              <div><strong>{s.supplierName}</strong><span>{s.terms ? termsSentence(s.terms) : "No payment terms set."}</span><span className="mx-note">{count(s.variants, "product variant")} from this supplier</span></div>
              {canEdit ? <Button disabled={locked} onClick={() => onEdit(s.supplierName, s.terms)} aria-label={`${s.terms ? "Edit" : "Set"} payment terms for ${s.supplierName}`}>{s.terms ? "Edit terms" : "Set terms"}</Button> : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Words that take the keyboard when they appear: a save that went through, or what stopped it. */
export function Focused({ children, ...rest }: { children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return <div ref={ref} tabIndex={-1} {...rest} className="mx-stack mx-buy-focus">{children}</div>;
}
const UNSURE_TERMS = "The connection failed, so this may or may not have been saved. Check the supplier's terms before you save again.";

export function TermsForm({ storeId, supplierName, terms, panel, onSaved }: { storeId: string; supplierName: string; terms: SupplierTerms | null; panel: PanelHandle; /** Reads everything again. */ onSaved: () => void }) {
  const [d, setD] = useState<TermsDraft>(() => termsDraft(supplierName, terms));
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SupplierTerms | null>(null);
  const [tries, setTries] = useState(0);
  const set = (patch: Partial<TermsDraft>) => { panel.dirty(); setD((x) => ({ ...x, ...patch })); };
  async function save() {
    const r = checkTerms(d);
    setErrors(r.errors ?? []); setTries((n) => n + 1);
    if (!r.value) return;
    setBusy(true); panel.saving(true);
    try { setSaved(await saveTerms(storeId, r.value)); panel.saved(); onSaved(); }
    catch (e) { setErrors([isUnsure(e) ? UNSURE_TERMS : refusedText(e)]); setTries((n) => n + 1); if (isUnsure(e)) onSaved(); }
    finally { setBusy(false); panel.saving(false); }
  }
  if (saved) return <Focused role="status" data-testid="terms-saved"><p><strong>Payment terms saved for {supplierName}.</strong></p><p>{termsSentence(saved)}</p><div><Button variant="primary" onClick={panel.close}>Done</Button></div></Focused>;
  return (
    <form className="mx-buy-form" aria-label={`Payment terms for ${supplierName}`} noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <fieldset className="mx-stack mx-buy-lock" disabled={busy}>
        <p><strong>{supplierName}</strong></p>
        <Field label="Deposit when you order (%)" hint="Enter 0 if this supplier asks for none."><input aria-label="Deposit percent" inputMode="decimal" value={d.depositPercent} onChange={(e) => set({ depositPercent: e.target.value })} /></Field>
        <Field label="When the rest is due"><select aria-label="When the rest is due" value={d.balanceDue} onChange={(e) => set({ balanceDue: e.target.value as TermsDraft["balanceDue"] })}>{BALANCE_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></Field>
        {d.balanceDue === "DAYS_AFTER_ARRIVAL" ? <Field label="Days after arrival"><input aria-label="Days after arrival" inputMode="numeric" value={d.balanceDays} onChange={(e) => set({ balanceDays: e.target.value })} /></Field> : null}
        <p className="mx-note">New purchases from this supplier use these terms. Purchases you already have stay as they are.</p>
        {errors.length ? <Focused key={tries}><FormErrors errors={errors} /></Focused> : null}
        <div className="mx-row"><Button variant="primary" type="submit">{busy ? "Saving…" : "Save terms"}</Button></div>
      </fieldset>
    </form>
  );
}

type SupplierDraft = { productId: string; name: string };
/** Names who a product is bought from. The choice lives above, so a reload of the plan does not lose or change it. */
export function SetSupplier({ storeId, items, suppliers, locked, draft, onDraft, onSaved, onUnsure }: { storeId: string; items: PlanItem[]; suppliers: string[]; locked: boolean; draft: SupplierDraft; onDraft: (d: SupplierDraft) => void; onSaved: (text: string) => void; onUnsure: () => void }) {
  const products = [...new Map(items.map((i) => [i.productId, i.productTitle])).entries()];
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const list = useId();
  const product = products.find(([id]) => id === draft.productId);
  async function save() {
    const r = parseSupplier(draft.name);
    const wrong = [...(product ? [] : ["Choose a product."]), ...(!r.ok ? [r.error] : r.value === null ? ["Enter the supplier's name."] : [])];
    setErrors(wrong);
    if (wrong.length || !product || !r.ok || r.value === null) return;
    setBusy(true);
    try { await saveOverride(storeId, { productId: product[0], supplierName: r.value }); onSaved(`Saved. ${product[1]} is bought from ${r.value}.`); }
    catch (e) { setErrors([isUnsure(e) ? "The connection failed, so this may or may not have been saved. The plan is loading again: check it first." : (e as { status?: number }).status === 403 ? "Only owners and admins can set a supplier." : refusedText(e)]); if (isUnsure(e)) onUnsure(); }
    finally { setBusy(false); }
  }
  return (
    <form className="mx-buy-supplier" aria-label="Set a supplier" data-testid="set-supplier" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <Field label="Product"><select aria-label="Product to set a supplier for" value={product ? draft.productId : ""} disabled={locked || busy} onChange={(e) => onDraft({ ...draft, productId: e.target.value })}><option value="">Choose a product</option>{products.map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></Field>
      <Field label="Supplier"><input aria-label="Supplier of this product" list={list} value={draft.name} disabled={locked || busy} onChange={(e) => onDraft({ ...draft, name: e.target.value })} /></Field>
      <datalist id={list}>{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
      <Button type="submit" disabled={locked || busy}>{busy ? "Saving…" : "Set supplier"}</Button>
      <p className="mx-note">This applies to every variant of the product.</p>
      <FormErrors errors={errors} />
    </form>
  );
}
