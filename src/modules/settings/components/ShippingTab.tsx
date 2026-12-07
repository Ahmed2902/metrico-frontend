"use client";

import { useState } from "react";
import { Button, Card } from "@/shared/design-system";
import type { SettingsDetail } from "@/modules/demo-data/types";
import { useLocalState } from "@/shared/hooks/useLocalState";
import { effectiveDateNote, validateShipping, type ShippingSource } from "../settings-tools";
import { EffectiveNote, Field, FormErrors } from "./form-kit";

const LABEL: Record<ShippingSource, string> = { courier: "Courier fees (Bosta)", "shopify-charge": "Shopify shipping charge", "merchant-rule": "Merchant rule" };
type Saved = { current: ShippingSource; history: { from: string; source: string }[]; flat: string; perRegion: Record<string, string>; mode: "flat" | "region" };

export function ShippingTab({ detail, storeKey, today, courierConnected }: { detail: SettingsDetail; storeKey: string; today: string; courierConnected: boolean }) {
  const seed: Saved = { current: detail.shipping.current, history: detail.shipping.history, flat: String(detail.shipping.flat), perRegion: Object.fromEntries(Object.entries(detail.shipping.regions).map(([k, v]) => [k, String(v)])), mode: "flat" };
  const [saved, setSaved] = useLocalState<Saved | null>(`metrico:shipping:${storeKey}`, null);
  const state = saved ?? seed;
  const [source, setSource] = useState<ShippingSource>(state.current);
  const [mode, setMode] = useState<"flat" | "region">(state.mode);
  const [flat, setFlat] = useState(state.flat);
  const [perRegion, setPerRegion] = useState(state.perRegion);
  const [effective, setEffective] = useState(today);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  function save() {
    const found = validateShipping({ source, courierConnected, flat, perRegion, mode, effective }, today);
    setErrors(found);
    if (found.length) return;
    setSaved(() => ({ current: source, flat, perRegion, mode, history: [...state.history, { from: effective, source: LABEL[source] + (source === "merchant-rule" ? (mode === "flat" ? ` (flat EGP ${flat})` : " (per region)") : "") }] }));
    setMessage(`Shipping cost source changed to ${LABEL[source]}. ${effectiveDateNote(effective, today)}`);
  }

  return (
    <div className="mx-stack" data-testid="shipping-tab">
      <Card title="Where shipping cost comes from" money>
        <fieldset className="mx-radio-group">
          <legend className="mx-visually-hidden">Shipping cost source</legend>
          <label className="mx-radio" data-option="courier">
            <input type="radio" name="shipping-source" value="courier" disabled={!courierConnected} checked={source === "courier"} onChange={() => setSource("courier")} />
            <span><strong>{LABEL.courier}</strong> <em>Recommended</em><small>{courierConnected ? "Actual fees charged by Bosta for each parcel." : "Connect Bosta to use courier fees."}</small></span>
          </label>
          <label className="mx-radio" data-option="shopify-charge">
            <input type="radio" name="shipping-source" value="shopify-charge" checked={source === "shopify-charge"} onChange={() => setSource("shopify-charge")} />
            <span><strong>{LABEL["shopify-charge"]}</strong><small>The shipping a customer paid is treated as the cost, so shipping profit or loss is zero.</small></span>
          </label>
          <label className="mx-radio" data-option="merchant-rule">
            <input type="radio" name="shipping-source" value="merchant-rule" checked={source === "merchant-rule"} onChange={() => setSource("merchant-rule")} />
            <span><strong>{LABEL["merchant-rule"]}</strong><small>A flat cost per order, or a cost per governorate or region.</small></span>
          </label>
        </fieldset>
        {source === "merchant-rule" ? (
          <div className="mx-stack" style={{ marginBlockStart: "var(--mx-space-4)" }}>
            <div className="mx-row">
              <label className="mx-radio-inline"><input type="radio" name="rule-mode" checked={mode === "flat"} onChange={() => setMode("flat")} /> Flat cost</label>
              <label className="mx-radio-inline"><input type="radio" name="rule-mode" checked={mode === "region"} onChange={() => setMode("region")} /> Per governorate or region</label>
            </div>
            {mode === "flat" ? <Field label="Cost per order (EGP)"><input aria-label="Flat shipping cost" inputMode="decimal" value={flat} onChange={(e) => setFlat(e.target.value)} /></Field> : (
              <div className="mx-row">{Object.keys(perRegion).map((r) => <Field key={r} label={`${r} (EGP)`}><input aria-label={`Shipping cost for ${r}`} inputMode="decimal" value={perRegion[r]} onChange={(e) => setPerRegion({ ...perRegion, [r]: e.target.value })} /></Field>)}</div>
            )}
            <p className="mx-note">Rule costs are labelled Estimated wherever they are used.</p>
          </div>
        ) : null}
        <div className="mx-row" style={{ marginBlockStart: "var(--mx-space-4)" }}>
          <Field label="Applies from"><input type="date" aria-label="Shipping effective date" value={effective} onChange={(e) => setEffective(e.target.value)} /></Field>
        </div>
        <EffectiveNote text={effectiveDateNote(effective, today)} />
        <FormErrors errors={errors} />
        <div className="mx-row"><Button variant="primary" onClick={save}>Save shipping source</Button>{message ? <span className="mx-note" role="status" data-testid="shipping-message">{message}</span> : null}</div>
      </Card>
      <Card title="History" padded={false}>
        <ol className="mx-finding-list" data-testid="shipping-history">
          {state.history.map((h, i) => <li key={`${h.from}-${i}`}><strong>From {h.from}</strong> {h.source}</li>)}
        </ol>
      </Card>
    </div>
  );
}
