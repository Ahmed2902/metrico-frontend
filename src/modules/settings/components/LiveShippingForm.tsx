"use client";

import { useState } from "react";
import { Badge, Button } from "@/shared/design-system";
import { putShippingSetting, type ShippingSetting, type ShippingSource } from "../shipping-cost.api";
import { SOURCE_HELP, SOURCE_LABEL } from "../shipping-cost.model";
import { EG_REGIONS, appliesFrom, buildShippingSetting, failureText, ratesOf, type ShippingDraft } from "../costs-live.model";
import { EffectiveNote, Field, FormErrors } from "./form-kit";

/* Changing where shipping cost comes from. The change is dated: it applies from the date chosen and orders keep the source they were created under.
   Courier fees need Bosta. A merchant rule is a flat cost per order, or a cost per governorate with a flat cost for any governorate without its own. */

const SOURCES: ShippingSource[] = ["COURIER", "SHOPIFY_SHIPPING_CHARGE", "MERCHANT_RULE"];

function draftOf(setting: ShippingSetting, today: string): ShippingDraft {
  const rates = ratesOf(setting.current.rates);
  return {
    source: setting.current.source, mode: rates.length ? "region" : "flat", flat: setting.current.defaultAmount != null ? String(setting.current.defaultAmount) : "",
    rates: Object.fromEntries(rates.map((r) => [r.regionKey, String(r.amount)])), effective: today,
  };
}

export function LiveShippingForm({ storeId, setting, currency, timeZone, today, canEdit, onSaved }: { storeId: string; setting: ShippingSetting; currency: string; timeZone: string; today: string; canEdit: boolean; onSaved: (message: string) => void }) {
  const [d, setD] = useState<ShippingDraft>(() => draftOf(setting, today));
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const regionList = [...EG_REGIONS, ...Object.keys(d.rates).filter((k) => !EG_REGIONS.some((r) => r.key === k)).map((key) => ({ key, name: key }))];

  async function save() {
    const built = buildShippingSetting(d, setting.available, currency, today, timeZone);
    setErrors(built.errors ?? []);
    if (!built.value) return;
    setBusy(true);
    try {
      await putShippingSetting(storeId, built.value);
      onSaved(`Shipping cost source changed to ${SOURCE_LABEL[d.source]}. ${appliesFrom(d.effective, today)}`);
    } catch (e) { setErrors([failureText(e)]); } finally { setBusy(false); }
  }

  return (
    <div className="mx-stack" data-testid="shipping-form">
      <fieldset className="mx-radio-group" disabled={!canEdit}>
        <legend className="mx-visually-hidden">Shipping cost source</legend>
        {SOURCES.map((s) => (
          <label key={s} className="mx-radio" data-source={s} data-available={setting.available[s]}>
            <input type="radio" name="shipping-source" value={s} disabled={!setting.available[s]} checked={d.source === s} onChange={() => { setD({ ...d, source: s }); setOpen(true); }} />
            <span><strong>{SOURCE_LABEL[s]}</strong> {s === setting.recommended ? <Badge tone="info">Recommended</Badge> : null}<small>{setting.available[s] ? SOURCE_HELP[s] : "Connect a courier to use this."}</small></span>
          </label>
        ))}
      </fieldset>
      {canEdit ? null : <p className="mx-note" style={{ margin: 0 }}>Only owners and admins can change where shipping cost comes from.</p>}
      {canEdit && (open || d.source !== setting.current.source || d.source === "MERCHANT_RULE") ? (
        <div className="mx-stack">
          {d.source === "MERCHANT_RULE" ? (
            <div className="mx-stack">
              <div className="mx-row">
                <label className="mx-radio-inline"><input type="radio" name="rule-mode" checked={d.mode === "flat"} onChange={() => setD({ ...d, mode: "flat" })} /> Flat cost</label>
                <label className="mx-radio-inline"><input type="radio" name="rule-mode" checked={d.mode === "region"} onChange={() => setD({ ...d, mode: "region" })} /> Per governorate</label>
              </div>
              <Field label={d.mode === "flat" ? `Cost per order (${currency})` : `Cost for any other governorate (${currency})`}><input aria-label="Flat shipping cost" inputMode="decimal" value={d.flat} onChange={(e) => setD({ ...d, flat: e.target.value })} /></Field>
              {d.mode === "region" ? (
                <div className="mx-row" data-testid="shipping-regions">{regionList.map((r) => <Field key={r.key} label={`${r.name} (${currency})`}><input aria-label={`Shipping cost for ${r.name}`} inputMode="decimal" value={d.rates[r.key] ?? ""} onChange={(e) => setD({ ...d, rates: { ...d.rates, [r.key]: e.target.value } })} /></Field>)}</div>
              ) : null}
              <p className="mx-note" style={{ margin: 0 }}>Rule costs are estimates. A governorate you leave empty uses the cost for any other governorate.</p>
            </div>
          ) : null}
          <div className="mx-row"><Field label="Applies from"><input type="date" aria-label="Shipping effective date" value={d.effective} onChange={(e) => setD({ ...d, effective: e.target.value })} /></Field></div>
          <EffectiveNote text={appliesFrom(d.effective, today)} />
          <FormErrors errors={errors} />
          <div className="mx-row"><Button variant="primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save shipping source"}</Button></div>
        </div>
      ) : null}
    </div>
  );
}
