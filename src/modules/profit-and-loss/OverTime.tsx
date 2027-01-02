"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MonthPairCard, ReportPage } from "@/shared/design-system/kit";
import { pendingLine } from "@/modules/money/money-basis.model";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { Card, LoadingState, UnknownValue } from "@/shared/design-system";
import { ReadError, useRead } from "@/modules/expenses/components/expense-kit";
import { addMonths, monthName } from "@/modules/expenses/expenses.model";
import { getPnlMonths, type MonthCell, type PnlLine, type PnlMonths } from "./profit-and-loss.api";
import { amount, categoryAbove, decimalsOf, sectionsOf, shareText, shortMonth, countedText } from "./profit-and-loss.model";

const PERIODS = [["3", "3 months"], ["6", "6 months"], ["12", "12 months"], ["year", "This year"]] as const;
type Period = (typeof PERIODS)[number][0];
const fromOf = (period: Period, current: string) => (period === "year" ? `${current.slice(0, 4)}-01` : addMonths(current, 1 - Number(period)));

function Picture({ d }: { d: PnlMonths }) {
  const cells = (key: string) => d.lines.find((l) => l.key === key)?.cells ?? [], sales = cells("netSales"), profit = cells("netProfit");
  // A month that is not fully known is drawn with its known part when the server sends it.
  const drawn = (c?: MonthCell) => c?.amount ?? c?.knownAmount ?? null, part = (c?: MonthCell) => !!c && c.amount === null && c.knownAmount != null;
  return <MonthPairCard title="Net sales and net profit, by month" testId="pnl-chart" labelA="Net sales" labelB="Net profit" colorB="var(--mx-chart-3)" format={(n) => exactAmount(n, d.currency)} points={d.months.map((m, i) => ({ key: m.month, label: shortMonth(m.month), a: drawn(sales[i]), b: drawn(profit[i]), atLeast: { a: part(sales[i]), b: part(profit[i]) } }))} />;
}

/* Months side by side: the statement's own lines, one column per month and the total. Every figure is the server's. */
export function OverTime({ views, storeId, demo, current, openMonth }: { /** The views of the page, beside the choices of this one. */ views: ReactNode; storeId: string; demo: boolean; current: string; openMonth: (m: string) => void }) {
  const [period, setPeriod] = useState<Period>("6"), [share, setShare] = useState(false);
  const read = useRead(() => getPnlMonths(storeId, fromOf(period, current), demo), storeId, period), d = read.data;
  const wrap = useRef<HTMLDivElement>(null);
  // Where the months do not all fit, the newest ones and the total are what is looked at first.
  useEffect(() => { const el = wrap.current; if (el) el.scrollLeft = el.scrollWidth; }, [d, share]);

  const decimals = d ? decimalsOf(d.lines.flatMap((l) => [...l.cells.map((c) => c.amount), l.total.amount])) : 0;
  const waiting = d?.months.filter((m) => m.pending && m.pending.orders > 0) ?? [];
  const netSales = d?.lines.find((l) => l.key === "netSales");
  const cell = (c: MonthCell, base: MonthCell | undefined) => (c.amount === null ? null : !share ? amount(c.amount, decimals) : c.shareOfNetSales !== null ? shareText(c.shareOfNetSales) : base && base.amount === null ? null : "—");
  return (
    <ReportPage testId="pnl-months" controls={<>
        {views}
        <div className="mx-segmented" role="group" aria-label="Months shown">{PERIODS.map(([id, label]) => <button key={id} type="button" aria-pressed={period === id} onClick={() => setPeriod(id)}>{label}</button>)}</div>
        <div className="mx-segmented" role="group" aria-label="Figures as"><button type="button" aria-pressed={!share} onClick={() => setShare(false)}>Amounts</button><button type="button" aria-pressed={share} onClick={() => setShare(true)}>% of net sales</button></div>
      </>}>
      {d ? <Picture d={d} /> : null}
      {read.error ? <ReadError what="the months" error={read.error} retry={read.reload} /> : null}
      {!d ? (read.error ? null : <Card title="Over time"><LoadingState lines={8} /></Card>) : (
        <Card title={share ? "Share of net sales" : `Over time, in ${d.currency}`} padded={false} money>
          <div className="mx-table-wrap mx-pl-grid-wrap" ref={wrap}>
            <table className="mx-table mx-pl-grid" data-testid="pnl-months-table">
              <caption className="mx-visually-hidden">Profit and loss month by month{share ? ", as a share of net sales" : `, in ${d.currency}`}</caption>
              <thead><tr><th scope="col">Line</th>{d.months.map((m) => <th key={m.month} scope="col" data-align="end">{shortMonth(m.month)}{m.complete ? null : <span className="mx-note">so far</span>}{m.closed ? <span className="mx-note">closed</span> : null}</th>)}<th scope="col" data-align="end">Total</th></tr></thead>
              {sectionsOf(d.lines as unknown as PnlLine[]).map((s, i) => {
                const lines = d.lines.filter((l) => s.lines.some((x) => x.key === l.key));
                return (
                  <tbody key={`${s.id}-${i}`}>
                    {s.title && lines.some((l) => l.kind !== "TOTAL") ? <tr className="mx-pl-section"><th scope="rowgroup" colSpan={d.months.length + 2}><span>{s.title}{s.id === "outside" ? ", not counted in net profit" : ""}</span></th></tr> : null}
                    {lines.map((l, n) => {
                      const group = categoryAbove(s.lines, n);
                      return [
                        group ? <tr key={`c-${l.key}`} className="mx-pl-category"><th colSpan={d.months.length + 2}><span>{group}</span></th></tr> : null,
                        <tr key={l.key} data-line={l.key} data-kind={l.kind}>
                          <th scope="row">{l.sign === 0 ? "" : l.sign === 1 ? "+ " : "− "}{l.label}</th>
                          {l.cells.map((c, m) => {
                            const month = d.months[m]!.month, text = cell(c, netSales?.cells[m]);
                            return <td key={month} data-align="end" data-below={c.amount !== null && c.amount < 0 ? "" : undefined}>{text ?? <button type="button" className="mx-link-button" aria-label={`${l.label} is Unknown. Open ${monthName(month)}`} onClick={() => openMonth(month)}>Unknown</button>}</td>;
                          })}
                          <td data-align="end" data-col="total" data-below={l.total.amount !== null && l.total.amount < 0 ? "" : undefined}>{cell(l.total, netSales?.total) ?? <UnknownValue />}</td>
                        </tr>,
                      ];
                    })}
                  </tbody>
                );
              })}
            </table>
          </div>
          <p className="mx-note mx-sheet-note">A total is Unknown when one of its months is. Open an Unknown month to see what it is missing.{countedText(d.revenue)}{d.months.some((m) => m.closed) ? " A closed month shows the figures it was closed with." : ""}{d.rulesDiffer ? " The months were not all worked out with the same rules." : ""}</p>
          {waiting.length ? <ul className="mx-plain mx-note mx-sheet-note mx-sheet-end" data-testid="pnl-months-pending" aria-label="Orders on their way">{waiting.map((m) => <li key={m.month}><strong>{shortMonth(m.month)}, pending:</strong> {pendingLine(m.pending!, (n) => exactAmount(n, d.currency))!.text}</li>)}</ul> : null}
        </Card>
      )}
    </ReportPage>
  );
}
