"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ReportPage } from "@/shared/design-system/kit";
import { Badge, Button, Card, EmptyState, LoadingState, UnknownValue } from "@/shared/design-system";
import { ReadError, useRead } from "@/modules/expenses/components/expense-kit";
import { MonthPicker } from "@/modules/expenses/components/MonthPicker";
import { monthName } from "@/modules/expenses/expenses.model";
import { isRateLimited, saveFile } from "@/modules/exports/exports.api";
import { RATE_LIMIT_TEXT } from "@/modules/exports/exports.model";
import { dayText } from "@/modules/business-performance/ad-freshness.model";
import { RevenueNote } from "./RevenueNote";
import { exportPnlOrders, getPnlOrders, ORDER_AMOUNTS, type OrderQuery, type OrderShow } from "./profit-and-loss.api";
import { amount, decimalsOf, DELIVERY, missingWords, ORDER_AMOUNT_LABEL, ordersText } from "./profit-and-loss.model";

const SHOWS: [OrderShow, string][] = [["all", "All"], ["missing", "Something missing"], ["loss", "At a loss"], ["refunded", "Refunded"]];
const SORTS = { newest: ["Newest first", "date", "desc"], oldest: ["Oldest first", "date", "asc"], sales: ["Highest net sales", "netSales", "desc"], best: ["Highest profit", "profit", "desc"], worst: ["Lowest profit", "profit", "asc"] } as const;

function Export({ storeId, query }: { storeId: string; query: OrderQuery & { month: string } }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function run(format: "csv" | "xlsx") {
    setBusy(true); setError("");
    try { saveFile(await exportPnlOrders(storeId, query, format), `profit-and-loss-orders-${query.month}.${format}`); }
    catch (e) { setError(isRateLimited(e) ? RATE_LIMIT_TEXT : e instanceof Error ? e.message : "Could not export. Try again in a moment."); }
    finally { setBusy(false); }
  }
  return <>{error ? <span role="alert" className="mx-note">{error}</span> : null}<Button disabled={busy} onClick={() => void run("csv")}>Export CSV</Button><Button disabled={busy} onClick={() => void run("xlsx")}>Export Excel</Button></>;
}

