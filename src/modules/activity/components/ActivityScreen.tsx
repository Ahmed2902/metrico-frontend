"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { OrdersResponse, ShopifyStatus } from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, relativeTime } from "@/shared/lib/format";

export function ActivityScreen() {
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const orders = useShopifyResource<OrdersResponse>(connected ? "/orders?limit=50" : null);
  const status = useShopifyResource<ShopifyStatus>(connected ? "/status" : null);

  if (!connected) {
    return <div className="feature-page"><PageHeader eyebrow="Monitoring" title="Activity" description="Commerce and data-pipeline events." /><StatePanel title="Connect Shopify to start the activity trail." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Monitoring · Shopify"
        title="Activity"
        description="A merchant-readable operating trail from imported commerce and synchronization state. Raw provider audit payloads stay in the backend."
        actions={<button className="secondary-button" onClick={() => { void orders.reload(); void status.reload(); }}>Refresh activity</button>}
      />

      <div className="activity-layout">
        <section className="surface-card activity-feed-card">
          <div className="surface-card-head"><div><span>Commerce events</span><h2>Recent Shopify orders</h2></div><span className="surface-meta">{orders.data?.total ?? 0} imported</span></div>
          {orders.loading ? <div className="surface-loading">Loading commerce activity…</div> : orders.error ? <StatePanel tone="error" title="Commerce activity is unavailable." description={orders.error} /> : orders.data?.items.length ? (
            <div className="event-feed">
              {orders.data.items.map((order) => {
                const event = order.cancelledAt ? "Order cancelled" : order.refundCount ? "Order refunded" : "Order imported";
                return (
                  <Link href={`/app/orders/${order.id}`} className="event-row" key={order.id}>
                    <time>{relativeTime(order.processedAt ?? order.shopifyCreatedAt)}</time>
                    <i className={order.cancelledAt ? "danger" : order.refundCount ? "warn" : "good"} />
                    <div><strong>{event} · {order.name}</strong><span>{formatMoney(order.currentTotalAmount, order.currencyCode)} · {order.currentQuantity} units · {order.sourceName ?? "unknown source"}{order.isTest ? " · TEST" : ""}</span></div>
                    <span>↗</span>
                  </Link>
                );
              })}
            </div>
          ) : <StatePanel title="No orders imported yet." description="Run historical order backfill or create a test checkout in the development store." />}
        </section>

        <aside className="surface-card pipeline-health-card">
          <div className="surface-card-head"><div><span>Data pipeline</span><h2>Synchronization</h2></div><Link className="text-action" href="/app/integrations">Manage →</Link></div>
          <div className="pipeline-health-list">
            <div><span>Connection</span><StatusBadge status={status.data?.connection?.status ?? "UNKNOWN"} /></div>
            <div><span>Catalog / inventory sync</span><strong>{relativeTime(status.data?.connection?.lastSyncedAt)}</strong></div>
            <div><span>Order history</span><StatusBadge status={status.data?.orderHistory?.status ?? "NOT RUN"} /><small>{status.data?.orderHistory ? `${status.data.orderHistory.recordsWritten} records written` : "No backfill yet"}</small></div>
            <div><span>Reconciliation</span><StatusBadge status={status.data?.reconciliation?.status ?? "NOT RUN"} /><small>{relativeTime(status.data?.reconciliation?.finishedAt)}</small></div>
            <div><span>Next reconciliation</span><strong>{relativeTime(status.data?.connection?.nextReconciliationAt)}</strong></div>
          </div>
        </aside>
      </div>
    </div>
  );
}
