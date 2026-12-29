"use client";

import { Badge, UnknownValue } from "@/shared/design-system";
import type { CashWeek, ExpensePayment, StockPayment } from "../cash-forecast.api";
import { cashAmount, day, paymentLabel, plainAmount, weekText } from "../cash-forecast.model";

type Cell = { key: string; label: string; get: (w: CashWeek) => number | null; strong?: boolean };
const IN: Cell[] = [{ key: "cod", label: "Cash on delivery", get: (w) => w.in.cod }, { key: "card", label: "Card", get: (w) => w.in.card }, { key: "in", label: "Total in", get: (w) => w.in.total, strong: true }];
const OUT: Cell[] = [
  { key: "ads", label: "Ads", get: (w) => w.out.adSpend }, { key: "stock", label: "Stock", get: (w) => w.out.stock }, { key: "ship", label: "Shipping and fees", get: (w) => w.out.shippingAndFees }, { key: "refunds", label: "Refunds", get: (w) => w.out.refunds },
  { key: "fixed", label: "Fixed costs", get: (w) => w.out.fixedCosts }, { key: "one", label: "One-off", get: (w) => w.out.oneOffs }, { key: "out", label: "Total out", get: (w) => w.out.total, strong: true },
];
const OPENING: Cell = { key: "opening", label: "Opening", get: (w) => w.opening }, NET: Cell = { key: "net", label: "Net", get: (w) => w.net }, CLOSING: Cell = { key: "closing", label: "Closing", get: (w) => w.closing, strong: true };
/** Shown once there is something in it, so a store without loans keeps a narrower table. */
const CASH_ONLY: Cell = { key: "cash-only", label: "Loans and owner", get: (w) => w.out.cashOnly ?? null };

function Amount({ value, strong }: { value: number | null; strong?: boolean }) {
  if (value === null) return <span data-value-state="unknown"><span aria-hidden="true">—</span><span className="mx-visually-hidden">Unknown</span></span>;
  const text = plainAmount(value), tone = value < 0 ? "mx-neg" : undefined;
  return strong ? <strong className={tone}>{text}</strong> : <span className={tone}>{text}</span>;
}
function Payments({ items, currency }: { items: StockPayment[]; currency: string }) {
  return (
    <ul className="mx-plain mx-cash-payments" aria-label="Stock payments this week">
      {items.map((p, i) => <li key={`${p.purchaseId}-${p.dueDate}-${i}`}><span>Stock payment: <strong>{p.supplierName ?? "No supplier set"}</strong>, {paymentLabel(p.label)}, due {day(p.dueDate)}</span><strong>{cashAmount(p.amount, currency)}</strong>{p.suggested ? <Badge tone="info">Suggested</Badge> : null}</li>)}
    </ul>
  );
}

function Expenses({ items, currency }: { items: ExpensePayment[]; currency: string }) {
  return (
    <ul className="mx-plain mx-cash-payments" aria-label="Expenses to pay this week">
      {items.map((p) => <li key={`${p.expenseId}-${p.dueDate}`}><span>{p.kind === "CASH_ONLY" ? "Loan or owner" : "Expense"}: <strong>{p.name}</strong>, due {day(p.dueDate)}</span><strong>{p.amount === null ? <UnknownValue /> : cashAmount(p.amount, currency)}</strong>{p.status === "LATE" ? <Badge tone="danger">Late</Badge> : null}</li>)}
    </ul>
  );
}

/** Every week with its parts and its payments: a table where there is room for it, a block per week on a phone. */
export function CashWeeks({ weeks, currency, firstLow }: { weeks: CashWeek[]; currency: string; firstLow: number }) {
  const low = (i: number) => (i === firstLow ? <> <Badge tone="warning">First low week</Badge></> : null);
  const out = weeks.some((w) => w.out.cashOnly === null || (w.out.cashOnly ?? 0) !== 0) ? [...OUT.slice(0, -1), CASH_ONLY, OUT.at(-1)!] : OUT, CELLS = [OPENING, ...IN, ...out, NET, CLOSING];
  const unknown = weeks.some((w) => CELLS.some((c) => c.get(w) === null));
  const line = (c: Cell, w: CashWeek) => <div key={c.key} data-strong={c.strong || undefined}><dt>{c.label}</dt><dd><Amount value={c.get(w)} strong={c.strong} /></dd></div>;
  return (
    <div className="mx-cash-weeks" data-testid="cash-weeks">
      <p className="mx-note">All amounts in {currency}.{unknown ? " A dash means not known yet: see What is missing." : ""}</p>
      <div className="mx-table-wrap" tabIndex={0} role="region" aria-label="Cash by week, table">
        <table className="mx-table mx-table-compact">
          <caption className="mx-visually-hidden">Cash by week</caption>
          <colgroup><col /><col /></colgroup><colgroup span={3} /><colgroup span={out.length} /><colgroup><col /><col /></colgroup>
          <thead>
            <tr><th scope="col" rowSpan={2}>Week</th><th scope="col" rowSpan={2} data-align="end">Opening</th><th scope="colgroup" colSpan={3} data-group>In</th><th scope="colgroup" colSpan={out.length} data-group>Out</th><th scope="col" rowSpan={2} data-align="end" data-first>Net</th><th scope="col" rowSpan={2} data-align="end">Closing</th></tr>
            <tr>{[...IN, ...out].map((c) => <th key={c.key} scope="col" data-align="end" data-first={c.key === "cod" || c.key === "ads" || undefined}>{c.label}</th>)}</tr>
          </thead>
          {weeks.map((w, i) => (
            <tbody key={w.from} data-week={w.from} data-low={i === firstLow || undefined}>
              <tr><th scope="row">{weekText(w)}{low(i)}</th>{CELLS.map((c) => <td key={c.key} data-align="end" data-cell={c.key} data-first={["cod", "ads", "net"].includes(c.key) || undefined}><Amount value={c.get(w)} strong={c.strong} /></td>)}</tr>
              {w.stockPayments.length || w.expensePayments?.length ? <tr className="mx-cash-payrow"><td colSpan={CELLS.length + 1}>{w.stockPayments.length ? <Payments items={w.stockPayments} currency={currency} /> : null}{w.expensePayments?.length ? <Expenses items={w.expensePayments} currency={currency} /> : null}</td></tr> : null}
            </tbody>
          ))}
        </table>
      </div>
      <ol className="mx-plain mx-cash-blocks" data-testid="cash-blocks">
        {weeks.map((w, i) => (
          <li key={w.from} data-low={i === firstLow || undefined}>
            <h3>{weekText(w)}{low(i)}</h3>
            <dl>{line(OPENING, w)}</dl>
            <h4>In</h4><dl>{IN.map((c) => line(c, w))}</dl>
            <h4>Out</h4><dl>{out.map((c) => line(c, w))}</dl>
            <dl className="mx-cash-end">{line(NET, w)}{line(CLOSING, w)}</dl>
            {w.stockPayments.length ? <Payments items={w.stockPayments} currency={currency} /> : null}
            {w.expensePayments?.length ? <Expenses items={w.expensePayments} currency={currency} /> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