/* Every order the month counts, with its sales, costs and profit. Totals are of the whole month, whatever is shown. */
export function MonthOrders({ views, storeId, demo, month, first, current, canExport, choose }: { views: ReactNode; storeId: string; demo: boolean; month: string; first: string | null; current: string; canExport: boolean; choose: (m: string) => void }) {
  const [show, setShow] = useState<OrderShow>("all"), [order, setOrder] = useState<keyof typeof SORTS>("newest"), [at, setAt] = useState({ month, page: 1 });
  const page = at.month === month ? at.page : 1, [, sort, direction] = SORTS[order];
  const query = { month, show, sort, direction, page };
  const read = useRead(() => getPnlOrders(storeId, query, demo), storeId, `${month}:${show}:${order}:${page}`), d = read.data;
  const go = (p: number) => setAt({ month, page: p });

  const keys = d ? ORDER_AMOUNTS.filter((k) => (d.totals ? k in d.totals : d.orders.some((o) => k in o.amounts))) : [];
  const decimals = d ? decimalsOf([...keys.map((k) => d.totals?.[k] ?? null), ...d.orders.flatMap((o) => keys.map((k) => o.amounts[k] ?? null))]) : 0;
  const text = (n: number | null | undefined) => (n === null || n === undefined ? <UnknownValue /> : amount(n, decimals));
  const counts = d?.counts, countOf = (s: OrderShow) => (counts ? (s === "all" ? counts.counted + (counts.notDelivered ?? 0) : counts[s]) : null);
  return (
    <ReportPage testId="pnl-orders" busy={read.loading}
      controls={<>{views}<MonthPicker month={month} current={current} first={first} last={current} choose={(m) => { go(1); choose(m); }} /></>}
      actions={d && canExport && !demo ? <Export storeId={storeId} query={query} /> : null}>
      {read.error ? <ReadError what="the orders" error={read.error} retry={read.reload} /> : null}
      {!d ? (read.error ? null : <Card title="Orders"><LoadingState lines={8} /></Card>) : d.truncated ? (
        <EmptyState title="Too many orders to list" description={`${monthName(month)} has more orders than Metrico can list at once, so they are not shown and there are no totals.`} />
      ) : (
        <>
          {d.closed ? <p className="mx-note" data-testid="pnl-orders-closed">{monthName(d.month)} is closed. These orders are as they are now and can differ from the closed statement.</p> : null}
          <Card title={`${monthName(d.month)}${d.complete ? "" : ", so far"}: all orders, in ${d.currency}`} money>
            {d.totals ? <dl className="mx-pl-totals" data-testid="pnl-order-totals">{keys.map((k) => <div key={k} data-total={k}><dt>{k === "profit" ? "Profit of these orders" : ORDER_AMOUNT_LABEL[k]}</dt><dd data-below={(d.totals![k] ?? 0) < 0 ? "" : undefined}>{text(d.totals![k])}</dd></div>)}</dl> : null}
            <p className="mx-note">Profit of an order is before return losses, ads and expenses, which do not belong to one order.</p>
            <p className="mx-note">{ordersText(d.counts)}</p>
            <RevenueNote revenue={d.revenue} />
          </Card>
          <div className="mx-pl-choices">
            <div className="mx-segmented" role="group" aria-label="Orders shown">{SHOWS.map(([id, label]) => <button key={id} type="button" aria-pressed={show === id} onClick={() => { setShow(id); go(1); }}>{label} ({(countOf(id) ?? 0).toLocaleString("en-US")})</button>)}</div>
            <label className="mx-filter-field"><span>Order by</span><select aria-label="Order by" value={order} onChange={(e) => { setOrder(e.target.value as keyof typeof SORTS); go(1); }}>{Object.entries(SORTS).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}</select></label>
          </div>
          <Card title="Orders" padded={false} money>
            {d.orders.length === 0 ? <p className="mx-note mx-sheet-note" style={{ paddingBlockEnd: 16 }}>{show === "all" ? `No orders are counted in ${monthName(month)}.` : "No order of this month is in this list."}</p> : (
              <div className="mx-table-wrap mx-pl-orders-wrap">
                <table role="table" className="mx-table mx-table-blocks mx-pl-orders" data-testid="pnl-orders-table">
                  <caption className="mx-visually-hidden">Orders of {monthName(month)}, in {d.currency}</caption>
                  <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Order</th>{keys.map((k) => <th role="columnheader" key={k} scope="col" data-col={k} data-align="end">{ORDER_AMOUNT_LABEL[k]}</th>)}</tr></thead>
                  <tbody role="rowgroup">{d.orders.map((o) => (
                    <tr role="row" key={o.orderId} data-order={o.orderId}>
                      <th role="rowheader" scope="row">
                        {demo ? o.name : <Link className="mx-card-link" href={`/app/orders?orderId=${encodeURIComponent(o.orderId)}`}>{o.name}</Link>}
                        <span className="mx-note">{dayText(o.date.slice(0, 10), d.range.to)}</span>
                        {o.delivery && Object.hasOwn(DELIVERY, o.delivery) ? <span className="mx-pl-delivery" data-delivery={o.delivery}><Badge tone={DELIVERY[o.delivery].tone}>{DELIVERY[o.delivery].label}</Badge></span> : null}
                        {o.missing.length ? <span className="mx-note">{missingWords(o.missing.map((code) => ({ code, count: null, fixPath: null })))}</span> : null}
                        {o.returnNotChecked ? <span className="mx-note"><Link className="mx-card-link" href={`/app/finance?tab=expenses&view=settings&part=returns&month=${month}`}>A return has no answer yet</Link></span> : null}
                      </th>
                      {keys.map((k) => <td role="cell" key={k} data-label={ORDER_AMOUNT_LABEL[k]} data-align="end" data-col={k} data-below={(o.amounts[k] ?? 0) < 0 ? "" : undefined}>{text(o.amounts[k])}</td>)}
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
            {d.pagination.pages > 1 ? <div className="mx-row mx-pl-pages"><Button disabled={page <= 1} onClick={() => go(page - 1)}>Previous</Button><span className="mx-note">Page {page} of {d.pagination.pages}</span><Button disabled={page >= d.pagination.pages} onClick={() => go(page + 1)}>Next</Button></div> : null}
          </Card>
        </>
      )}
    </ReportPage>
  );
}
