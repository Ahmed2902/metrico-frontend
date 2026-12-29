"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Badge, Button, Card, EmptyState, LoadingState, UnknownValue } from "@/shared/design-system";
import { can } from "@/modules/team/roles";
import { getCashForecast, type CashForecast as Forecast, type CashScenario, type CashSettings, type MissingItem } from "../cash-forecast.api";
import { FIELD_ID, MAX_CHANGE, MIN_CHANGE, cashAmount, changeText, day, firstMissing, fixTarget, isLow, readChange, readScenario, salesNote, sameScenario, scenarioText, stateWords, exactAmount, weekIndex, weekText, writeScenario } from "../cash-forecast.model";
import { BalanceForm, CashSetup, type SetupCtx } from "./CashSetup";
import { CashChart } from "./CashChart";
import { CashWeeks } from "./CashWeeks";
import "@/modules/tracking/components/event-sharing.css";
import "./cash-forecast.css";

const QUICK = [-50, 0, 20, 50];
const OLD_DAYS = 7;

/** The two choices: what the controls show now, and what is asked for after a short pause.
    The address is written at once. Written after the pause, it could cancel a link clicked in between. */
function useScenario() {
  const params = useSearchParams();
  const [draft, setDraft] = useState(() => readScenario(params));
  const [applied, setApplied] = useState(draft);
  const written = useRef(draft);
  const choose = (next: CashScenario) => {
    written.current = next; setDraft(next);
    const query = writeScenario(new URLSearchParams(window.location.search), next);
    // Some browsers refuse many address changes in a short time (a long drag). The choice still counts.
    try { window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`); } catch { /* the address keeps the last one it took */ }
  };
  useEffect(() => {
    if (sameScenario(draft, applied)) return;
    const t = setTimeout(() => setApplied(draft), 400);
    return () => clearTimeout(t);
  }, [draft, applied]);
  // The address changed from elsewhere (a link to this tab): the controls follow it.
  useEffect(() => {
    const now = readScenario(new URLSearchParams(window.location.search));
    if (!sameScenario(now, written.current)) { written.current = now; setDraft(now); setApplied(now); }
  }, [params]);
  return { draft, choose, applied };
}

type Read = { data: Forecast | null; /** The choices `data` was worked out for. */ of: CashScenario | null; error: string | null; notThere: boolean; loading: boolean };
function useForecast(storeId: string, demo: boolean, applied: CashScenario) {
  const [read, setRead] = useState<Read>({ data: null, of: null, error: null, notThere: false, loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let late = false;
    setRead((r) => ({ ...r, loading: true }));
    getCashForecast(storeId, demo, applied).then((data) => { if (!late) setRead({ data, of: applied, error: null, notThere: false, loading: false }); }, (e: unknown) => {
      if (!late) setRead((r) => ({ ...r, loading: false, notThere: (e as { status?: number })?.status === 404, error: e instanceof Error ? e.message : "Try again in a moment." }));
    });
    return () => { late = true; };
  }, [storeId, demo, applied, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const patch = useCallback((change: Partial<CashSettings>) => setRead((r) => (r.data ? { ...r, data: { ...r.data, settings: { ...r.data.settings, ...change } } } : r)), []);
  return { ...read, reload, patch };
}

const goTo = (id: string) => { const el = document.getElementById(id); el?.scrollIntoView({ block: "center" }); el?.focus({ preventScroll: true }); };

function Fix({ item, canEdit }: { item: MissingItem; canEdit: boolean }) {
  const to = fixTarget(item);
  if (!to || ("field" in to && !canEdit)) return null;
  return "field" in to ? <button type="button" className="mx-link-button" onClick={() => goTo(to.field)}>Fill this in</button> : <Link className="mx-card-link" href={to.href}>Fill this in</Link>;
}

function Summary({ data, of, canEdit }: { data: Forecast; of: CashScenario; canEdit: boolean }) {
  const { balance, lowest, warning, currency, weeks } = data, words = stateWords(data), low = lowest ? weeks[weekIndex(weeks, lowest.week)] : undefined;
  const first = balance && warning.state === "UNKNOWN" ? firstMissing(data) : null;
  return (
    <Card title="Can I afford to restock and still run my ads?" money>
      <div className="mx-cash-summary" data-testid="cash-summary" data-state={warning.state}>
        <p className="mx-cash-verdict"><Badge tone={words.tone}>{words.label}</Badge> <strong>{warning.message}</strong></p>
        <p className="mx-note" data-testid="cash-scenario">{scenarioText(of)}.</p>
        {first ? <p>First thing to fill in: {first.text} <Fix item={first} canEdit={canEdit} /></p> : null}
        <dl className="mx-tiles">
          <div data-testid="cash-now"><dt>Cash now</dt><dd className={balance && balance.amount < 0 ? "mx-neg" : undefined}>{balance ? exactAmount(balance.amount, currency) : "Not entered yet"}</dd>{balance ? <dd className="mx-note">as of {day(balance.asOfDate, true)}</dd> : null}</div>
          <div data-testid="cash-lowest"><dt>Lowest week</dt><dd className={lowest && lowest.closing < 0 ? "mx-neg" : undefined}>{lowest ? cashAmount(lowest.closing, currency) : <UnknownValue />}</dd><dd className="mx-note">{lowest ? `left at the end of ${low ? weekText(low) : "that week"}${weeks.some((w) => w.closing === null) ? ", of the weeks that are known" : ""}` : balance ? "See What is missing" : "Needs your cash balance"}</dd></div>
          {warning.shortBy === null ? null : <div data-testid="cash-short"><dt>Short by</dt><dd className="mx-neg">{cashAmount(warning.shortBy, currency)}</dd><dd className="mx-note">{warning.state === "BELOW_ZERO" ? "to stay above zero" : "to stay above your lowest comfortable cash"}</dd></div>}
        </dl>
        {balance && balance.ageDays > OLD_DAYS ? <p className="mx-cash-old" data-testid="cash-old">This balance is {balance.ageDays} days old, so the forecast may be off. {canEdit ? <button type="button" className="mx-link-button" onClick={() => goTo(FIELD_ID.balance!)}>Enter today&apos;s balance</button> : "Ask an owner or admin to enter today's balance."}</p> : null}
      </div>
    </Card>
  );
}

function Controls({ draft, onChange, note, busy }: { draft: CashScenario; onChange: (s: CashScenario) => void; note: string; busy: boolean }) {
  const id = useId();
  const [text, setText] = useState<string | null>(null);
  const set = (adSpendChange: number) => { setText(null); onChange({ ...draft, adSpendChange }); };
  return (
    <Card title="Try a change" actions={<span className="mx-note" aria-hidden="true">{busy ? "Updating…" : ""}</span>}>
      <div className="mx-cash-controls" data-testid="cash-controls">
        <div className="mx-cash-switch">
          <button type="button" role="switch" aria-checked={draft.includeSuggested} aria-labelledby={`${id}-s`} className="mx-switch" onClick={() => onChange({ ...draft, includeSuggested: !draft.includeSuggested })}><span aria-hidden="true" /></button>
          <div id={`${id}-s`}><strong>Include suggested stock orders</strong></div>
        </div>
        <div className="mx-cash-ads" role="group" aria-labelledby={`${id}-a`}>
          <strong id={`${id}-a`}>Change ad spend by</strong>
          <input type="range" aria-label="Change ad spend, slider" aria-valuetext={changeText(draft.adSpendChange)} min={MIN_CHANGE} max={MAX_CHANGE} step={5} value={draft.adSpendChange} onChange={(e) => set(Number(e.target.value))} />
          <label className="mx-cash-box"><input type="number" aria-label="Change ad spend, percent" min={MIN_CHANGE} max={MAX_CHANGE} step={1} value={text ?? draft.adSpendChange} onChange={(e) => { setText(e.target.value); const n = readChange(e.target.value); if (n !== null) onChange({ ...draft, adSpendChange: n }); }} onBlur={() => setText(null)} aria-invalid={(text !== null && readChange(text) === null) || undefined} aria-describedby={`${id}-r`} />%</label>
          <div className="mx-segmented">{QUICK.map((q) => <button key={q} type="button" aria-pressed={draft.adSpendChange === q} aria-label={`${changeText(q)} ad spend`} onClick={() => set(q)}>{changeText(q)}</button>)}</div>
        </div>
        <p className="mx-note" id={`${id}-r`}>{text !== null && readChange(text) === null ? "Enter a whole number from -100 to 200. " : ""}{note}</p>
      </div>
    </Card>
  );
}

/* Finance > Cash forecast: the coming weeks of cash, with two choices to try, and the few things a person fills in. */
export function CashForecast({ storeId, demo, role, timeZone }: { storeId: string; demo: boolean; timeZone: string; role: string | null | undefined }) {
  const { draft, choose, applied } = useScenario();
  const { data, of, error, notThere, loading, reload, patch } = useForecast(storeId, demo, applied);
  const [version, setVersion] = useState(0);
  const [done, setDone] = useState("");
  const [said, setSaid] = useState("");
  const spoken = useRef<CashScenario | null>(null);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!data || !of) return;
    if (spoken.current && !sameScenario(spoken.current, of)) setSaid(`${scenarioText(of)}. ${stateWords(data).label}. ${data.warning.message}`);
    spoken.current = of;
  }, [data, of]);
  if (notThere) return <Card title="Cash forecast"><EmptyState title="The cash forecast is not available yet" description="It will show here after the next Metrico update. There is nothing for you to do." /></Card>;
  if (!data || !of) return error && !loading ? <Card title="Cash forecast"><EmptyState title="Could not load the cash forecast" description={error} action={<Button onClick={reload}>Try again</Button>} /></Card> : <Card title="Cash forecast"><LoadingState lines={5} /></Card>;

  const ctx: SetupCtx = { storeId, demo, canEdit: can(role, "editCosts"), timeZone };
  const mayEdit = ctx.canEdit && !demo;
  const saved = () => { if (!data.balance) { setDone("Balance saved."); top.current?.focus(); } setVersion((v) => v + 1); reload(); };
  const firstLow = isLow(data.warning.state) ? weekIndex(data.weeks, data.warning.week) : -1;
  const noBalance = data.balance === null, gaps = !noBalance && data.weeks.some((w) => w.closing === null), partUnknown = data.weeks.some((w) => w.in.total === null || w.out.total === null);
  const busy = loading || !sameScenario(draft, applied);
  return (
    <div className="mx-stack mx-cash" ref={top} tabIndex={-1} data-testid="cash-forecast" aria-busy={busy}>
      <p role="status" className="mx-visually-hidden" data-testid="cash-said">{said}</p>
      {noBalance ? (
        <Card title="Start here: enter your cash balance" money>
          <div className="mx-cash-start" data-testid="cash-start"><p>{firstMissing(data)?.text ?? "Enter the cash you have today. The forecast starts from it."}</p><BalanceForm ctx={ctx} currency={data.currency} today={data.today} onSaved={saved} /></div>
        </Card>
      ) : null}
      <p role="status" className="mx-note mx-cash-done">{done}</p>
      {error && !loading ? <p role="alert" className="mx-cash-old" data-testid="cash-stale">Could not update the forecast. {error} The figures below are still for: {scenarioText(of).toLowerCase()}. <Button onClick={reload}>Try again</Button></p> : null}
      <Summary data={data} of={of} canEdit={mayEdit} />
      <Controls draft={draft} onChange={choose} note={salesNote(data.assumptions)} busy={busy} />
      <div className="mx-cash-picture" data-busy={busy || undefined}>
        <Card title="Cash by week" money>
          {data.weeks.length === 0 ? <p className="mx-note">There are no weeks to show yet. See What is missing.</p> : <>
            {noBalance || gaps || partUnknown ? <p className="mx-note mx-cash-needs" data-testid="cash-needs">{noBalance ? "Enter your cash balance to see how much is left each week. " : gaps ? "The balance line has gaps where an amount is not known. " : ""}{partUnknown ? "A week has no bar for money in or out when part of it is not known. " : ""}See What is missing.</p> : null}
            <CashChart weeks={data.weeks} currency={data.currency} lowLevel={data.settings.lowCashLevel} firstLow={firstLow} />
          </>}
        </Card>
      </div>
      <CashSetup ctx={ctx} data={data} version={version} onBalance={saved} onSettings={(change) => { patch(change); reload(); }} />
      <Card title="What is missing">
        <div className="mx-cash-list" data-testid="cash-missing">
          {data.missing.length ? <ul>{data.missing.map((m, i) => <li key={`${m.key}-${i}`} data-key={m.key}>{m.text} <Fix item={m} canEdit={mayEdit} /></li>)}</ul> : <p className="mx-note">Nothing is missing.</p>}
        </div>
      </Card>
      {data.weeks.length ? <div className="mx-cash-picture" data-busy={busy || undefined}><Card title="Week by week" money><CashWeeks weeks={data.weeks} currency={data.currency} firstLow={firstLow} /></Card></div> : null}
      <Card title="What this is built from">
        <div className="mx-cash-list" data-testid="cash-assumptions">
          {data.courier.note ? <p>{data.courier.note}{data.courier.connected ? null : <> <Link className="mx-card-link" href="/app/integrations#bosta">Connect a courier</Link></>}</p> : null}
          {data.assumptions.length ? <ul>{data.assumptions.map((a, i) => <li key={`${a.key}-${i}`}>{a.text}</li>)}</ul> : <p className="mx-note">Nothing to note.</p>}
        </div>
      </Card>
    </div>
  );
}
