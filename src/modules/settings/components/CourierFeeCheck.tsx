"use client";

import { useEffect, useMemo, useState } from "react";
import { buildDemoOvercharges, buildDemoRateCard } from "@/modules/demo-data/courier-fees";
import type { Scenario } from "@/modules/demo-data/types";
import { addDays, buildWorld } from "@/modules/demo-data/world";
import { Badge, Button, Card, EmptyState } from "@/shared/design-system";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import { EG_REGIONS, regionName } from "../costs-live.model";
import { getOvercharges, getRateCard, putRateCard, type Overcharges, type RateCard } from "../courier-fees.api";
import { blankFees, buildRateCard, coverageText, currencyTotals, draftOf, flagRows, saveFailure, type FeeDraft, type RateCardDraft } from "../courier-fees.model";
import { EffectiveNote, Field, FormErrors } from "./form-kit";

/* The courier fee check. Two cards: the fees you expect the courier to charge (a delivery fee, a return fee and a COD fee, per governorate where it differs), and the parcels it charged
   above them. The comparison is the server's. With no courier there is nothing to check, and with no fees typed in nothing is flagged: a short list is never read as a clean one. */

function FeeFields({ d, onChange, currency, label, disabled }: { d: FeeDraft; onChange: (next: FeeDraft) => void; currency: string; label: string; disabled: boolean }) {
  return (
    <div className="mx-row" role="group" aria-label={label}>
      <Field label={`Delivery fee (${currency})`}><input aria-label={`${label}: delivery fee`} inputMode="decimal" disabled={disabled} value={d.deliveryFee} onChange={(e) => onChange({ ...d, deliveryFee: e.target.value })} /></Field>
      <Field label={`Return fee (${currency})`}><input aria-label={`${label}: return fee`} inputMode="decimal" disabled={disabled} value={d.returnFee} onChange={(e) => onChange({ ...d, returnFee: e.target.value })} /></Field>
      <Field label="COD fee">
        <span className="mx-row" style={{ gap: "var(--mx-space-2)" }}>
          <select aria-label={`${label}: COD fee type`} disabled={disabled} value={d.codMode} onChange={(e) => onChange({ ...d, codMode: e.target.value === "percent" ? "percent" : "flat" })}><option value="flat">Flat amount</option><option value="percent">Percent of the order</option></select>
          <input aria-label={`${label}: COD amount`} inputMode="decimal" disabled={disabled} value={d.cod} placeholder={d.codMode === "percent" ? "e.g. 2.5" : `e.g. 10`} onChange={(e) => onChange({ ...d, cod: e.target.value })} />
        </span>
      </Field>
    </div>
  );
}

export type FeeCheckViewProps = {
  card: RateCard; overcharges: Overcharges | null; overchargesError: string | null; currency: string; timeZone: string; today: string;
  canEdit: boolean; readOnlyNote?: string;
  onSave?: (draft: RateCardDraft) => Promise<string | null>; onRetryOvercharges?: () => void;
};

