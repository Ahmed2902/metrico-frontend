"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { Button, Card, EmptyState, LoadingState, UnknownValue } from "@/shared/design-system";
import { PageControls, PageNotes, ReportPage } from "@/shared/design-system/kit";
import { Drawer } from "@/shared/design-system/Interactive";
import { can } from "@/modules/team/roles";
import { ReadError, useRead } from "@/modules/expenses/components/expense-kit";
import { MonthPicker } from "@/modules/expenses/components/MonthPicker";
import { isMonth, monthName } from "@/modules/expenses/expenses.model";
import { isRateLimited, saveFile } from "@/modules/exports/exports.api";
import { RATE_LIMIT_TEXT } from "@/modules/exports/exports.model";
import { exportProfitAndLoss, getLineDetail, getPnlMonths, getProfitAndLoss, type PnlLine } from "./profit-and-loss.api";
import { amount, byText, closedDay, decimalsOf, FROM_ORDERS, ordersText, rangeText, rowLabel } from "./profit-and-loss.model";
import { Result, Statement, ToFix } from "./Statement";
import { PendingOrders, RevenueNote } from "./RevenueNote";
import { OverTime } from "./OverTime";
import { MonthOrders } from "./MonthOrders";
import { MonthClosing, useMonthClosing } from "./MonthClosing";
import "@/modules/expenses/components/expenses.css";
import "./profit-and-loss.css";

function Detail({ storeId, line, month, demo, near }: { storeId: string; line: PnlLine; month: string; demo: boolean; near: string }) {
  const read = useRead(() => getLineDetail(storeId, line.key, month, demo), `${storeId}:${month}:${line.key}`, 0), d = read.data;
  if (read.error) return <ReadError what="this line" error={read.error} retry={read.reload} />;
  if (!d) return <LoadingState lines={5} compact />;
  const open = d.openTotal ?? d.open?.length ?? 0;
  const returns = open > 0 ? <p className="mx-note" data-testid="pnl-open-returns">{open.toLocaleString("en-US")} returned {open === 1 ? "order has" : "orders have"} no answer yet. <Link className="mx-card-link" href={`/app/finance?tab=expenses&view=settings&part=returns&month=${month}`}>Check these returns</Link></p> : null;
  // No rows and no total: the server could not work it out (more orders than one read allows). That is not an empty month.
  if (d.rows.length === 0) return <div className="mx-stack">{d.total === null ? <p className="mx-note">What this line is made of is not known for {monthName(month)}.</p> : <p className="mx-note">Nothing in {monthName(month)}.</p>}{returns}</div>;
  const decimals = decimalsOf([d.total, ...d.rows.map((r) => r.amount)]), text = (n: number | null) => (n === null ? <UnknownValue /> : amount(n, decimals)), days = d.rows.some((r) => r.days !== undefined);
  return (
    <div className="mx-stack">
      <p className="mx-note">{monthName(month)}, in {d.currency}</p>
      {d.closed ? <p className="mx-note" data-testid="pnl-detail-closed">When the month was closed this line was {d.closed.amount === null ? <UnknownValue /> : amount(d.closed.amount, decimalsOf([d.closed.amount]))}. The rows are as they are now.</p> : null}
      {returns}
      <table className="mx-table mx-table-compact mx-pl-detail" data-testid="pnl-detail">
        <thead><tr><th scope="col">{byText(d.by)}</th>{days ? <th scope="col" data-align="end">Days</th> : null}<th scope="col" data-align="end">Amount</th></tr></thead>
        <tbody>{d.rows.map((r) => <tr key={r.id}><th scope="row">{rowLabel(r.label, near)}</th>{days ? <td data-align="end">{r.days ?? "—"}</td> : null}<td data-align="end">{text(r.amount)}</td></tr>)}</tbody>
        <tfoot><tr><th scope="row" colSpan={days ? 2 : 1}>{line.label}</th><td data-align="end">{text(d.total)}</td></tr></tfoot>
      </table>
    </div>
  );
}

