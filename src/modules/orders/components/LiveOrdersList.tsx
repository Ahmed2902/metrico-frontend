"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, DataTable, EmptyState, type Column, LoadingState } from "@/shared/design-system";
import { ExportButtons } from "@/modules/exports/ExportButtons";
import { exportOrders } from "@/modules/exports/exports.api";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { RefusalRiskCard, useRefusalRisk } from "./RefusalRiskCard";
import { getOrders, type OrderList, type OrderListItem } from "../orders-list.api";
import { FULFILMENT_STATUSES, PAYMENT_STATUSES, PERIODS, hasRefund, itemsText, money, ordersQuery, statusLabel, type OrderFilterState, type Period } from "../orders-list.model";

const PAGE = 25;
const unknown = (why: string) => <span className="mx-unknown" data-value-state="unknown" title={why}>Unknown</span>;

/* The store's real orders, with the same filters the export takes: the file holds every order that matches, not the 25 on this page. */
export function LiveOrdersList({ storeId, timeZone, onOpen }: { storeId: string; timeZone: string; onOpen: (id: string) => void }) {
  const [f, setF] = useState<OrderFilterState>({ q: "", payment: "", fulfilment: "", channel: "", kind: "", period: "page" });
  const { filters: dates } = useSharedFilters();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<OrderList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const risk = useRefusalRisk(storeId);
  const riskOf = new Map((risk.data?.orders ?? []).map((o) => [o.orderId, o.label]));
  const today = storeToday(timeZone);
  const query = useMemo(() => ordersQuery(f, today, timeZone, { from: dates.from, to: dates.to }), [f, today, timeZone, dates.from, dates.to]);
  const set = (patch: Partial<OrderFilterState>) => { setF((cur) => ({ ...cur, ...patch })); setPage(1); };

  useEffect(() => { setPage(1); }, [dates.from, dates.to]);
  useEffect(() => {
    let cancelled = false;
    setError(null);
    getOrders(storeId, query, page, PAGE)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) { setData(null); setError(e instanceof Error ? e.message : "Could not load orders."); } });
    return () => { cancelled = true; };
  }, [storeId, query, page, attempt]);

  const cols: Column<OrderListItem>[] = [
    { key: "n", header: "Order", render: (o) => <span><button type="button" className="mx-link-button" onClick={() => onOpen(o.id)} data-testid={`order-${o.id}`}>{o.name}</button>{o.isTest ? <> <Badge tone="neutral">Test</Badge></> : null}{o.cancelledAt ? <> <Badge tone="neutral">Cancelled</Badge></> : null}{riskOf.has(o.id) ? <> <span className="mx-order-risk"><Badge tone="warning">{riskOf.get(o.id)}</Badge></span></> : null}</span> },
    { key: "d", header: "Placed", render: (o) => formatStoreDate(o.shopifyCreatedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) },
    { key: "p", header: "Payment", render: (o) => statusLabel(o.displayFinancialStatus) },
    { key: "f", header: "Fulfilment", render: (o) => statusLabel(o.displayFulfillmentStatus) },
    { key: "c", header: "Channel", render: (o) => o.sourceName ?? <span className="mx-note">Not recorded</span> },
    { key: "i", header: "Items", align: "end", render: (o) => itemsText(o) },
    { key: "t", header: "Total", align: "end", render: (o) => (o.currentTotalAmount === null ? unknown("Shopify gave no total") : money(o.currentTotalAmount, o.currencyCode)) },
    { key: "r", header: "Refunded", align: "end", render: (o) => (hasRefund(o) ? <span>{money(o.refundedAmount, o.currencyCode)}<span className="mx-note" style={{ display: "block" }}>{o.refundCount} {o.refundCount === 1 ? "refund" : "refunds"}</span></span> : <span className="mx-note">None</span>) },
  ];
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <>
    <RefusalRiskCard risk={risk} timeZone={timeZone} onOpen={onOpen} />
    <Card
      title="Orders"
      actions={<ExportButtons noun="orders" base="orders" run={(format) => exportOrders(storeId, query, format)} />}
      padded={false}
    >
      <div className="mx-stack" data-testid="orders-live">
        <div className="mx-orders-livefilters">
          <form className="mx-filter-field" onSubmit={(e) => { e.preventDefault(); set({ q: search }); }}>
            <span>Order number</span><input aria-label="Search orders" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="For example #1042" />
          </form>
          <label className="mx-filter-field"><span>Period</span>
            <select aria-label="Orders period" value={f.period} onChange={(e) => set({ period: e.target.value as Period })}>{PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select>
          </label>
          <label className="mx-filter-field"><span>Payment</span>
            <select aria-label="Payment status" value={f.payment} onChange={(e) => set({ payment: e.target.value })}><option value="">All</option>{PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select>
          </label>
          <label className="mx-filter-field"><span>Fulfilment</span>
            <select aria-label="Fulfilment status" value={f.fulfilment} onChange={(e) => set({ fulfilment: e.target.value })}><option value="">All</option>{FULFILMENT_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select>
          </label>
          <label className="mx-filter-field"><span>Sales channel</span>
            <input aria-label="Sales channel" value={f.channel} onChange={(e) => set({ channel: e.target.value })} placeholder="For example web" />
          </label>
          <label className="mx-filter-field"><span>Orders</span>
            <select aria-label="Real or test orders" value={f.kind} onChange={(e) => set({ kind: e.target.value as OrderFilterState["kind"] })}><option value="">Real and test</option><option value="real">Real only</option><option value="test">Test only</option></select>
          </label>
        </div>
        {error ? <EmptyState title="Could not load orders" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <LoadingState /> : (
          <>
            <DataTable caption="Orders" rows={data.items} rowKey={(o) => o.id} columns={cols} empty={<EmptyState title="No orders match" description="Try a wider period or clear a filter." />} />
            <div className="mx-row mx-pager" role="navigation" aria-label="Orders pages" data-testid="orders-pager" style={{ padding: "0 var(--mx-space-3) var(--mx-space-3)" }}>
              <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="mx-note">Page {data.page} of {pages} · {data.total.toLocaleString("en-US")} orders. An export holds all {data.total.toLocaleString("en-US")}.</span>
              <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          </>
        )}
      </div>
    </Card>
    </>
  );
}