export function FeeCheckView({ card, overcharges, overchargesError, currency, timeZone, today, canEdit, readOnlyNote, onSave, onRetryOvercharges }: FeeCheckViewProps) {
  const [d, setD] = useState<RateCardDraft>(() => draftOf(card, today));
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState("");
  const editable = canEdit && !readOnlyNote;
  const cur = card.current?.currencyCode ?? currency;
  const fmtFrom = (iso?: string) => (iso ? formatStoreDate(iso, timeZone, { month: "short", day: "numeric", year: "numeric" }) : null);

  async function save() {
    const built = buildRateCard(d, currency, today, timeZone);
    setErrors(built.errors ?? []);
    setMessage(null);
    if (!built.value || !onSave) return;
    setBusy(true);
    const failure = await onSave(d);
    setBusy(false);
    if (failure) setErrors([failure]); else { setMessage("Expected fees saved. New parcels are checked against them."); }
  }

  const unused = EG_REGIONS.filter((r) => !d.regions.some((x) => x.regionKey === r.key));
  return (
    <div className="mx-stack" data-testid="courier-fee-check">
      <Card title="Expected courier fees" actions={<span className="mx-inline-status"><Badge tone="warning">{card.verification.label}</Badge></span>} money>
        <div className="mx-stack" data-testid="rate-card">
          <p className="mx-note" style={{ margin: 0 }} data-testid="rate-card-verification">{card.verification.note}</p>
          {!card.courierConnected ? (
            <p style={{ margin: 0 }} data-testid="rate-card-no-courier"><strong>Connect a courier to check its fees.</strong> <span className="mx-note">{card.note || "Fees can only be checked against a courier's charges, and no courier is connected."}</span></p>
          ) : (
            <>
              <p className="mx-note" style={{ margin: 0 }}>{card.note}</p>
              {card.current ? <p style={{ margin: 0 }} data-testid="rate-card-current">In force since <strong>{fmtFrom(card.current.effectiveFrom)}</strong> ({card.current.currencyCode}).</p> : <p style={{ margin: 0 }} data-testid="rate-card-missing"><strong>No expected fees yet.</strong> <span className="mx-note">Add what the courier should charge, and Metrico flags parcels charged above it.</span></p>}
              {readOnlyNote ? <p className="mx-note" style={{ margin: 0 }} role="status">{readOnlyNote}</p> : !canEdit ? <p className="mx-note" style={{ margin: 0 }}>Only owners and admins can change the expected fees.</p> : null}
              <h3 className="mx-section-title" style={{ margin: 0 }}>Fees for every governorate</h3>
              <FeeFields d={d.defaults} onChange={(next) => setD({ ...d, defaults: next })} currency={cur} label="Default fees" disabled={!editable} />
              <h3 className="mx-section-title" style={{ margin: 0 }}>Governorates with their own fees</h3>
              <p className="mx-note" style={{ margin: 0 }}>A fee left empty here uses the one above. Flat COD and a COD percent cannot both be set for the same row.</p>
              {d.regions.map((r, i) => (
                <div key={r.regionKey} className="mx-stack" data-region={r.regionKey} style={{ gap: "var(--mx-space-2)" }}>
                  <strong>{regionName(r.regionKey)}</strong>
                  <FeeFields d={r} onChange={(next) => setD({ ...d, regions: d.regions.map((x, j) => (j === i ? { ...next, regionKey: r.regionKey } : x)) })} currency={cur} label={regionName(r.regionKey)} disabled={!editable} />
                  {editable ? <div><Button variant="ghost" onClick={() => setD({ ...d, regions: d.regions.filter((_, j) => j !== i) })} aria-label={`Remove ${regionName(r.regionKey)}`}>Remove {regionName(r.regionKey)}</Button></div> : null}
                </div>
              ))}
              {editable ? (
                <div className="mx-row">
                  <Field label="Add a governorate"><select aria-label="Add a governorate" value={adding} onChange={(e) => { const key = e.target.value; setAdding(""); if (key) setD({ ...d, regions: [...d.regions, { regionKey: key, ...blankFees() }] }); }}><option value="">Choose a governorate</option>{unused.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}</select></Field>
                </div>
              ) : null}
              {editable ? (
                <>
                  <div className="mx-row"><Field label="Applies from"><input type="date" aria-label="Expected fees effective date" value={d.effective} onChange={(e) => setD({ ...d, effective: e.target.value })} /></Field></div>
                  <EffectiveNote text={`Parcels are checked against the fees in force on their date. A new set has to start after ${card.current ? fmtFrom(card.current.effectiveFrom) : "today"}.`} />
                  <FormErrors errors={errors} />
                  {message ? <p className="mx-note" role="status" data-testid="rate-card-message">{message}</p> : null}
                  <div className="mx-row"><Button variant="primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save expected fees"}</Button></div>
                </>
              ) : null}
            </>
          )}
        </div>
      </Card>

      <Card title="Fees charged above your rates" actions={<Badge tone="warning">{(overcharges?.verification ?? card.verification).label}</Badge>} money>
        <div className="mx-stack" data-testid="overcharges">
          {overchargesError ? <EmptyState title="Could not check the courier's fees" description="Metrico could not read the check. Try again, or contact support if it keeps happening." action={onRetryOvercharges ? <Button onClick={onRetryOvercharges}>Try again</Button> : undefined} />
            : !overcharges ? <p className="mx-note" role="status" style={{ margin: 0 }}>Checking…</p>
            : overcharges.state === "NO_COURIER" ? <p style={{ margin: 0 }} data-testid="overcharges-no-courier">No courier is connected, so there are no courier fees to check.</p>
            : overcharges.state === "NO_RATE_CARD" ? <p style={{ margin: 0 }} data-testid="overcharges-no-card"><strong>Add your expected fees above to start checking.</strong> <span className="mx-note">Nothing is flagged until you do. That does not mean nothing was overcharged.</span></p>
            : <ChargedAbove o={overcharges} timeZone={timeZone} />}
        </div>
      </Card>
    </div>
  );
}

