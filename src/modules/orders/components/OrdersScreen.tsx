"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { OrdersResponse } from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";

export function OrdersScreen() {
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const [query, setQuery] = useState("");
  const [financial, setFinancial] = useState("");
  const [fulfillment, setFulfillment] = useState("");
  const [testMode, setTestMode] = useState<"live" | "all" | "test">("live");

  const path = useMemo(() => {
    if (!connected) return null;
    const params = new URLSearchParams({ limit: "100" });
    if (query.trim()) params.set("q", query.trim());
    if (financial) params.set("financialStatus", financial);
    if (fulfillment) params.set("fulfillmentStatus", fulfillment);
    if (testMode === "live") params.set("isTest", "false");
    if (testMode === "test") params.set("isTest", "true");
    return `/orders?${params.toString()}`;
  }, [connected, financial, fulfillment, query, testMode]);

  const orders = useShopifyResource<OrdersResponse>(path);

  if (!connected) {
    return <div className="feature-page"><PageHeader eyebrow="Commerce" title="Orders" description="Shopify order history, fulfillment, and refund state." /><StatePanel title="Connect Shopify to load orders." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  const visible = orders.data?.items ?? [];
  const totalValue = visible.reduce((sum, order) => sum + Number(order.currentTotalAmount ?? 0), 0);
  const refunds = visible.reduce((sum, order) => sum + Number(order.refundedAmount ?? 0), 0);
  const units = visible.reduce((sum, order) => sum + order.currentQuantity, 0);

  return (
    <div className="feature-page commerce-table-page orders-page">
      <PageHeader
        eyebrow="Commerce"
        title="Orders"
        description="Shopify order state, money, fulfillment and refunds in one operational view. Customer PII stays out of this surface."
        actions={<><Link className="secondary-button" href="/app/integrations">Import history</Link><button className="secondary-button" onClick={() => void orders.reload()}>Refresh</button></>}
      />

      <section className="commerce-summary-strip">
        <div><span>Rows in view</span><strong>{formatNumber(visible.length)}</strong><small>{formatNumber(orders.data?.total)} total matching</small></div>
        <div><span>Current units</span><strong>{formatNumber(units)}</strong><small>After Shopify quantity adjustments</small></div>
        <div><span>Current order value</span><strong>{formatMoney(totalValue, store.currencyCode)}</strong><small>For loaded rows</small></div>
        <div><span>Refunded</span><strong>{formatMoney(refunds, store.currencyCode)}</strong><small>Across loaded rows</small></div>
      </section>

      <section className="filter-bar order-filter-bar" aria-label="Order filters">
        <div className="filter-search"><span aria-hidden="true">⌕</span><input aria-label="Search order" placeholder="Search Shopify order number" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        <select aria-label="Financial status" value={financial} onChange={(event) => setFinancial(event.target.value)}>
          <option value="">All financial states</option>
          <option value="PAID">Paid</option>
          <option value="PENDING">Pending</option>
          <option value="PARTIALLY_REFUNDED">Partially refunded</option>
          <option value="REFUNDED">Refunded</option>
          <option value="VOIDED">Voided</option>
        </select>
        <select aria-label="Fulfillment status" value={fulfillment} onChange={(event) => setFulfillment(event.target.value)}>
          <option value="">All fulfillment states</option>
          <option value="FULFILLED">Fulfilled</option>
          <option value="UNFULFILLED">Unfulfilled</option>
          <option value="PARTIALLY_FULFILLED">Partially fulfilled</option>
        </select>
        <select aria-label="Test order filter" value={testMode} onChange={(event) => setTestMode(event.target.value as "live" | "all" | "test")}>
          <option value="live">Exclude test orders</option>
          <option value="all">All orders</option>
          <option value="test">Test orders only</option>
        </select>
      </section>

      <section className="surface-card table-surface commerce-primary-table">
        <div className="v1-data-toolbar">
          <div><span>Shopify commerce</span><h2>Order activity</h2></div>
          <span className="filter-result-count">{formatNumber(visible.length)} loaded</span>
        </div>
        {orders.loading ? <div className="surface-loading">Loading Shopify orders…</div> : orders.error ? <StatePanel tone="error" title="Orders could not be loaded." description={orders.error} action={<button className="secondary-button" onClick={() => void orders.reload()}>Retry</button>} /> : visible.length ? (
          <div className="table-wrap">
            <table className="premium-table orders-table">
              <thead><tr><th>Order</th><th>Financial</th><th>Fulfillment</th><th>Units</th><th>Total</th><th>Refunded</th><th>Source</th><th>Processed</th><th /></tr></thead>
              <tbody>{visible.map((order) => (
                <tr key={order.id}>
                  <td><div className="table-primary"><strong>{order.name}</strong><span>{order.isTest ? "TEST ORDER · " : ""}{order.cancelledAt ? `Cancelled · ${order.cancelReason ?? "No reason"}` : `Shopify ${order.shopifyOrderId}`}</span></div></td>
                  <td><StatusBadge status={order.displayFinancialStatus ?? "UNKNOWN"} /></td>
                  <td><StatusBadge status={order.displayFulfillmentStatus ?? "UNKNOWN"} tone="info" /></td>
                  <td className="numeric-cell"><strong>{formatNumber(order.currentQuantity)}</strong><span className="cell-subtle">{order.orderedQuantity} ordered</span></td>
                  <td><strong>{formatMoney(order.currentTotalAmount, order.currencyCode)}</strong></td>
                  <td>{order.refundCount ? <div className="table-primary"><strong>{formatMoney(order.refundedAmount, order.currencyCode)}</strong><span>{order.refundCount} refund{order.refundCount === 1 ? "" : "s"}</span></div> : "—"}</td>
                  <td>{order.sourceName ?? "Unknown"}</td>
                  <td>{relativeTime(order.processedAt ?? order.shopifyCreatedAt)}</td>
                  <td><Link className="row-action" href={`/app/orders/${order.id}`}>Inspect ↗</Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <StatePanel title="No orders match these filters." description="If this is a new connection, run historical order backfill from Connections." action={<Link className="secondary-button" href="/app/integrations">Open connections</Link>} />}
      </section>
    </div>
  );
}
