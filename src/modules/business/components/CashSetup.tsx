"use client";

import { useEffect, useState } from "react";
import { Button, Card, LoadingState } from "@/shared/design-system";
import { formatStoreDate } from "@/shared/lib/store-time";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { addCashBalance, getCashBalances, saveCashSettings, type CashBalances, type CashForecast, type CashSettings } from "../cash-forecast.api";
import { FIELD_ID, SETTINGS, buildBalance, day, exactAmount, settingsChange } from "../cash-forecast.model";

export type SetupCtx = { storeId: string; demo: boolean; /** The role may change it. On demo data the forms show, switched off. */ canEdit: boolean; timeZone: string };
const SAVED = { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" } as const;
const saveError = (e: unknown) => ((e as { status?: number })?.status === 403 ? "Only owners and admins can change this." : e instanceof Error ? e.message : "Could not save this. Try again.");

export function WhoCanEdit({ ctx }: { ctx: SetupCtx }) {
  return ctx.demo ? <p className="mx-note">Demo data cannot be changed.</p> : ctx.canEdit ? null : <p className="mx-note">Only owners and admins can change this.</p>;
}

export function BalanceForm({ ctx, currency, today, onSaved }: { ctx: SetupCtx; currency: string; today: string; onSaved: () => void }) {
  const [d, setD] = useState({ amount: "", date: today, note: "" });
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaved(false);
    const built = buildBalance(d, today);
    if ("errors" in built) { setErrors(built.errors); return; }
    setErrors([]); setBusy(true);
    try { await addCashBalance(ctx.storeId, built.value, ctx.demo); setD({ amount: "", date: today, note: "" }); setSaved(true); onSaved(); }
    catch (x) { setErrors([saveError(x)]); } finally { setBusy(false); }
  }
  if (!ctx.canEdit) return <WhoCanEdit ctx={ctx} />;
  return (
    <form className="mx-cash-form" aria-label="Enter your cash balance" noValidate onSubmit={(e) => void save(e)}>
      <fieldset disabled={ctx.demo || busy}>
        {/* No number keypad: the one on phones has no minus. */}
        <Field label={`Cash balance (${currency})`} hint="Overdrawn? Put a minus first."><input id={FIELD_ID.balance} autoComplete="off" value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} /></Field>
        <Field label="Date of this balance"><input type="date" max={today} value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></Field>
        <Field label="Note (optional)"><input value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} /></Field>
        <Button variant="primary" type="submit" disabled={ctx.demo || busy}>{busy ? "Saving…" : "Save balance"}</Button>
      </fieldset>
      <FormErrors errors={errors} />
      <p role="status" className="mx-note">{saved ? "Balance saved." : ""}</p>
      {ctx.demo ? <WhoCanEdit ctx={ctx} /> : null}
    </form>
  );
}

function PastBalances({ ctx, version }: { ctx: SetupCtx; /** Goes up with each save. */ version: number }) {
  const [data, setData] = useState<CashBalances | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { storeId, demo } = ctx;
  useEffect(() => {
    let off = false;
    getCashBalances(storeId, demo).then((r) => { if (!off) { setData(r); setError(null); } }, (e: unknown) => { if (!off) setError(e instanceof Error ? e.message : "Try again."); });
    return () => { off = true; };
  }, [storeId, demo, version, attempt]);
  return (
    <section aria-label="Past balances" data-testid="cash-balances">
      <h3>Past balances</h3>
      {error ? <p className="mx-note" role="alert">Could not load the past balances. {error} <Button variant="ghost" onClick={() => setAttempt((n) => n + 1)}>Try again</Button></p> : null}
      {!data ? (error ? null : <LoadingState lines={2} compact />) : data.items.length === 0 ? <p className="mx-note">None entered yet.</p> : <>
        <p className="mx-note">The forecast uses the balance with the latest date. If two have the same date, it uses the one saved last. Nothing is deleted: to correct one, save a new balance.</p>
        <ul className="mx-plain mx-cash-history" tabIndex={0} aria-label="Balances you entered">{data.items.map((b) => <li key={b.id}><span><strong>{day(b.asOfDate, true)}</strong>{b.note ? <span className="mx-note">{b.note}</span> : null}<span className="mx-note">Saved {formatStoreDate(b.createdAt, ctx.timeZone, SAVED)}</span></span><strong className={b.amount < 0 ? "mx-neg" : undefined}>{exactAmount(b.amount, data.currency)}</strong></li>)}</ul>
      </>}
    </section>
  );
}

