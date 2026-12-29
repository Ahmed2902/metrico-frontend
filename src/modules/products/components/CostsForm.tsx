"use client";

import { useState } from "react";
import { Button } from "@/shared/design-system";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { setPurchaseCosts, type Purchase } from "../buying-plan.api";
import { NO_SUPPLIER, checkCosts, costsDraft, isUnsure, refusedText, type CostsDraft } from "../buying-plan.model";
import type { PanelHandle } from "./BuyingPlan";
import { ExtraFields, Saved } from "./PurchaseForm";
import { Focused } from "./SupplierTerms";

/** An order that arrived: freight and customs bills often come after the goods, and so do prices. Only what changed is sent. */
export function CostsForm({ storeId, purchase: p, panel, onSaved, onUnsure }: { storeId: string; purchase: Purchase; panel: PanelHandle; onSaved: (p: Purchase) => void; onUnsure: () => void }) {
  const [d, setD] = useState<CostsDraft>(() => costsDraft(p));
  const [errors, setErrors] = useState<string[]>([]);
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<Purchase | null>(null);
  const set = (patch: Partial<CostsDraft>) => { setD({ ...d, ...patch }); panel.dirty(); };
  async function save() {
    const r = checkCosts(d, p);
    setErrors(r.errors ?? []); setTries((n) => n + 1);
    if (!r.value) return;
    setBusy(true); panel.saving(true);
    try {
      const next = await setPurchaseCosts(storeId, p.id, r.value);
      setSaved(next); panel.saved(); onSaved(next);
    } catch (e) {
      setErrors([refusedText(e)]); setTries((n) => n + 1);
      if (isUnsure(e)) onUnsure();
    } finally { setBusy(false); panel.saving(false); }
  }
  if (saved) return <Saved purchase={saved} what="Costs" onClose={panel.close} />;
  return (
    <form className="mx-buy-form" aria-label="Costs of a received order" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <fieldset className="mx-stack mx-buy-lock" disabled={busy}>
        <div>
          <p style={{ margin: 0 }}><strong>{p.supplierName ?? NO_SUPPLIER}</strong></p>
          <p className="mx-note">When you save, the profit of the sales since it arrived is worked out again.</p>
        </div>
        <fieldset className="mx-status-box"><legend>Price of each item</legend>
          {p.lines.map((l, i) => (
            <div key={i} className="mx-buy-price" data-testid="price-line">
              <span><strong>{l.title}</strong> <span className="mx-note">{l.units.toLocaleString("en-US")} {l.units === 1 ? "unit" : "units"}</span></span>
              <Field label={`Price of one unit (${p.currency})`}><input aria-label={`Price of one ${l.title}`} inputMode="decimal" placeholder="Not known" value={d.prices[i]} onChange={(e) => set({ prices: d.prices.map((x, at) => (at === i ? e.target.value : x)) })} /></Field>
            </div>
          ))}
        </fieldset>
        <fieldset className="mx-status-box"><legend>Freight and customs</legend>
          <ExtraFields currency={p.currency} freight={d.freight} customs={d.customs} onChange={set} />
          <p className="mx-note">They are shared over the items by what each is worth.</p>
        </fieldset>
        {errors.length ? <Focused key={tries}><FormErrors errors={errors} /></Focused> : null}
        <div className="mx-row"><Button variant="primary" type="submit">{busy ? "Saving…" : "Save costs"}</Button></div>
      </fieldset>
    </form>
  );
}