function Csv({ storeId, month }: { storeId: string; month: string }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function run() {
    setBusy(true); setError("");
    try { saveFile(await exportProfitAndLoss(storeId, month), `profit-and-loss-${month}.csv`); }
    catch (e) { setError(isRateLimited(e) ? RATE_LIMIT_TEXT : e instanceof Error ? e.message : "Could not export. Try again in a moment."); }
    finally { setBusy(false); }
  }
  return <>{error ? <span role="alert" className="mx-note">{error}</span> : null}<Button disabled={busy} onClick={() => void run()}>{busy ? "Exporting…" : "Export CSV"}</Button></>;
}

const VIEWS = [["statement", "Statement"], ["months", "Over time"], ["orders", "Orders"]] as const;
type View = (typeof VIEWS)[number][0];
/** The address holds the view and the month, so a view can be linked and reloaded. */
function remember(key: "view" | "month", value: string | null) {
  const q = new URLSearchParams(window.location.search);
  if (value === null) q.delete(key); else q.set(key, value);
  try { window.history.replaceState(null, "", `${window.location.pathname}?${q}`); } catch { /* the address keeps the last value it took */ }
}

/* Finance > Profit and loss: one month from gross sales to net profit, beside the month before; the months side by side; and the orders of a month. */
export function ProfitAndLossScreen({ storeId, storeName, demo, role }: { storeId: string; storeName: string | null | undefined; demo: boolean; role: string | null | undefined }) {
  const params = useSearchParams(), asked = params.get("month"), askedView = params.get("view");
  const [wanted, setView] = useState<View>(VIEWS.some(([id]) => id === askedView) ? (askedView as View) : "statement");
  const [month, setMonth] = useState<string | null>(isMonth(asked) ? asked : null);
  const [line, setLine] = useState<PnlLine | null>(null);
  const [limits, setLimits] = useState<{ first: string | null; last: string | null }>({ first: null, last: null });
  // Raised when a month is closed or opened again: everything that was read is read once more.
  const [version, setVersion] = useState(0), [nowMonth, setNowMonth] = useState<string | null>(null);
  const read = useRead(async () => { const answer = await getProfitAndLoss(storeId, month, demo); setLimits({ first: answer.firstMonth, last: answer.currentMonth }); return answer; }, `${storeId}:${month ?? "now"}`, version);
  const close = useCallback(() => setLine(null), []);
  const p = read.data, shown = month ?? p?.month ?? null;
  const closing = useMonthClosing(storeId, p?.month ?? null, demo, version);
  // A closed month can also be looked at as it is now. The choice is for that month only.
  const asNow = Boolean(p && nowMonth === p.month && closing.data?.status === "CLOSED");
  const live = useRead(async () => (asNow ? getProfitAndLoss(storeId, p!.month, demo, true) : null), `${storeId}:${asNow ? p!.month : ""}`, version);
  const statement = asNow ? live.data : p;
  // What another person did meanwhile, said above the month it was done to.
  const [notice, setNotice] = useState<{ month: string; text: string } | null>(null);
  const changed = (text?: string) => { setNotice(text && p ? { month: p.month, text } : null); setNowMonth(null); setVersion((v) => v + 1); };
  const closingProps = { storeId, demo, role, read: closing, asNow, setAsNow: (v: boolean) => setNowMonth(v && p ? p.month : null), done: changed };
  const choose = (m: string | null) => {
    const next = m === limits.last ? null : m;
    setMonth(next);
    remember("month", next);
  };
  // A server without the two other views answers 404 for them; then only the statement is here.
  const probe = useRead(async () => (limits.last ? getPnlMonths(storeId, limits.last, demo) : null), `${storeId}:${limits.last ?? ""}`, 0);
  const has = probe.status !== 404 && Boolean(probe.data || probe.error), settled = probe.status === 404 || has;
  const view: View = has ? wanted : "statement";
  const look = (v: View) => { setView(v); setLine(null); remember("view", v === "statement" ? null : v); };
  const views = has ? <div className="mx-segmented" role="group" aria-label="View">{VIEWS.map(([id, label]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => look(id)}>{label}</button>)}</div> : null;
  return (
    <ReportPage testId="profit-and-loss" busy={read.loading} className="mx-exp mx-pl">
      {view === "months" && limits.last ? <OverTime views={views} storeId={storeId} demo={demo} current={limits.last} openMonth={(m) => { choose(m); look("statement"); }} />
        : view === "orders" && limits.last && shown ? <MonthOrders views={views} storeId={storeId} demo={demo} month={shown} first={limits.first} current={limits.last} canExport={can(role, "exportData")} choose={choose} />
        // Opened on another view: wait to know whether it is there before showing the statement in its place.
        : wanted !== "statement" && !settled && !read.error ? <Card title="Profit and loss"><LoadingState lines={8} /></Card> : (<>
      <PageControls actions={p ? <>{can(role, "exportData") && !demo ? <Csv storeId={storeId} month={p.month} /> : null}<Button onClick={() => window.print()}>Print</Button></> : null}>
        {views}
        {shown ? <MonthPicker month={shown} current={limits.last} first={limits.first} last={limits.last} choose={choose} /> : null}
      </PageControls>
      {read.code === "PROFIT_AND_LOSS_BAD_MONTH" ? <EmptyState title="There is no statement for this month" description="It is before your first order, or it has not started yet." action={<Button onClick={() => choose(null)}>Show this month</Button>} />
        : read.error ? <ReadError what="your profit and loss" error={read.error} retry={read.reload} /> : null}
      {!p ? (read.error ? null : <Card title="Profit and loss"><LoadingState lines={8} /></Card>) : (
        <>
          <p className="mx-pl-paper">{storeName ? `${storeName}: ` : ""}profit and loss, {rangeText(p.range)}{p.closing && !asNow ? `, closed on ${closedDay(p.closing.closedAt, p.timezone)}` : ""}</p>
          {notice && notice.month === p.month ? <p className="mx-note" role="status" data-testid="pnl-closing-notice">{notice.text}</p> : null}
          <MonthClosing {...closingProps} p={p} place="above" />
          {asNow && live.error ? <ReadError what="the figures of now" error={live.error} retry={live.reload} /> : null}
          {!statement ? (asNow && live.error ? null : <Card title="Profit and loss"><LoadingState lines={8} /></Card>) : (<>
          <Result p={statement} />
          <PendingOrders revenue={statement.revenue} currency={statement.currency} />
          <ToFix p={statement} />
          <Card title={statement.complete ? monthName(statement.month) : `${monthName(statement.month)}, so far`} padded={false} money actions={has ? <Button variant="ghost" onClick={() => look("orders")}>See the orders of {monthName(p.month)}</Button> : null}>
            <div className="mx-table-wrap mx-pl-wrap"><Statement p={statement} open={setLine} /></div>
          </Card>
          </>)}
          <MonthClosing {...closingProps} p={p} place="below" />
          <PageNotes testId="pnl-notes">
            {closing.data?.status === "NOT_OVER" && closing.data.month === p.month ? <p className="mx-note" data-testid="pnl-not-over">{monthName(p.month)} can be closed once it is over.</p> : null}
            {statement?.comparison === "RULES_CHANGED" ? <p className="mx-note">The two months were worked out with different rules, so no change between them is shown.</p> : null}
            {statement?.previousClosed ? <p className="mx-note">The month before is closed, and its column shows the figures it was closed with.</p> : null}
            {p.complete ? null : <p className="mx-note">This month is not over. It counts {rangeText(p.range)}, and today is only part of a day. It stands beside the same days of the month before.</p>}
            {p.complete ? null : <p className="mx-note">Expenses here count the days up to today, as the costs in Costs and expenses do. The bills there are of the whole month.</p>}
            <p className="mx-note">{p.revenue.basis === "DELIVERED" ? "A refund lowers the day its sale was counted." : "A sale counts on the day the order was placed, and a refund lowers that same day."} So a month that is over can still change when you refund one of its orders.</p>
            <RevenueNote revenue={p.revenue} />
            <p className="mx-note">{ordersText(p.orders)}</p>
          </PageNotes>
        </>
      )}
      </>)}
      <Drawer open={line !== null} onClose={close} title={line?.label ?? ""}>
        {line && p ? <div className="mx-exp"><Detail key={line.key} storeId={storeId} line={line} month={p.month} demo={demo} near={p.range.to} />{has && FROM_ORDERS.has(line.key) ? <Button variant="ghost" onClick={() => look("orders")}>See these orders</Button> : null}</div> : null}
      </Drawer>
    </ReportPage>
  );
}