function SettingsForm({ ctx, currency, settings, onSaved }: { ctx: SetupCtx; currency: string; settings: CashSettings; onSaved: (change: Partial<CashSettings>) => void }) {
  const [draft, setDraft] = useState<Partial<Record<keyof CashSettings, string>>>({});
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { errors: wrong, change } = settingsChange(draft, settings);
    setErrors(wrong); setSaved("");
    if (wrong.length) return;
    if (!Object.keys(change).length) { setDraft({}); setSaved("Nothing changed."); return; }
    setBusy(true);
    try { await saveCashSettings(ctx.storeId, change, ctx.demo); onSaved(change); setDraft({}); setSaved("Saved."); }
    catch (x) { setErrors([`Not saved. ${saveError(x)}`]); } finally { setBusy(false); }
  }
  const shown = (key: keyof CashSettings, days: boolean) => { const v = settings[key]; return v === null ? "Not set" : days ? `${v} ${v === 1 ? "day" : "days"}` : exactAmount(v, currency); };
  return (
    <section aria-label="Forecast settings" data-testid="cash-settings">
      <h3>When your money arrives, and how low is too low</h3>
      {!ctx.canEdit ? <><dl className="mx-tiles">{SETTINGS.map((s) => <div key={s.key}><dt>{s.label}</dt><dd>{shown(s.key, s.days)}</dd></div>)}</dl><WhoCanEdit ctx={ctx} /></> : (
        <form className="mx-cash-form mx-cash-form-wide" aria-label="Forecast settings" noValidate onSubmit={(e) => void save(e)}>
          <fieldset disabled={ctx.demo || busy}>
            {SETTINGS.map((s) => <Field key={s.key} label={s.label} hint={`${settings[s.key] === null ? "Not set. " : ""}${s.days ? "" : `In ${currency}. `}${s.hint}`}><input id={`cash-${s.key}`} inputMode={s.days ? "numeric" : "decimal"} autoComplete="off" placeholder="Not set" value={draft[s.key] ?? settings[s.key] ?? ""} onChange={(e) => { setSaved(""); setDraft({ ...draft, [s.key]: e.target.value }); }} /></Field>)}
            <Button variant="primary" type="submit" disabled={ctx.demo || busy}>{busy ? "Saving…" : "Save settings"}</Button>
          </fieldset>
          <FormErrors errors={errors} />
          <p role="status" className="mx-note">{saved}</p>
          {ctx.demo ? <WhoCanEdit ctx={ctx} /> : null}
        </form>
      )}
    </section>
  );
}

/** The balance to start from and three settings. While no balance exists its form is at the top of the page instead. */
export function CashSetup({ ctx, data, version, onBalance, onSettings }: { ctx: SetupCtx; data: CashForecast; version: number; onBalance: () => void; onSettings: (change: Partial<CashSettings>) => void }) {
  return (
    <Card title="Set up your forecast" money>
      <div className="mx-cash-setup" id="cash-setup" tabIndex={-1} data-testid="cash-setup">
        {data.balance ? <section aria-label="Your cash today"><h3>Your cash today</h3><BalanceForm ctx={ctx} currency={data.currency} today={data.today} onSaved={onBalance} /></section> : null}
        <SettingsForm ctx={ctx} currency={data.currency} settings={data.settings} onSaved={onSettings} />
        <PastBalances ctx={ctx} version={version} />
      </div>
    </Card>
  );
}
