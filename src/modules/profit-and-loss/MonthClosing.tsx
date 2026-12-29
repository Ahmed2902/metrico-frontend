"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Card, UnknownValue } from "@/shared/design-system";
import { ReadError, useRead } from "@/modules/expenses/components/expense-kit";
import { monthName } from "@/modules/expenses/expenses.model";
import { can } from "@/modules/team/roles";
import { closeMonth, getMonthClosing, reopenMonth, type ClosingItem, type ClosingVersion, type MonthClosingState, type ProfitAndLoss } from "./profit-and-loss.api";
import { amount, closedDay, decimalsOf, itemView } from "./profit-and-loss.model";

const money = (n: number | null, currency: string) => (n === null ? <UnknownValue /> : `${currency} ${amount(n, decimalsOf([n]))}`);
const signed = (n: number, text: string) => (n > 0 ? `+${text}` : text);

function Items({ title, items, currency, near }: { title: string; items: ClosingItem[]; currency: string; near: string }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="mx-section-title">{title}</h3>
      <ul className="mx-pl-checklist">{items.map((item, i) => { const v = itemView(item, currency, near); return <li key={`${item.code}-${i}`} data-code={item.code}>{v.text} {v.fix ? <Link className="mx-card-link" href={v.fix.href}>{v.fix.label}</Link> : null}</li>; })}</ul>
    </div>
  );
}

function History({ rows, timezone }: { rows: ClosingVersion[]; timezone: string }) {
  if (rows.length === 0) return null;
  const by = (name: string | null) => (name ? ` by ${name}` : "");
  return (
    <div data-testid="pnl-history">
      <h3 className="mx-section-title">History</h3>
      <ul className="mx-pl-checklist">{rows.map((v) => (
        <li key={v.version} data-version={v.version}>
          <strong>Version {v.version}</strong>: closed on {closedDay(v.closedAt, timezone)}{by(v.closedBy)}{v.acceptedMissing ? ", with something missing" : ""}. Net sales {money(v.netSales.amount, v.currency)}, net profit {money(v.netProfit.amount, v.currency)}.
          {v.reopenedAt ? <span className="mx-note" style={{ display: "block" }}>Opened again on {closedDay(v.reopenedAt, timezone)}{by(v.reopenedBy)}: {v.reopenReason}</span> : null}
        </li>
      ))}</ul>
    </div>
  );
}

/** Who may press the buttons, or why they cannot be pressed here. */
function whyNot(role: string | null | undefined, demo: boolean, what: string) {
  if (demo) return "Demo data cannot be changed.";
  return can(role, "editCosts") ? null : `Only owners and admins can ${what}.`;
}
const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Try again in a moment.");

function CloseCard({ storeId, demo, role, p, state, done }: { storeId: string; demo: boolean; role: string | null | undefined; p: ProfitAndLoss; state: MonthClosingState; done: (notice?: string) => void }) {
  const [accept, setAccept] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const items = state.checklist ?? [], missing = items.filter((i) => i.needsAccept), rest = items.filter((i) => !i.needsAccept), no = whyNot(role, demo, "close a month");
  async function run() {
    setBusy(true); setError("");
    try { await closeMonth(storeId, state.month, state.fingerprint!, state.needsAccept && accept); done(); }
    catch (e) {
      // Only what was looked at is closed: whatever was refused, the list and the statement are read again.
      const code = (e as { code?: string }).code;
      setAccept(false);
      // Someone else closed it first: this card gives way to the closed one, so the words are kept above it.
      if (code === "MONTH_ALREADY_CLOSED") done("Someone else closed this month a moment ago.");
      else { done(); setError(code === "MONTH_FIGURES_CHANGED" ? "The figures changed while you were looking. Check them and close the month again." : messageOf(e)); }
    } finally { setBusy(false); }
  }
  return (
    <Card title="Close this month" money>
      <div className="mx-stack mx-pl-closing" data-testid="pnl-close">
        <p className="mx-note">Closing keeps the figures of {monthName(state.month)} as they are now, and shows what changes later. It locks nothing in Shopify, your costs or your expenses.</p>
        {missing.length === 0 ? <p className="mx-note">Nothing is missing.</p> : <Items title="What is missing" items={missing} currency={p.currency} near={p.range.to} />}
        <Items title="Only to know" items={rest} currency={p.currency} near={p.range.to} />
        <dl className="mx-pl-totals">
          <div><dt>Net sales, as it will be closed</dt><dd>{money(state.netSales?.amount ?? null, p.currency)}</dd></div>
          <div><dt>Net profit, as it will be closed</dt><dd>{money(state.netProfit?.amount ?? null, p.currency)}</dd></div>
        </dl>
        {state.needsAccept && !no ? <label className="mx-pl-accept"><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} /> Close it anyway. What is missing stays Unknown.</label> : null}
        {error ? <p role="alert" className="mx-note" data-testid="pnl-close-error">{error}</p> : null}
        <div className="mx-row">
          <Button variant="primary" disabled={Boolean(no) || busy || (state.needsAccept && !accept)} onClick={() => void run()}>{busy ? "Closing…" : "Close this month"}</Button>
          {no ? <span className="mx-note">{no}</span> : null}
        </div>
        <History rows={state.history} timezone={p.timezone} />
      </div>
    </Card>
  );
}

