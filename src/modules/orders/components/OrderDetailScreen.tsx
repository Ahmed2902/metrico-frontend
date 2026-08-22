"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { OrderDetail } from "@/modules/shopify/shopify.types";
import { MetricCard } from "@/shared/components/ui/MetricCard";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatDateTime, formatMoney, formatNumber, titleCase } from "@/shared/lib/format";

export function OrderDetailScreen({ orderId }: { orderId: string }) {
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const order = useShopifyResource<OrderDetail>(connected ? `/orders/${orderId}` : null);

  if (!connected) {
    return <div className="feature-page"><StatePanel title="Connect Shopify to inspect order detail." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }
  if (order.loading) {
    return <div className="feature-page"><StatePanel eyebrow="ORDER" title="Loading order detail…" description="Reading normalized line items and refund history." /></div>;
  }
  if (order.error || !order.data) {
    return <div className="feature-page"><StatePanel tone="error" title="Order could not be loaded." description={order.error ?? "Order not found."} action={<Link className="secondary-button" href="/app/orders">Back to orders</Link>} /></div>;
  }

  const data = order.data;
  const refunded = data.refunds.reduce((sum, refund) => sum + Number(refund.totalRefunded ?? 0), 0);
  const orderedUnits = data.lineItems.reduce((sum, item) => sum + item.quantity, 0);
  const currentUnits = data.lineItems.reduce((sum, item) => sum + item.currentQuantity, 0);

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow={`Order · ${data.isTest ? "Test" : "Live Shopify"}`}
        title={data.name}
        description={`Processed ${formatDateTime(data.processedAt ?? data.shopifyCreatedAt)} · Source ${data.sourceName ?? "unknown"} · Shopify order ID preserved`}
        actions={<><Link className="secondary-button" href="/app/orders">← Orders</Link><button className="secondary-button" onClick={() => void order.reload()}>Refresh</button></>}
      />

      <div className="order-state-row">
        <StatusBadge status={data.displayFinancialStatus ?? "UNKNOWN"} />
        <StatusBadge status={data.displayFulfillmentStatus ?? "UNKNOWN"} tone="info" />
        {data.cancelledAt ? <StatusBadge status="CANCELLED" tone="danger" /> : null}
        {data.isTest ? <StatusBadge status="TEST ORDER" tone="warn" /> : null}
      </div>

      <section className="metric-card-grid">
        <MetricCard label="Current total" value={formatMoney(data.currentTotalAmount, data.currencyCode)} detail={`${formatMoney(data.currentSubtotalAmount, data.currencyCode)} subtotal`} tone="gold" />
        <MetricCard label="Current units" value={formatNumber(currentUnits)} detail={`${formatNumber(orderedUnits)} originally ordered`} />
        <MetricCard label="Discounts" value={formatMoney(data.currentTotalDiscountsAmount, data.currencyCode)} detail={`${formatMoney(data.currentShippingAmount, data.currencyCode)} shipping`} />
        <MetricCard label="Refunded" value={formatMoney(refunded, data.currencyCode)} detail={`${data.refunds.length} refund${data.refunds.length === 1 ? "" : "s"}`} tone={refunded > 0 ? "warn" : "default"} />
      </section>

      <section className="surface-card table-surface">
        <div className="surface-card-head"><div><span>Order line items</span><h2>Merchandise and quantity state</h2></div><span className="surface-meta">{data.lineItems.length} lines</span></div>
        <div className="table-wrap">
          <table className="premium-table">
            <thead><tr><th>Product / variant</th><th>SKU</th><th>Ordered</th><th>Current</th><th>Refundable</th><th>Unit price</th><th>Discount</th><th>Current line total</th><th /></tr></thead>
            <tbody>{data.lineItems.map((item) => (
              <tr key={item.id}>
                <td><div className="table-primary"><strong>{item.title}</strong><span>{item.variantTitle ?? item.variant?.displayName ?? "Default variant"}</span></div></td>
                <td>{item.sku ?? item.variant?.sku ?? "—"}</td>
                <td className="numeric-cell">{item.quantity}</td>
                <td className="numeric-cell"><strong>{item.currentQuantity}</strong></td>
                <td className="numeric-cell">{item.refundableQuantity}</td>
                <td>{formatMoney(item.originalUnitPrice, data.currencyCode)}</td>
                <td>{formatMoney(item.totalDiscount, data.currencyCode)}</td>
                <td><strong>{formatMoney(item.discountedTotal, data.currencyCode)}</strong></td>
                <td>{item.product ? <Link className="row-action" href={`/app/products/${item.product.id}`}>Product ↗</Link> : "—"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <div className="two-column-detail-grid order-detail-grid">
        <section className="surface-card money-breakdown-card">
          <div className="surface-card-head"><div><span>Money</span><h2>Current order totals</h2></div></div>
          <dl className="money-breakdown">
            <div><dt>Subtotal</dt><dd>{formatMoney(data.currentSubtotalAmount, data.currencyCode)}</dd></div>
            <div><dt>Shipping</dt><dd>{formatMoney(data.currentShippingAmount, data.currencyCode)}</dd></div>
            <div><dt>Discounts</dt><dd>− {formatMoney(data.currentTotalDiscountsAmount, data.currencyCode)}</dd></div>
            <div><dt>Tax</dt><dd>{formatMoney(data.currentTotalTaxAmount, data.currencyCode)}</dd></div>
            <div className="total"><dt>Current total</dt><dd>{formatMoney(data.currentTotalAmount, data.currencyCode)}</dd></div>
          </dl>
          {data.cancelledAt ? <div className="order-cancel-note"><span>Cancelled {formatDateTime(data.cancelledAt)}</span><strong>{titleCase(data.cancelReason)}</strong></div> : null}
        </section>

        <section className="surface-card order-metadata-card">
          <div className="surface-card-head"><div><span>Provider metadata</span><h2>Shopify order context</h2></div></div>
          <dl className="metadata-list">
            <div><dt>Shopify ID</dt><dd>{data.shopifyOrderId}</dd></div>
            <div><dt>Created</dt><dd>{formatDateTime(data.shopifyCreatedAt)}</dd></div>
            <div><dt>Processed</dt><dd>{formatDateTime(data.processedAt)}</dd></div>
            <div><dt>Updated</dt><dd>{formatDateTime(data.shopifyUpdatedAt)}</dd></div>
            <div><dt>Currency</dt><dd>{data.currencyCode}</dd></div>
            <div><dt>Presentment</dt><dd>{data.presentmentCurrencyCode ?? "—"}</dd></div>
            <div><dt>Source</dt><dd>{data.sourceName ?? "—"}</dd></div>
          </dl>
        </section>
      </div>

      <section className="surface-card refund-section">
        <div className="surface-card-head"><div><span>Refund history</span><h2>Refunds and restock evidence</h2></div><span className="surface-meta">{data.refunds.length} refunds</span></div>
        {data.refunds.length ? (
          <div className="refund-list">
            {data.refunds.map((refund, index) => (
              <article className="refund-card" key={refund.id}>
                <div className="refund-card-head">
                  <div><span>Refund {String(index + 1).padStart(2, "0")}</span><strong>{formatMoney(refund.totalRefunded, refund.currencyCode ?? data.currencyCode)}</strong></div>
                  <div><span>{formatDateTime(refund.processedAt ?? refund.shopifyCreatedAt)}</span><small>{refund.shopifyRefundId ?? "Shopify refund"}</small></div>
                </div>
                <div className="table-wrap">
                  <table className="premium-table refund-table">
                    <thead><tr><th>Quantity</th><th>Subtotal</th><th>Tax</th><th>Restocked</th><th>Restock type</th><th>Location</th></tr></thead>
                    <tbody>{refund.lineItems.map((line) => (
                      <tr key={line.id}><td>{line.quantity}</td><td>{formatMoney(line.subtotal, refund.currencyCode ?? data.currencyCode)}</td><td>{formatMoney(line.tax, refund.currencyCode ?? data.currencyCode)}</td><td><StatusBadge status={line.restocked ? "RESTOCKED" : "NOT RESTOCKED"} tone={line.restocked ? "good" : "neutral"} /></td><td>{titleCase(line.restockType)}</td><td>{line.location?.name ?? "—"}</td></tr>
                    ))}</tbody>
                  </table>
                </div>
              </article>
            ))}
          </div>
        ) : <StatePanel title="No refunds on this order." description="Refund line-item and restock evidence will appear here when Shopify reports it." />}
      </section>
    </div>
  );
}
