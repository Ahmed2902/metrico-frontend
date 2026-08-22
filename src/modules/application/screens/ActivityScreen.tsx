"use client";

import { money, relativeTime, type OrdersResponse, type ShopifyStatus } from "../shopify-api";
import { useShopifySession } from "../ShopifySession";
import { useShopifyResource } from "../useShopifyResource";

export function ActivityScreen() {
  const { store } = useShopifySession();
  const orders = useShopifyResource<OrdersResponse>(store ? "/orders?limit=50" : null);
  const status = useShopifyResource<ShopifyStatus>(store ? "/status" : null);

  if (!store) return <div className="page-state"><span className="page-eyebrow">SHOPIFY</span><h1>Activity preview</h1><p>Connect or select a store to load live commerce activity.</p></div>;

  return <>
    <div className="page-head"><div><span className="page-eyebrow">MONITORING · SHOPIFY</span><h1>Activity</h1><p>A readable operational trail built from imported commerce plus sync/reconciliation state. Provider webhook audit detail remains a backend concern.</p></div><div className="page-actions"><button type="button" onClick={() => { void orders.reload(); void status.reload(); }}>Refresh</button></div></div>
    <div className="panel-grid">
      <section className="panel"><div className="panel-head"><div><small>RECENT ORDERS</small><strong>Commerce events</strong></div><span className="table-meta">{orders.data?.total ?? 0} imported</span></div><div className="activity-list">{orders.loading ? <div className="panel-state">Loading activity…</div> : orders.error ? <div className="panel-state error-state">{orders.error}</div> : orders.data?.items.length ? orders.data.items.map((order) => <div className="activity-item" key={order.id}><time>{new Date(order.processedAt ?? order.shopifyCreatedAt).toLocaleDateString()}</time><span className="activity-node" /><p><strong>{order.cancelledAt ? "Order cancelled" : order.refundCount ? "Order refunded" : "Order imported"} · {order.name}</strong><small>{money(order.currentTotalAmount, order.currencyCode)} · {order.currentSubtotalLineItemsQuantity ?? 0} units · {order.sourceName ?? "unknown source"}{order.isTest ? " · TEST" : ""}</small></p></div>) : <div className="empty-state"><strong>No orders imported.</strong><p>Run Shopify order-history backfill or create test checkouts in the dev store.</p></div>}</div></section>
      <aside className="panel"><div className="panel-head"><div><small>DATA PIPELINE</small><strong>Sync state</strong></div></div><div className="pipeline-list"><div><span>Catalog / inventory sync</span><strong>{relativeTime(status.data?.connection?.lastSyncedAt)}</strong></div><div><span>Reconciliation</span><strong>{status.data?.reconciliation?.status ?? "Not run"}</strong><small>{relativeTime(status.data?.reconciliation?.finishedAt)}</small></div><div><span>Order history</span><strong>{status.data?.orderHistory?.status ?? "Not run"}</strong><small>{status.data?.orderHistory ? `${status.data.orderHistory.recordsWritten} records written` : ""}</small></div><div><span>Next reconciliation</span><strong>{status.data?.connection?.nextReconciliationAt ? new Date(status.data.connection.nextReconciliationAt).toLocaleString() : "—"}</strong></div></div></aside>
    </div>
  </>;
}
