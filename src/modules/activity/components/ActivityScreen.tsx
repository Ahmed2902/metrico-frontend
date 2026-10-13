"use client";

import Link from "next/link";
import { getGoogleAdsStatus } from "@/modules/advertising/advertising.api";
import type { IntegrationSummary, SyncRun } from "@/modules/advertising/advertising.types";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { OrdersResponse } from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { launchFeatures } from "@/shared/config/features";
import { isLaunchProviderVisible } from "@/modules/analytics/launch-advertising-policy";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";

export function ActivityScreen() {
  const { store } = useSession();
  const shopifyConnected = store?.shopifyConnection?.status === "ACTIVE";
  const orders = useShopifyResource<OrdersResponse>(shopifyConnected ? "/orders?limit=20" : null);
  const integrations = useStoreResource<{ integrations: IntegrationSummary }>(store ? "/integrations" : null);
  const syncRuns = useStoreResource<{ syncRuns: SyncRun[] }>(store ? "/integrations/sync-runs?limit=50" : null);
  const googleAds = useApiResource(
    store && launchFeatures.googleAds ? `activity-google-ads:${store.id}` : null,
    () => getGoogleAdsStatus(store!.id),
  );

  if (!store) return null;

  const providerState = integrations.data?.integrations;
  const visibleSyncRuns = (syncRuns.data?.syncRuns ?? []).filter((run) => isLaunchProviderVisible(run.provider, launchFeatures));
  const googleStatus = googleAds.data?.status ?? (googleAds.loading ? "LOADING" : googleAds.error ? "UNAVAILABLE" : "NOT CONNECTED");
  const googleCustomers = googleAds.data?.selectedCustomerIds.length ?? null;
  const googleSummary = googleAds.loading
    ? "Checking Google Ads state…"
    : googleAds.error
      ? "Connection health unavailable"
      : googleAds.data
        ? `${formatNumber(googleCustomers)} selected customer${googleCustomers === 1 ? "" : "s"} · ${relativeTime(googleAds.data.lastSyncedAt)}`
        : "Not connected";
  const providerDescription = "A merchant-readable trail of commerce and provider synchronization, with live connection health for the enabled Shopify and advertising connections. Provider secrets and raw payloads stay in the backend.";

  return (
    <div className="feature-page activity-page">
      <PageHeader
        eyebrow="Monitoring"
        title="Activity"
        description={providerDescription}
        actions={<button className="secondary-button" onClick={() => { void orders.reload(); void integrations.reload(); void syncRuns.reload(); if (launchFeatures.googleAds) void googleAds.reload(); }}>Refresh activity</button>}
      />

      <section className="overview-health-row" aria-label="Source health summary">
        <div><span>Shopify</span><StatusBadge status={providerState?.shopify?.status ?? "NOT CONNECTED"} /><small>Last sync {relativeTime(providerState?.shopify?.lastSyncedAt)}</small></div>
        <div><span>Meta Ads</span><StatusBadge status={providerState?.meta?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.meta?.adAccounts.length)} selected accounts</small></div>
        {launchFeatures.tiktok ? <div><span>TikTok Ads</span><StatusBadge status={providerState?.tiktok?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.tiktok?.advertisers.length)} selected advertisers</small></div> : null}
        {launchFeatures.googleAds ? <div><span>Google Ads</span><StatusBadge status={googleStatus} /><small>{googleSummary}</small></div> : null}
        <div><span>Recent sync runs</span><strong>{formatNumber(visibleSyncRuns.length)}</strong><small>Legacy integration run feed</small></div>
        <div><span>Recent orders</span><strong>{formatNumber(orders.data?.total)}</strong><small>Shopify commerce history</small></div>
      </section>

      {launchFeatures.googleAds && googleAds.error ? (
        <div className="commerce-v2-inline-status" role="status">
          <span>Google Ads connection health could not be read. The provider is shown as unavailable, not disconnected. {googleAds.error}</span>
          <button className="text-action" type="button" onClick={() => void googleAds.reload()}>Retry Google Ads</button>
        </div>
      ) : null}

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
                    <strong>{providerLabel(run.provider)} · {run.resourceType}</strong>
                    <span>{run.mode ?? "default"} · {formatNumber(run.recordsRead)} read · {formatNumber(run.recordsWritten)} written{run.lastError ? ` · ${run.lastError}` : ""}</span>
                  </div>
                  <StatusBadge status={run.status} />
                </div>
              ))}
            </div>
          ) : <StatePanel title="No provider sync runs yet." description="Connect a provider and run its first import from Connections." />}
          <p className="data-footnote compact">This run feed shows synchronization activity for enabled connections.</p>
        </section>

        <aside className="surface-card pipeline-health-card">
          <div className="surface-card-head"><div><span>Connection health</span><h2>Data sources</h2></div><Link className="text-action" href="/app/integrations">Open →</Link></div>
          {integrations.loading ? <div className="surface-loading">Reading connection health…</div> : integrations.error ? <div className="surface-error">{integrations.error}</div> : (
            <div className="pipeline-health-list">
              <div><span>Shopify commerce</span><StatusBadge status={providerState?.shopify?.status ?? "NOT CONNECTED"} /><small>{relativeTime(providerState?.shopify?.lastSyncedAt)}</small></div>
              <div><span>Meta paid demand</span><StatusBadge status={providerState?.meta?.status ?? "NOT CONNECTED"} /><small>{providerState?.meta?.adAccounts.map((item) => item.name).join(", ") || "No selected account"}</small></div>
              {launchFeatures.tiktok ? <div><span>TikTok paid demand</span><StatusBadge status={providerState?.tiktok?.status ?? "NOT CONNECTED"} /><small>{providerState?.tiktok?.advertisers.map((item) => item.name).join(", ") || "No selected advertiser"}</small></div> : null}
              {launchFeatures.googleAds ? <div><span>Google paid demand</span><StatusBadge status={googleStatus} /><small>{googleSummary}</small></div> : null}
              <div><span>Decision layer</span><strong>Read-only</strong><small>Sync activity never mutates campaign budgets.</small></div>
            </div>
          )}
        </aside>
      </div>

      <section className="surface-card activity-feed-card">
        <div className="surface-card-head"><div><span>Commerce events</span><h2>Recent Shopify orders</h2></div><Link className="text-action" href="/app/orders">All orders →</Link></div>
        {!shopifyConnected ? <StatePanel title="Shopify is not active." description="Reconnect the commerce source from Connections." /> : orders.loading ? <div className="surface-loading">Loading commerce activity…</div> : orders.error ? <StatePanel tone="error" title="Commerce activity is unavailable." description={orders.error} /> : orders.data?.items.length ? (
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
        ) : <StatePanel title="No orders imported yet." description="Run historical order backfill from Connections." />}
      </section>
    </div>
  );
}

function providerLabel(provider: SyncRun["provider"]) {
  if (provider === "SHOPIFY") return "Shopify";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}