function ClosedCard({ storeId, demo, role, p, state, asNow, setAsNow, done }: { storeId: string; demo: boolean; role: string | null | undefined; p: ProfitAndLoss; state: MonthClosingState; asNow: boolean; setAsNow: (v: boolean) => void; done: (notice?: string) => void }) {
  const [asking, setAsking] = useState(false), [reason, setReason] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const now = state.history.find((v) => v.reopenedAt === null), closing = p.closing, no = whyNot(role, demo, "open a month again");
  const changes = closing?.changes ?? [], decimals = decimalsOf(changes.flatMap((c) => [c.closed, c.now, c.difference])), text = (n: number | null) => (n === null ? <UnknownValue /> : amount(n, decimals));
  async function run() {
    setBusy(true); setError("");
    try { await reopenMonth(storeId, state.month, reason.trim()); done(); }
    catch (e) {
      if ((e as { code?: string }).code === "MONTH_NOT_CLOSED") done("Someone else opened this month again a moment ago.");
      else setError(messageOf(e));
    }
    finally { setBusy(false); }
  }
  return (
    <Card title={`${monthName(state.month)} is closed`} money>
      <div className="mx-stack mx-pl-closing" data-testid="pnl-closed">
        {now ? <p>Closed on {closedDay(now.closedAt, p.timezone)}{now.closedBy ? ` by ${now.closedBy}` : ""}, version {now.version}.{now.acceptedMissing ? " It was closed with something missing." : ""}</p> : null}
        <div className="mx-segmented" role="group" aria-label="Figures shown"><button type="button" aria-pressed={!asNow} onClick={() => setAsNow(false)}>As closed</button><button type="button" aria-pressed={asNow} onClick={() => setAsNow(true)}>As they are now</button></div>
        {closing ? (
          <div data-testid="pnl-changes">
            <h3 className="mx-section-title">Changed since closing</h3>
            {closing.rulesChanged ? <p className="mx-note">The month was closed with different rules from today&apos;s, so part of a difference can come from the rules.</p> : null}
            {changes.length === 0 ? <p className="mx-note">Nothing has changed since it was closed.</p> : (
              <div className="mx-table-wrap">
                <table role="table" className="mx-table mx-table-compact mx-table-blocks mx-pl-changes">
                  <caption className="mx-visually-hidden">Lines that are different now, in {p.currency}</caption>
                  <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Line</th><th role="columnheader" scope="col" data-align="end">Closed</th><th role="columnheader" scope="col" data-align="end">Now</th><th role="columnheader" scope="col" data-align="end">Difference</th></tr></thead>
                  <tbody role="rowgroup">{changes.map((c) => <tr role="row" key={c.key} data-change={c.key}><th role="rowheader" scope="row">{c.label}</th><td role="cell" data-label="Closed" data-align="end">{text(c.closed)}</td><td role="cell" data-label="Now" data-align="end">{text(c.now)}</td><td role="cell" data-label="Difference" data-align="end">{c.difference === null ? <UnknownValue /> : signed(c.difference, amount(c.difference, decimals))}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
        {error ? <p role="alert" className="mx-note">{error}</p> : null}
        {asking && !no ? (
          <form className="mx-stack" onSubmit={(e) => { e.preventDefault(); void run(); }}>
            <label className="mx-filter-field mx-pl-reason"><span>Why is it opened again?</span><input aria-label="Why is it opened again?" value={reason} maxLength={300} required autoFocus onChange={(e) => setReason(e.target.value)} /></label>
            <p className="mx-note">The closed figures stay in the history. Close the month again to keep new ones.</p>
            <div className="mx-row"><Button type="submit" variant="primary" disabled={busy || !reason.trim()}>{busy ? "Opening…" : "Open the month"}</Button><Button variant="ghost" onClick={() => setAsking(false)}>Cancel</Button></div>
          </form>
        ) : <div className="mx-row"><Button disabled={Boolean(no)} onClick={() => setAsking(true)}>Open again</Button>{no ? <span className="mx-note">{no}</span> : null}</div>}
        <History rows={state.history} timezone={p.timezone} />
      </div>
    </Card>
  );
}

/** The closing of one month. Nothing where the server has no month closing. `place`: a closed month says so above its figures; an open one is closed under them. */
export function useMonthClosing(storeId: string, month: string | null, demo: boolean, version: number) {
  return useRead(async () => (month ? getMonthClosing(storeId, month, demo) : null), `${storeId}:${month ?? ""}`, version);
}

export function MonthClosing({ storeId, demo, role, p, read, place, asNow, setAsNow, done }: { storeId: string; demo: boolean; role: string | null | undefined; p: ProfitAndLoss; read: ReturnType<typeof useMonthClosing>; place: "above" | "below"; asNow: boolean; setAsNow: (v: boolean) => void; done: (notice?: string) => void }) {
  if (read.status === 404) return null;
  if (read.error && !read.data) return place === "below" ? <ReadError what="the closing of this month" error={read.error} retry={read.reload} /> : null;
  const state = read.data;
  if (!state || state.month !== p.month) return null;
  if (state.status === "CLOSED") return place === "above" ? <ClosedCard key={state.month} storeId={storeId} demo={demo} role={role} p={p} state={state} asNow={asNow} setAsNow={setAsNow} done={done} /> : null;
  if (place === "above") return null;
  // The notes of the page say when an open month can be closed.
  if (state.status === "NOT_OVER") return null;
  return <CloseCard key={state.month} storeId={storeId} demo={demo} role={role} p={p} state={state} done={done} />;
}
