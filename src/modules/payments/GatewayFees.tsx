"use client";

import { useState } from "react";
import { Button } from "@/shared/design-system";
import { plainError } from "@/modules/connections/plain-error";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { getPaymentGateways, setPaymobApiKey, type GatewayRow } from "./payment-gateways.api";
import { GATEWAY_NAME } from "./payment-gateways.model";

const KEY_STATE: Record<string, string> = { MISSING: "No API key saved, so Paymob's fees are not read.", SAVED: "API key saved. Metrico reads Paymob's fees with it.", REJECTED: "Paymob did not accept the saved API key. Save a new one." };

/** How many payments have a fee, and, for Paymob, the key that lets Metrico read them: Paymob does not send its fees by itself. */
export function GatewayFees({ storeId, gateway, locked, changed }: { storeId: string; gateway: GatewayRow; /** Why the key cannot be changed here. */ locked: string | null; changed: () => void }) {
  const [key, setKey] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const f = gateway.fees;
  if (!f) return null;
  const name = GATEWAY_NAME[gateway.provider] ?? gateway.provider, n = (v: number) => v.toLocaleString("en-US");
  async function save(apiKey: string | null) {
    setBusy(true); setError(""); setNotice("");
    try { await setPaymobApiKey(storeId, apiKey); setKey(""); setNotice(apiKey === null ? "The key is removed." : "The key is saved."); changed(); }
    catch (e) { setError(plainError(e, "The key could not be saved. Try again.")); }
    finally { setBusy(false); }
  }
  return (
    <div className="mx-stack" data-testid={`gateway-fees-${gateway.provider.toLowerCase()}`} style={{ gap: "var(--mx-space-2)" }}>
      <strong>{name} fees</strong>
      <p className="mx-note" style={{ margin: 0 }}>{f.payments === 0 ? "No payments yet." : `Fee known for ${n(f.withFee)} of ${n(f.payments)} payments, VAT for ${n(f.withVat)}. ${n(f.paidOut)} paid out.`}</p>
      {f.apiKey === "NOT_NEEDED" ? null : (
        <>
          <p className="mx-note" style={{ margin: 0 }}>Paymob does not send its fees by itself. Your API key lets Metrico read them. You find it in the Paymob dashboard, under Settings, Account info.</p>
          {KEY_STATE[f.apiKey] ? <p className="mx-note" style={{ margin: 0 }} data-testid="paymob-key-state">{KEY_STATE[f.apiKey]}</p> : null}
          <form className="mx-row" autoComplete="off" onSubmit={(e) => { e.preventDefault(); if (key.trim()) void save(key.trim()); }}>
            <label className="mx-filter-field"><span>Paymob API key</span><input type="password" aria-label="Paymob API key" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} disabled={Boolean(locked)} value={key} onChange={(e) => setKey(e.target.value)} /></label>
            <Button type="submit" disabled={Boolean(locked) || busy || !key.trim()}>{busy ? "Saving…" : "Save key"}</Button>
            {f.apiKey === "SAVED" || f.apiKey === "REJECTED" ? <Button variant="ghost" disabled={Boolean(locked) || busy} onClick={() => void save(null)}>Remove key</Button> : null}
          </form>
          {locked ? <p className="mx-note" style={{ margin: 0 }}>{locked}</p> : null}
          {error ? <p className="mx-form-errors" role="alert">{error}</p> : null}
          <p className="mx-note" role="status" style={{ margin: 0 }}>{notice}</p>
        </>
      )}
    </div>
  );
}

/** Connections on sample data has no live cards, so the fees are shown on their own, read only. */
export function SampleGatewayFees({ storeId }: { storeId: string }) {
  const sample = useApiResource(`payment-gateways-demo:${storeId}`, () => getPaymentGateways(storeId, true));
  return <>{(sample.data?.gateways ?? []).filter((g) => g.fees).map((g) => <div key={g.provider} className="mx-card mx-card-body"><GatewayFees storeId={storeId} gateway={g} locked="Demo data cannot be changed." changed={() => {}} /></div>)}</>;
}