function ChargedAbove({ o, timeZone }: { o: Overcharges; timeZone: string }) {
  const rows = flagRows(o.flags);
  const totals = currencyTotals(o);
  const dateOf = (id: string) => { const f = o.flags.find((x) => x.id === id); return f ? formatStoreDate(f.at, timeZone, { month: "short", day: "numeric" }) : ""; };
  return (
    <>
      {rows.length === 0 ? <p style={{ margin: 0 }} data-testid="overcharges-none"><strong>No parcel was charged above your fees</strong> <span className="mx-note">in the last 30 days, among the parcels that could be checked.</span></p> : (
        <>
          <ul className="mx-plain" data-testid="overcharge-totals">{totals.map((t) => <li key={t.currencyCode} data-currency={t.currencyCode}><strong>{t.text}</strong></li>)}</ul>
          <div className="mx-table-wrap">
            <table className="mx-table" data-testid="overcharge-flags">
              <caption className="mx-visually-hidden">Parcels charged above your expected fees</caption>
              <thead><tr><th scope="col">Parcel</th><th scope="col">Order</th><th scope="col">Region</th><th scope="col">What</th><th scope="col" data-align="end">Expected</th><th scope="col" data-align="end">Charged</th><th scope="col" data-align="end">Over by</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} data-flag={r.id}>
                    <th scope="row">{r.parcel}<span className="mx-note" style={{ display: "block", fontWeight: 400, textTransform: "none" }}>{dateOf(r.id)}</span></th>
                    <td>{r.order}</td><td>{r.region}</td>
                    <td>{r.type}<span className="mx-note" style={{ display: "block", textTransform: "none" }}>{r.message}</span></td>
                    <td data-align="end">{r.expected === "Unknown" ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : r.expected}</td>
                    <td data-align="end">{r.charged}</td><td data-align="end">{r.difference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <ul className="mx-plain" data-testid="overcharge-coverage">{coverageText(o).map((t) => <li key={t} className="mx-note">{t}</li>)}</ul>
      {o.note ? <p className="mx-note" style={{ margin: 0 }}>{o.note}</p> : null}
    </>
  );
}

/** The real store's expected fees and the parcels charged above them. Only owners and admins can save. */
export function CourierFeeCheck({ storeId, currency, timeZone, canEdit }: { storeId: string; currency: string; timeZone: string; canEdit: boolean }) {
  const [card, setCard] = useState<RateCard | null>(null);
  const [overcharges, setOvercharges] = useState<Overcharges | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [overError, setOverError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [version, setVersion] = useState(0);
  const today = storeToday(timeZone);
  useEffect(() => {
    let cancelled = false;
    setOvercharges(null); setOverError(null);
    getOvercharges(storeId, 30).then((o) => { if (!cancelled) setOvercharges(o); }).catch((e: unknown) => { if (!cancelled) setOverError(e instanceof Error ? e.message : "Could not check."); });
    return () => { cancelled = true; };
  }, [storeId, attempt, version]);
  useEffect(() => {
    let cancelled = false;
    setError(null);
    getRateCard(storeId).then((c) => { if (!cancelled) setCard(c); }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load."); });
    return () => { cancelled = true; };
  }, [storeId, attempt]);
  if (error) return <EmptyState title="Could not load the expected courier fees" description="Metrico could not read them. Try again, or contact support if it keeps happening." action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!card) return <p className="mx-note" role="status">Loading the expected courier fees…</p>;
  return (
    <FeeCheckView
      card={card} overcharges={overcharges} overchargesError={overError} currency={currency} timeZone={timeZone} today={today} canEdit={canEdit}
      onRetryOvercharges={() => setAttempt(attempt + 1)}
      onSave={async (draft) => {
        const built = buildRateCard(draft, currency, today, timeZone);
        if (!built.value) return built.errors?.[0] ?? "Check the fees.";
        try { setCard(await putRateCard(storeId, built.value)); setVersion(version + 1); return null; } catch (e) { return saveFailure(e, card.current?.effectiveFrom); }
      }}
    />
  );
}

/** The demo stores' version: the same view on demo data, read only. */
export function DemoCourierFees({ scenario, today, timeZone }: { scenario: Scenario; today: string; timeZone: string }) {
  const { card, overcharges } = useMemo(() => {
    const w = buildWorld(scenario, today);
    return { card: buildDemoRateCard(w), overcharges: buildDemoOvercharges(w, { from: addDays(today, -29), to: today }) };
  }, [scenario, today]);
  return <FeeCheckView key={scenario} card={card} overcharges={overcharges} overchargesError={null} currency="EGP" timeZone={timeZone} today={today} canEdit readOnlyNote="This is demo data, so the fees cannot be changed here. Choose Real data to set your own." />;
}
