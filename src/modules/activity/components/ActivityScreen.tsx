"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import type { IntegrationSummary, SyncRun } from "@/modules/advertising/advertising.types";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { OrdersResponse } from "@/modules/shopify/shopify.types";
import { launchFeatures } from "@/shared/config/features";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";
import { useStoreResource } from "@/shared/hooks/useStoreResource";

export function ActivityScreen() {
  const { store } = useSession();
  const shopifyConnected = store?.shopifyConnection?.status === "ACTIVE";
  const orders = useShopifyResource<OrdersResponse>(shopifyConnected ? "/orders?limit=20" : null);
  const integrations = useStoreResource<{ integrations: IntegrationSummary }>(store ? "/integrations" : null);
  const syncRuns = useStoreResource<{ syncRuns: SyncRun[] }>(store ? "/integrations/sync-runs?limit=50" : null);

  if (!store) return null;

  const providerState = integrations.data?.integrations;
  const visibleSyncRuns = (syncRuns.data?.syncRuns ?? []).filter((run) => launchFeatures.tiktok || run.provider !== "TIKTOK");
  const providerDescription = launchFeatures.tiktok
    ? "A merchant-readable trail of Shopify commerce plus Shopify, Meta, and TikTok synchronization work. Provider secrets and raw payloads stay in the backend."
    : "A merchant-readable trail of Shopify commerce plus Shopify and Meta synchronization work. Provider secrets and raw payloads stay in the backend.";

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Monitoring · launch providers"
        title="Activity"
        description={providerDescription}
        actions={<button className="secondary-button" onClick={() => { void orders.reload(); void integrations.reload(); void syncRuns.reload(); }}>Refresh activity</button>}
      />

      <section className="overview-health-row">
        <div><span>Shopify</span><StatusBadge status={providerState?.shopify?.status ?? "NOT CONNECTED"} /><small>Last sync {relativeTime(providerState?.shopify?.lastSyncedAt)}</small></div>
        <div><span>Meta Ads</span><StatusBadge status={providerState?.meta?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.meta?.adAccounts.length)} selected accounts</small></div>
        {launchFeatures.tiktok ? <div><span>TikTok Ads</span><StatusBadge status={providerState?.tiktok?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.tiktok?.advertisers.length)} selected advertisers</small></div> : null}
        <div><span>Recent sync runs</span><strong>{formatNumber(visibleSyncRuns.length)}</strong><small>Across launch-visible providers</small></div>
        <div><span>Recent orders</span><strong>{formatNumber(orders.data?.total)}</strong><small>Shopify commerce history</small></div>
      </section>

      <div className="activity-layout">
        <section className="surface-card activity-feed-card">
          <div className="surface-card-head"><div><span>Provider operations</span><h2>Sync and mapping runs</h2></div><Link className="text-action" href="/app/integrations">Manage providers →</Link></div>
          {syncRuns.loading ? <div className="surface-loading">Loading provider activity…</div> : syncRuns.error ? <StatePanel tone="error" title="Provider activity is unavailable." description={syncRuns.error} /> : visibleSyncRuns.length ? (
            <div className="event-feed">
              {visibleSyncRuns.map((run) => (
                <div className="event-row" key={run.id}>
                  <time>{relativeTime(run.finishedAt ?? run.startedAt)}</time>
                  <i className={run.status === "FAILED" ? "danger" : run.status === "SUCCEEDED" ? "good" : "warn"} />
                  <div>
                    <strong>{run.provider} · {run.resourceType}</strong>
                    <span>{run.mode ?? "default"} · {formatNumber(run.recordsRead)} read · {formatNumber(run.recordsWritten)} written{run.lastError ? ` · ${run.lastError}` : ""}</span>
                  </div>
                  <StatusBadge status={run.status} />
                </div>
              ))}
            </div>
          ) : <StatePanel title="No provider sync runs yet." description="Connect a provider and run its first import from Integrations." />}
        </section>

        <aside className="surface-card pipeline-health-card">
          <div className="surface-card-head"><div><span>Connection health</span><h2>Data sources</h2></div><Link className="text-action" href="/app/integrations">Open →</Link></div>
          {integrations.loading ? <div className="surface-loading">Reading connection health…</div> : integrations.error ? <div className="surface-error">{integrations.error}</div> : (
            <div className="pipeline-health-list">
              <div><span>Shopify commerce</span><StatusBadge status={providerState?.shopify?.status ?? "NOT CONNECTED"} /><small>{relativeTime(providerState?.shopify?.lastSyncedAt)}</small></div>
              <div><span>Meta paid demand</span><StatusBadge status={providerState?.meta?.status ?? "NOT CONNECTED"} /><small>{providerState?.meta?.adAccounts.map((item) => item.name).join(", ") || "No selected account"}</small></div>
              {launchFeatures.tiktok ? <div><span>TikTok paid demand</span><StatusBadge status={providerState?.tiktok?.status ?? "NOT CONNECTED"} /><small>{providerState?.tiktok?.advertisers.map((item) => item.name).join(", ") || "No selected advertiser"}</small></div> : null}
              <div><span>Decision layer</span><strong>Read-only</strong><small>Sync activity never mutates campaign budgets.</small></div>
            </div>
          )}
        </aside>
      </div>

      <section className="surface-card activity-feed-card">
        <div className="surface-card-head"><div><span>Commerce events</span><h2>Recent Shopify orders</h2></div><Link className="text-action" href="/app/orders">All orders →</Link></div>
        {!shopifyConnected ? <StatePanel title="Shopify is not active." description="Reconnect the commerce source from Integrations." /> : orders.loading ? <div className="surface-loading">Loading commerce activity…</div> : orders.error ? <StatePanel tone="error" title="Commerce activity is unavailable." description={orders.error} /> : orders.data?.items.length ? (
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
        ) : <StatePanel title="No orders imported yet." description="Run historical order backfill from Integrations." />}
      </section>
    </div>
  );
}
