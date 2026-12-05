"use client";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import { shopifyProductSalesParams } from "@/modules/shopify/shopify.api";
import type { OrdersResponse } from "@/modules/shopify/shopify.types";
import {
  WorkspacePage,
  MetricStrip,
  ReportPanel,
  PaginationControls,
  useReportPeriod,
} from "@/shared/components/merchant/Workspace";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { formatMoney, formatDateTime, formatNumber } from "@/shared/lib/format";
export function OrdersScreen() {
  const { store } = useSession();
  const report = useReportPeriod(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [financial, setFinancial] = useState("");
  const [fulfillment, setFulfillment] = useState("");
  const [testMode, setTestMode] = useState("live");
  const params = shopifyProductSalesParams(report.range);
  params.set("page", String(page));
  params.set("limit", "25");
  if (search.trim()) params.set("q", search.trim());
  if (financial) params.set("financialStatus", financial);
  if (fulfillment) params.set("fulfillmentStatus", fulfillment);
  if (testMode !== "all") params.set("isTest", String(testMode === "test"));
  const orders = useShopifyResource<OrdersResponse>(
    store ? `/orders?${params}` : null,
  );
  if (!store) return null;
  const rows = orders.data?.items ?? [];
  const totals = new Map<
    string,
    { value: number; refunds: number; discounts: number }
  >();
  for (const row of rows) {
    const bucket = totals.get(row.currencyCode) ?? {
      value: 0,
      refunds: 0,
      discounts: 0,
    };
    bucket.value += Number(row.currentTotalAmount ?? 0);
    bucket.refunds += Number(row.refundedAmount ?? 0);
    bucket.discounts += Number(row.currentTotalDiscountsAmount ?? 0);
    totals.set(row.currencyCode, bucket);
  }
  return (
    <WorkspacePage
      title="Orders"
      description="Payment, fulfillment, discounts and refunds for every order."
      actions={report.control}
    >
      <MetricStrip
        items={[
          {
            label: "Matching orders",
            value: orders.data ? formatNumber(orders.data.total) : "—",
          },
          {
            label: "Units on this page",
            value: rows.reduce((n, o) => n + o.currentQuantity, 0),
            tone: "info",
          },
          {
            label: "Refunded orders on this page",
            value: rows.filter((o) => o.refundCount > 0).length,
            tone: "danger",
          },
        ]}
      />
      <ReportPanel title="Orders">
        <div className="report-toolbar">
          <input
            type="search"
            aria-label="Search order"
            placeholder="Search order number"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Financial status"
            value={financial}
            onChange={(e) => {
              setFinancial(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All payment states</option>
            {[
              "PAID",
              "PENDING",
              "PARTIALLY_REFUNDED",
              "REFUNDED",
              "VOIDED",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <select
            aria-label="Fulfillment status"
            value={fulfillment}
            onChange={(e) => {
              setFulfillment(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All fulfillment states</option>
            {["FULFILLED", "UNFULFILLED", "PARTIALLY_FULFILLED"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <select
            aria-label="Test order filter"
            value={testMode}
            onChange={(e) => {
              setTestMode(e.target.value);
              setPage(1);
            }}
          >
            <option value="live">Exclude test orders</option>
            <option value="all">All orders</option>
            <option value="test">Test orders only</option>
          </select>
        </div>
        {orders.error ? (
          <StatePanel
            tone="error"
            title="Orders could not be loaded."
            action={<button onClick={() => void orders.reload()}>Retry</button>}
          />
        ) : (
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Date</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Discounts</th>
                  <th>Refunds</th>
                  <th>Payment</th>
                  <th>Fulfillment</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/app/orders/classic/${o.id}`}>{o.name}</Link>
                      {o.isTest ? <small>Test order</small> : null}
                      {o.cancelledAt ? <small>Cancelled</small> : null}
                    </td>
                    <td>
                      {formatDateTime(o.processedAt ?? o.shopifyCreatedAt)}
                    </td>
                    <td>{o.currentQuantity}</td>
                    <td>{formatMoney(o.currentTotalAmount, o.currencyCode)}</td>
                    <td>
                      {formatMoney(
                        o.currentTotalDiscountsAmount,
                        o.currencyCode,
                      )}
                    </td>
                    <td>{formatMoney(o.refundedAmount, o.currencyCode)}</td>
                    <td>
                      <StatusBadge
                        status={o.displayFinancialStatus ?? "UNKNOWN"}
                      />
                    </td>
                    <td>
                      <StatusBadge
                        status={o.displayFulfillmentStatus ?? "UNKNOWN"}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length ? (
              <p className="report-empty">
                {orders.loading
                  ? "Loading orders…"
                  : "No orders match these filters."}
              </p>
            ) : null}
          </div>
        )}
        {orders.data ? (
          <PaginationControls
            page={page}
            pages={Math.ceil(orders.data.total / 25)}
            total={orders.data.total}
            onChange={setPage}
            busy={orders.loading}
          />
        ) : null}
      </ReportPanel>
      {rows.length ? (
        <ReportPanel title="Totals on this page">
          <dl className="report-facts">
            {[...totals].map(([currency, t]) => (
              <div key={currency}>
                <dt>
                  {currency} ·{" "}
                  {rows.filter((o) => o.currencyCode === currency).length}{" "}
                  orders
                </dt>
                <dd>
                  {formatMoney(t.value, currency)} total ·{" "}
                  {formatMoney(t.discounts, currency)} discounts ·{" "}
                  {formatMoney(t.refunds, currency)} refunded
                </dd>
              </div>
            ))}
          </dl>
        </ReportPanel>
      ) : null}
    </WorkspacePage>
  );
}
