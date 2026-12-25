"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { Drawer } from "@/shared/design-system/Interactive";
import { can } from "@/modules/team/roles";
import { ReadError, useRead } from "@/modules/expenses/components/expense-kit";
import { MonthPicker } from "@/modules/expenses/components/MonthPicker";
import { isMonth, monthName } from "@/modules/expenses/expenses.model";
import { isRateLimited, saveFile } from "@/modules/exports/exports.api";
import { RATE_LIMIT_TEXT } from "@/modules/exports/exports.model";
import { exportProfitAndLoss, getLineDetail, getProfitAndLoss, type PnlLine } from "./profit-and-loss.api";
import { amount, byText, decimalsOf, ordersText, rangeText, rowLabel } from "./profit-and-loss.model";
import { Result, Statement, ToFix } from "./Statement";
import "@/modules/expenses/components/expenses.css";
import "./profit-and-loss.css";

function Detail({ storeId, line, month, demo, near }: { storeId: string; line: PnlLine; month: string; demo: boolean; near: string }) {
  const read = useRead(() => getLineDetail(storeId, line.key, month, demo), `${storeId}:${month}:${line.key}`, 0), d = read.data;
  if (read.error) return <ReadError what="this line" error={read.error} retry={read.reload} />;
  if (!d) return <LoadingState lines={5} compact />;
  const open = d.openTotal ?? d.open?.length ?? 0;
  const returns = open > 0 ? <p className="mx-note" data-testid="pnl-open-returns">{open.toLocaleString("en-US")} returned {open === 1 ? "order has" : "orders have"} no answer yet. <Link className="mx-card-link" href={`/app/finance?tab=returns&month=${month}`}>Check these returns</Link></p> : null;
  // No rows and no total: the server could not work it out (more orders than one read allows). That is not an empty month.
  if (d.rows.length === 0) return <div className="mx-stack">{d.total === null ? <p className="mx-note">What this line is made of is not known for {monthName(month)}.</p> : <p className="mx-note">Nothing in {monthName(month)}.</p>}{returns}</div>;
  const decimals = decimalsOf([d.total, ...d.rows.map((r) => r.amount)]), text = (n: number | null) => (n === null ? "Unknown" : amount(n, decimals)), days = d.rows.some((r) => r.days !== undefined);
  return (
    <div className="mx-stack">
      <p className="mx-note">{monthName(month)}, in {d.currency}</p>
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

/* Finance > Profit and loss: one month from gross sales to net profit, beside the month before. */
export function ProfitAndLossScreen({ storeId, storeName, demo, role }: { storeId: string; storeName: string | null | undefined; demo: boolean; role: string | null | undefined }) {
  const asked = useSearchParams().get("month");
  const [month, setMonth] = useState<string | null>(isMonth(asked) ? asked : null);
  const [line, setLine] = useState<PnlLine | null>(null);
  const [limits, setLimits] = useState<{ first: string | null; last: string | null }>({ first: null, last: null });
  const read = useRead(async () => { const answer = await getProfitAndLoss(storeId, month, demo); setLimits({ first: answer.firstMonth, last: answer.currentMonth }); return answer; }, `${storeId}:${month ?? "now"}`, 0);
  const close = useCallback(() => setLine(null), []);
  const p = read.data, shown = month ?? p?.month ?? null;
  const choose = (m: string | null) => {
    const next = m === limits.last ? null : m, q = new URLSearchParams(window.location.search);
    setMonth(next);
    if (next === null) q.delete("month"); else q.set("month", next);
    try { window.history.replaceState(null, "", `${window.location.pathname}?${q}`); } catch { /* the address keeps the last month it took */ }
  };
  return (
    <div className="mx-stack mx-exp mx-pl" data-testid="profit-and-loss" aria-busy={read.loading}>
      <div className="mx-exp-top mx-pl-controls">
        {shown ? <MonthPicker month={shown} current={limits.last} first={limits.first} last={limits.last} choose={choose} /> : <span />}
        {p ? <div className="mx-row">{can(role, "exportData") && !demo ? <Csv storeId={storeId} month={p.month} /> : null}<Button onClick={() => window.print()}>Print</Button></div> : null}
      </div>
      {read.code === "PROFIT_AND_LOSS_BAD_MONTH" ? <EmptyState title="There is no statement for this month" description="It is before your first order, or it has not started yet." action={<Button onClick={() => choose(null)}>Show this month</Button>} />
        : read.error ? <ReadError what="your profit and loss" error={read.error} retry={read.reload} /> : null}
      {!p ? (read.error ? null : <Card title="Profit and loss"><LoadingState lines={8} /></Card>) : (
        <>
          <p className="mx-pl-paper">{storeName ? `${storeName}: ` : ""}profit and loss, {rangeText(p.range)}</p>
          <Result p={p} />
          <ToFix p={p} />
          <Card title={p.complete ? monthName(p.month) : `${monthName(p.month)}, so far`} money>
            <div className="mx-table-wrap mx-pl-wrap"><Statement p={p} open={setLine} /></div>
          </Card>
          <div className="mx-pl-notes" data-testid="pnl-notes">
            {p.complete ? null : <p className="mx-note">This month is not over. It counts {rangeText(p.range)}, and today is only part of a day. It stands beside the same days of the month before.</p>}
            {p.complete ? null : <p className="mx-note">Expenses here count the days up to today. The Expenses page shows the cost of the whole month, so the two are the same once the month is over.</p>}
            <p className="mx-note">A sale counts on the day the order was placed, and a refund lowers that same day. So a month that is over can still change when you refund one of its orders.</p>
            {p.revenue.assumed && p.revenue.note ? <p className="mx-note">{p.revenue.note}</p> : null}
            <p className="mx-note">{ordersText(p.orders)}</p>
          </div>
        </>
      )}
      <Drawer open={line !== null} onClose={close} title={line?.label ?? ""}>
        {line && p ? <div className="mx-exp"><Detail key={line.key} storeId={storeId} line={line} month={p.month} demo={demo} near={p.range.to} /></div> : null}
      </Drawer>
    </div>
  );
}
