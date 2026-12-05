"use client";
import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { OrderDetail } from "@/modules/shopify/shopify.types";
import {
  WorkspacePage,
  MetricStrip,
  ReportPanel,
  ReportGrid,
} from "@/shared/components/merchant/Workspace";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { formatMoney, formatDateTime } from "@/shared/lib/format";
export function OrderDetailScreen({ orderId }: { orderId: string }) {
  const { store } = useSession();
  const resource = useShopifyResource<OrderDetail>(
    store ? `/orders/${orderId}` : null,
  );
  const d = resource.data;
  if (!store) return null;
  if (!d)
    return (
      <WorkspacePage title="Order details">
        <StatePanel
          title={
            resource.loading ? "Loading order…" : "Order could not be loaded."
          }
          action={<button onClick={() => void resource.reload()}>Retry</button>}
        />
      </WorkspacePage>
    );
  const money = (n: string | number | null) =>
    n == null ? "—" : formatMoney(n, d.currencyCode);
  const refunded = d.refunds.reduce(
    (n, f) => n + Number(f.totalRefunded ?? 0),
    0,
  );
  return (
    <WorkspacePage
      title={d.name}
      description={formatDateTime(d.processedAt ?? d.shopifyCreatedAt)}
    >
      <div className="report-breadcrumb">
        <Link href="/app/orders/classic">Orders</Link> / {d.name}
      </div>
      <div className="workspace-controls">
        <StatusBadge status={d.displayFinancialStatus ?? "UNKNOWN"} />
        <StatusBadge status={d.displayFulfillmentStatus ?? "UNKNOWN"} />
        {d.isTest ? <StatusBadge status="TEST ORDER" tone="warn" /> : null}
        {d.cancelledAt ? (
          <StatusBadge status="CANCELLED" tone="danger" />
        ) : null}
      </div>
      <MetricStrip
        items={[
          { label: "Order total", value: money(d.currentTotalAmount) },
          {
            label: "Current units",
            value: d.lineItems.reduce((n, i) => n + i.currentQuantity, 0),
            tone: "info",
          },
          {
            label: "Discounts",
            value: money(d.currentTotalDiscountsAmount),
            tone: "warning",
          },
          { label: "Refunded", value: money(refunded), tone: "danger" },
        ]}
      />
      <ReportGrid className="report-grid-wide">
        <ReportPanel title="Items">
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Quantity</th>
                  <th>Unit price</th>
                  <th>Discount</th>
                  <th>Line total</th>
                </tr>
              </thead>
              <tbody>
                {d.lineItems.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {i.product ? (
                        <Link href={`/app/products/${i.product.id}`}>
                          <ProductIdentity
                            productId={i.product.id}
                            title={i.title}
                          />
                        </Link>
                      ) : (
                        i.title
                      )}
                      <small>
                        {i.variantTitle ?? i.variant?.displayName} ·{" "}
                        {i.sku ?? i.variant?.sku ?? "No SKU"}
                      </small>
                    </td>
                    <td>
                      {i.currentQuantity}
                      <small>
                        {i.quantity} ordered · {i.refundableQuantity} refundable
                      </small>
                    </td>
                    <td>{money(i.originalUnitPrice)}</td>
                    <td>{money(i.totalDiscount)}</td>
                    <td>{money(i.discountedTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ReportPanel>
        <ReportPanel title="Order summary">
          <dl className="report-facts">
            {[
              ["Subtotal", d.currentSubtotalAmount],
              ["Discounts", d.currentTotalDiscountsAmount],
              ["Shipping", d.currentShippingAmount],
              ["Tax", d.currentTotalTaxAmount],
              ["Total", d.currentTotalAmount],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{money(value)}</dd>
              </div>
            ))}
          </dl>
        </ReportPanel>
      </ReportGrid>
      <ReportGrid>
        <ReportPanel title="Order information">
          <dl className="report-facts">
            <div>
              <dt>Created</dt>
              <dd>{formatDateTime(d.shopifyCreatedAt)}</dd>
            </div>
            <div>
              <dt>Processed</dt>
              <dd>{formatDateTime(d.processedAt)}</dd>
            </div>
            <div>
              <dt>Last updated</dt>
              <dd>{formatDateTime(d.shopifyUpdatedAt)}</dd>
            </div>
            <div>
              <dt>Sales channel</dt>
              <dd>{d.sourceName ?? "—"}</dd>
            </div>
            <div>
              <dt>Payment currency</dt>
              <dd>{d.presentmentCurrencyCode ?? d.currencyCode}</dd>
            </div>
            {d.cancelledAt ? (
              <div>
                <dt>Cancelled</dt>
                <dd>
                  {formatDateTime(d.cancelledAt)} · {d.cancelReason}
                </dd>
              </div>
            ) : null}
          </dl>
        </ReportPanel>
        <ReportPanel title="Discount codes">
          <div className="report-body">
            {Array.isArray(d.discountCodes) && d.discountCodes.length ? (
              d.discountCodes.map((code, i) => (
                <span className="traffic-label" key={i}>
                  {typeof code === "string" ? code : "Discount applied"}
                </span>
              ))
            ) : (
              <p className="report-empty">No discount codes on this order.</p>
            )}
          </div>
        </ReportPanel>
      </ReportGrid>
      <ReportPanel title="Refund history">
        {d.refunds.length ? (
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Refunded amount</th>
                  <th>Product</th>
                  <th>Units</th>
                  <th>Restocked</th>
                </tr>
              </thead>
              <tbody>
                {d.refunds.flatMap((f) =>
                  f.lineItems.length
                    ? f.lineItems.map((i, index) => (
                        <tr key={i.id}>
                          <td>
                            {formatDateTime(
                              f.processedAt ?? f.shopifyCreatedAt,
                            )}
                          </td>
                          <td>
                            {index === 0
                              ? formatMoney(
                                  f.totalRefunded,
                                  f.currencyCode ?? d.currencyCode,
                                )
                              : "—"}
                          </td>
                          <td>
                            {d.lineItems.find(
                              (row) => row.id === i.orderLineItemId,
                            )?.title ?? "Refunded item"}
                          </td>
                          <td>{i.quantity}</td>
                          <td>
                            {i.restocked ? "Yes" : "No"}
                            {i.location ? ` · ${i.location.name}` : ""}
                          </td>
                        </tr>
                      ))
                    : [
                        <tr key={f.id}>
                          <td>
                            {formatDateTime(
                              f.processedAt ?? f.shopifyCreatedAt,
                            )}
                          </td>
                          <td>
                            {formatMoney(
                              f.totalRefunded,
                              f.currencyCode ?? d.currencyCode,
                            )}
                          </td>
                          <td colSpan={3}>Order refund</td>
                        </tr>,
                      ],
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="report-empty">No refunds on this order.</p>
        )}
      </ReportPanel>
    </WorkspacePage>
  );
}
