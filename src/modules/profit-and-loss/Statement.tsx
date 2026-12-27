"use client";

import Link from "next/link";
import { FigureCard, KpiRow } from "@/shared/design-system/kit";
import { amount, amountText, categoryAbove, changeOf, missingView, missingWords, noteTexts, previousText, rangeText, sectionsOf, statementDecimals } from "./profit-and-loss.model";
import type { PnlLine, ProfitAndLoss } from "./profit-and-loss.api";

/* The statement itself, shown by the page and by a saved report, so both read the same. */
const SIGN = { "1": ["+", "plus "], "-1": ["−", "minus "], "0": ["", ""] } as const;

function Line({ line, p, decimals, open, links }: { line: PnlLine; p: ProfitAndLoss; decimals: number; open?: (l: PnlLine) => void; links: boolean }) {
  const change = changeOf(line, decimals), total = line.kind === "TOTAL", [mark, spoken] = SIGN[`${line.sign}`];
  const missing = line.missing.map(missingView), notes = noteTexts(line, p.currency, p.range.to);
  return (
    <tr role="row" data-line={line.key} data-kind={line.kind} data-state={line.state}>
      <th role="rowheader" scope="row">
        <span className="mx-pl-name"><span className="mx-pl-sign" aria-hidden="true">{mark}</span><span className="mx-visually-hidden">{spoken}</span>
          {line.hasDetail && open ? <button type="button" className="mx-link-button" onClick={() => open(line)}>{line.label}</button> : line.label}</span>
        {total && line.amount === null && line.missing.length ? <span className="mx-note mx-pl-why">{missingWords(line.missing)}</span> : null}
        {total ? null : missing.map((m) => <span key={m.id} className="mx-note mx-pl-why">{m.text} {links && m.fix ? <Link className="mx-card-link" href={m.fix.href}>{m.fix.label}</Link> : null}</span>)}
        {notes.map((n) => <span key={n} className="mx-note mx-pl-why">{n}</span>)}
      </th>
      <td role="cell" data-col="now" data-align="end" data-below={line.amount !== null && line.amount < 0 ? "" : undefined}>{amountText(line, decimals)}</td>
      <td role="cell" data-col="before" data-month={rangeText(p.previousRange)} data-align="end">{previousText(line, decimals)}</td>
      <td role="cell" data-col="change" data-align="end" data-tone={change?.tone}>{change ? <><span>{change.text}</span>{change.percent ? <span className="mx-pl-percent">{change.percent}</span> : null}</> : <><span aria-hidden="true">—</span><span className="mx-visually-hidden">Not known</span></>}</td>
    </tr>
  );
}

export function Statement({ p, open, links = true }: { p: ProfitAndLoss; /** Without it no line opens: a saved report. */ open?: (l: PnlLine) => void; links?: boolean }) {
  const decimals = statementDecimals(p.lines), now = rangeText(p.range), before = rangeText(p.previousRange);
  return (
    // The roles keep it a table on a phone, where each row is laid out as a small block.
    <table role="table" className="mx-table mx-pl-table" data-testid="pnl-table">
      <caption className="mx-visually-hidden">Profit and loss for {now}, in {p.currency}, beside {before}</caption>
      <thead role="rowgroup"><tr role="row">
        <th role="columnheader" scope="col">{p.currency}</th>
        <th role="columnheader" scope="col" data-col="now" data-align="end">{now}</th>
        <th role="columnheader" scope="col" data-col="before" data-align="end">{before}</th>
        <th role="columnheader" scope="col" data-col="change" data-align="end">Change</th>
      </tr></thead>
      {sectionsOf(p.lines).map((s, i) => (
        <tbody role="rowgroup" key={`${s.id}-${i}`} data-section={s.id}>
          {s.title && s.lines.some((l) => l.kind !== "TOTAL") ? <tr role="row" className="mx-pl-section"><th role="rowheader" scope="rowgroup" colSpan={4}>{s.title}{s.id === "outside" ? <span className="mx-note">Not counted in net profit.</span> : null}</th></tr> : null}
          {s.lines.map((l, n) => {
            const group = categoryAbove(s.lines, n);
            return [group ? <tr role="row" key={`c-${l.key}`} className="mx-pl-category"><th role="rowheader" colSpan={4}>{group}</th></tr> : null, <Line key={l.key} line={l} p={p} decimals={decimals} open={open} links={links} />];
          })}
        </tbody>
      ))}
    </table>
  );
}

/** The result first: a reader should not have to reach the last row for it. */
export function Result({ p }: { p: ProfitAndLoss }) {
  const decimals = statementDecimals(p.lines), before = rangeText(p.previousRange);
  return (
    <KpiRow>
      {([["netSales", "money"], ["grossProfit", "bag"], ["netProfit", "wallet"]] as const).map(([key, icon]) => {
        const l = p.lines.find((x) => x.key === key);
        if (!l) return null;
        const c = changeOf(l, decimals);
        return (
          <FigureCard key={key} id={`pnl-${key}`} icon={icon} label={l.label} value={l.amount === null ? "Unknown" : `${p.currency} ${amount(l.amount, decimals)}`} below={l.amount !== null && l.amount < 0}
            change={l.amount !== null && c?.percent ? { text: c.percent, tone: c.tone === "same" ? "flat" : c.tone } : null}
            notes={[l.amount === null ? missingWords(l.missing) : c ? `${c.text} ${c.text === "No change" ? "from" : "against"} ${before}` : l.previousState === "NONE" ? "No earlier month to compare with" : `${before} is not fully known`, ...noteTexts(l, p.currency, p.range.to)]} />
        );
      })}
    </KpiRow>
  );
}

/** Everything net profit waits for, once each, with where to fix it. */
export function ToFix({ p, links = true }: { p: ProfitAndLoss; links?: boolean }) {
  const net = p.lines.find((l) => l.key === "netProfit");
  if (!net || net.amount !== null || net.missing.length === 0) return null;
  return (
    <section className="mx-pl-fix" aria-labelledby="pnl-fix" data-testid="pnl-missing">
      <h3 id="pnl-fix">Net profit is not known yet</h3>
      <ul>{net.missing.map(missingView).map((m) => <li key={m.id}>{m.text} {links && m.fix ? <Link className="mx-card-link" href={m.fix.href}>{m.fix.label}</Link> : null}</li>)}</ul>
    </section>
  );
}
