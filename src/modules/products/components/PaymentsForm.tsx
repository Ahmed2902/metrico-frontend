"use client";

import { useState } from "react";
import { Button } from "@/shared/design-system";
import { FormErrors } from "@/modules/settings/components/form-kit";
import { setPurchasePayments, type Purchase } from "../buying-plan.api";
import { NO_SUPPLIER, checkPayments, draftFromPurchase, isUnsure, money, refusedText, totalReason } from "../buying-plan.model";
import type { PanelHandle } from "./BuyingPlan";
import { PaymentFields } from "./PaymentFields";
import { Saved } from "./PurchaseForm";
import { Focused } from "./SupplierTerms";

/** A received purchase: its items and dates are closed, what is still owed is not. Only the payments are sent. */
export function PaymentsForm({ storeId, purchase: p, panel, onSaved, onUnsure }: { storeId: string; purchase: Purchase; panel: PanelHandle; onSaved: (p: Purchase) => void; onUnsure: () => void }) {
  const [d, setD] = useState(() => { const { payments, nothingToPay } = draftFromPurchase(p); return { payments, nothingToPay }; });
  const [errors, setErrors] = useState<string[]>([]);
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<Purchase | null>(null);
  async function save() {
    const r = checkPayments(d, p);
    setErrors(r.errors ?? []); setTries((n) => n + 1);
    if (!r.value) return;
    setBusy(true); panel.saving(true);
    try {
      const next = await setPurchasePayments(storeId, p.id, r.value);
      setSaved(next); panel.saved(); onSaved(next);
    } catch (e) {
      setErrors([refusedText(e)]); setTries((n) => n + 1);
      if (isUnsure(e)) onUnsure();
    } finally { setBusy(false); panel.saving(false); }
  }
  if (saved) return <Saved purchase={saved} what="Payments" onClose={panel.close} />;
  return (
    <form className="mx-buy-form" aria-label="Payments of a received purchase" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <fieldset className="mx-stack mx-buy-lock" disabled={busy}>
        <div data-testid="payments-of">
          <p style={{ margin: 0 }}><strong>{p.supplierName ?? NO_SUPPLIER}</strong> · {p.lines.map((l) => `${l.units.toLocaleString("en-US")} × ${l.title}`).join(", ")}</p>
          <p style={{ margin: 0 }}>Total: {p.total === null ? <><span className="mx-unknown" data-value-state="unknown">Unknown</span>. <span className="mx-note">{totalReason(p)}</span></> : <strong>{money(p.total, p.currency)}</strong>}</p>
          <p className="mx-note">This purchase is received, so its items and dates can no longer change. You can still change what is owed.</p>
        </div>
        <fieldset className="mx-status-box"><legend>Payments</legend><PaymentFields currency={p.currency} {...d} canBeNone onChange={(v) => { setD(v); panel.dirty(); }} />
          {p.total !== null && p.payments.some((x) => x.fromTerms && !x.paidDate) ? <p className="mx-note" data-testid="payments-add-up">When you save, unpaid payments made from the supplier&apos;s terms change so that all payments add up to the total. A payment you type or change stays as you set it.</p> : null}
        </fieldset>
        {errors.length ? <Focused key={tries}><FormErrors errors={errors} /></Focused> : null}
        <div className="mx-row"><Button variant="primary" type="submit">{busy ? "Saving…" : "Save payments"}</Button></div>
      </fieldset>
    </form>
  );
}
