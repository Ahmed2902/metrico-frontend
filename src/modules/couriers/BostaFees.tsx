"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Button } from "@/shared/design-system";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { getShippingSetting } from "@/modules/settings/shipping-cost.api";
import { getBostaStatus, saveBostaFees, type BostaFees as Fees } from "./bosta.api";

type Draft = { vat: "" | "NONE" | "INSIDE" | "ON_TOP"; percent: string; cod: "" | "yes" | "no"; currency: string };
const draftOf = (f: Fees): Draft => ({ vat: f.vat ?? "", percent: f.vatPercent === null ? "" : String(f.vatPercent), cod: f.codFeeIncluded === null ? "" : f.codFeeIncluded ? "yes" : "no", currency: f.currencyCode ?? "" });

/** What the merchant reads off one Bosta invoice: Bosta's own answers say neither whether VAT is in the fee nor what the cash collection fee covers. */
function Form({ fees, locked, save }: { fees: Fees; locked: string | null; save: (body: Parameters<typeof saveBostaFees>[1]) => Promise<void> }) {
  const [changed, setChanged] = useState<Draft | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [saved, setSaved] = useState("");
  const d = changed ?? draftOf(fees), ids = [useId(), useId(), useId(), useId()], withVat = d.vat === "INSIDE" || d.vat === "ON_TOP";
  const set = (patch: Partial<Draft>) => { setChanged({ ...d, ...patch }); setSaved(""); };
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(""); setSaved("");
    const percent = Number(d.percent.trim());
    if (withVat && !(d.percent.trim() && percent > 0 && percent <= 100)) { setError("Enter the VAT percent written on the invoice."); return; }
    setBusy(true);
    try {
      await save({ vat: d.vat || null, vatPercent: withVat ? percent : null, codFeeIncluded: d.cod === "" ? null : d.cod === "yes", currencyCode: d.currency || null });
      setChanged(null); setSaved("Saved.");
    } catch (x) { setError(x instanceof Error ? x.message : "Could not save. Try again."); }
    finally { setBusy(false); }
  }
  return (
    <form className="mx-bosta-fees-form" aria-label="Bosta fees" noValidate onSubmit={(e) => void submit(e)}>
      <p className="mx-note">Look at one Bosta invoice and tell Metrico what it shows.</p>
      <fieldset disabled={Boolean(locked) || busy}>
        <label className="mx-filter-field" htmlFor={ids[0]}><span>VAT on the fee</span>
          <select id={ids[0]} value={d.vat} onChange={(e) => set({ vat: e.target.value as Draft["vat"] })}><option value="">Not said</option><option value="INSIDE">VAT is inside the fee</option><option value="ON_TOP">VAT comes on top of the fee</option><option value="NONE">No VAT</option></select></label>
        {withVat ? <label className="mx-filter-field" htmlFor={ids[1]}><span>VAT percent</span><input id={ids[1]} inputMode="decimal" autoComplete="off" value={d.percent} onChange={(e) => set({ percent: e.target.value })} /></label> : null}
        <label className="mx-filter-field" htmlFor={ids[2]}><span>Is the cash collection fee part of the shipping fee?</span>
          <select id={ids[2]} value={d.cod} onChange={(e) => set({ cod: e.target.value as Draft["cod"] })}><option value="">Not said</option><option value="yes">Yes, it is part of it</option><option value="no">No, it is charged apart</option></select></label>
        {fees.currency === null || fees.currencyCode !== null ? <label className="mx-filter-field" htmlFor={ids[3]}><span>Currency of the fees</span>
          <select id={ids[3]} value={d.currency} onChange={(e) => set({ currency: e.target.value })}><option value="">Not said</option>{fees.currencies.map((c) => <option key={c} value={c}>{c}</option>)}</select></label> : null}
        <Button type="submit" variant="primary" disabled={Boolean(locked) || busy}>{busy ? "Saving…" : "Save fees"}</Button>
      </fieldset>
      {locked ? <p className="mx-note">{locked}</p> : null}
      {error ? <p role="alert" className="mx-note">{error}</p> : null}
      <p role="status" className="mx-note">{saved}</p>
    </form>
  );
}

/** Connections on sample data has no live cards, so the fees are shown on their own, read only. */
export function SampleBostaFees({ storeId }: { storeId: string }) {
  return <BostaFees storeId={storeId} demo canEdit={false} fees={undefined} saved={async () => {}} />;
}

/** Fees count in profit only when the shipping cost comes from the courier. */
function SourceHint({ storeId }: { storeId: string }) {
  const setting = useApiResource(`shipping-setting:${storeId}`, () => getShippingSetting(storeId));
  const source = setting.data?.current.source;
  if (!source || source === "COURIER") return null;
  return <p className="mx-note" data-testid="bosta-fees-source">These fees do not count in profit yet, because your shipping cost does not come from the courier. <Link className="mx-card-link" href="/app/settings?tab=shipping">Change the shipping cost source</Link></p>;
}

export function BostaFees({ storeId, demo, canEdit, fees, saved }: { storeId: string; demo: boolean; canEdit: boolean; /** From the live connection. Sample data reads its own. */ fees: Fees | undefined; saved: () => Promise<unknown> }) {
  const sample = useApiResource(demo ? `bosta-status-demo:${storeId}` : null, () => getBostaStatus(storeId, true));
  const f = demo ? sample.data?.fees : fees;
  if (!f) return null;
  const box = demo ? "mx-card mx-card-body mx-stack" : "mx-stack";
  const locked = demo ? "Demo data cannot be changed." : canEdit ? null : "Only owners and admins can change this.";
  return (
    <div className={box} data-testid="bosta-fees" style={{ gap: "var(--mx-space-2)" }}>
      <strong>Bosta fees</strong>
      <p className="mx-note" style={{ margin: 0 }} data-testid="bosta-fees-count">{f.finishedParcels === 0 ? "No finished parcels yet." : `Fee known for ${f.withFee.toLocaleString("en-US")} of ${f.finishedParcels.toLocaleString("en-US")} finished parcels.`}</p>
      <Form fees={f} locked={locked} save={async (body) => { await saveBostaFees(storeId, body); await saved(); }} />
      {demo ? null : <SourceHint storeId={storeId} />}
    </div>
  );
}
