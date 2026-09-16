"use client";

import Link from "next/link";
import { PerformanceTrendChart } from "@/modules/analytics/components/PerformanceTrendChart";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import { getPixelBehaviorOverview } from "@/modules/pixel/pixel.api";
import { pixelLiveRange } from "@/modules/pixel/pixel-live-range";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { getOverviewDashboard } from "../overview.api";

export function OverviewScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const dashboard = useApiResource(
    storeId ? `analytics-dashboard:${storeId}` : null,
    ({ fresh }) => getOverviewDashboard(storeId!, { fresh }),
  );
  const pixelInstalled = store?.pixelInstallation?.status === "ACTIVE";
  const liveRange = pixelLiveRange(store?.ianaTimezone ?? "UTC", 30);
  const pixelBehavior = useApiResource(
    storeId && pixelInstalled ? `overview-pixel:${storeId}:${liveRange.from}:${liveRange.to}` : null,
    () => getPixelBehaviorOverview(storeId!, liveRange),
  );

  if (!store) return null;

  if (dashboard.loading && !dashboard.data) {
    return (
      <div className="feature-page stride-v2-home">
        <PageHeader eyebrow="Workspace" title="Home" description="Loading the signals that matter right now." />
        <StatePanel title="Building your operating picture…" description="Commerce, paid media, inventory and storefront evidence are loading together." />
      </div>
    );
  }

  if (dashboard.error || !dashboard.data) {
    return (
      <div className="feature-page stride-v2-home">
        <PageHeader eyebrow="Workspace" title="Home" description="Your business pulse and the decisions that need attention." />
        <StatePanel tone="error" title="Home could not be loaded." description={dashboard.error ?? "No dashboard was returned."} action={<button className="secondary-button" onClick={() => void dashboard.reload()}>Retry</button>} />
      </div>
    );
  }

  const data = dashboard.data.overview;
  if (!data.availability.shopify.connected) {
    return (
      <div className="feature-page stride-v2-home">
        <PageHeader eyebrow="Workspace" title="Home" description="Connect Shopify first so Stride can establish business truth." />
        <StatePanel eyebrow="SHOPIFY REQUIRED" title="Connect Shopify to begin." description="Products, orders, refunds, inventory and costs establish the commerce source of truth." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} />
      </div>
    );
  }

  const current = data.commerce.current;
  const metaCurrency = data.advertising.find((item) => item.currency === data.currency) ?? null;
  const intelligence = dashboard.data.sections.intelligence;
  const inventory = dashboard.data.sections.inventory;
  const performance = dashboard.data.sections.performance;
  const recommendations = intelligence.available ? intelligence.data.recommendations : [];
  const highPriority = intelligence.available ? intelligence.data.highPriorityCount : 0;
  const behavior = pixelBehavior.data?.current;
  const pixelUnavailable = pixelInstalled && Boolean(pixelBehavior.error);
  const inventoryItems = inventory.available ? inventory.data.items.slice(0, 5) : [];

  return (
    <div className="feature-page stride-v2-home">
      <PageHeader
        eyebrow="Workspace"
        title="Home"
        description="A focused view of business performance, paid-media pressure and what deserves your attention next."
        actions={<>
          <button className="secondary-button" type="button" disabled={dashboard.loading} onClick={() => void Promise.all([dashboard.reload(), pixelBehavior.reload()])}>Refresh</button>
          <Link className="primary-button" href="/app/intelligence">Review decisions</Link>
        </>}
      />

      <section className="stride-v2-home-hero">
        <div className="stride-v2-home-primary">
          <div className="stride-v2-home-kicker">
            <i />
            <span>{store.name}</span>
            <span>·</span>
            <span>Shopify synced {relativeTime(data.availability.shopify.lastStoreSyncedAt)}</span>
          </div>
          <div className="stride-v2-home-value">
            <span>Net order value · current window</span>
            <strong>{formatMoney(current.netOrderValue, data.currency)}</strong>
            <small>{formatNumber(current.orders)} orders · {formatNumber(current.units)} units · {data.window.current.from} → {data.window.current.to}</small>
          </div>
          <div className="stride-v2-home-actions">
            <Link className="primary-button" href="/app/intelligence">Open decisions</Link>
            <Link className="secondary-button" href="/app/ads">Advertising</Link>
            <Link className="secondary-button" href="/app/products">Products</Link>
          </div>
        </div>

        <div className="stride-v2-home-signal-panel">
          <HomeSignal label="Blended MER" value={formatRatio(data.blended.current.mer)} detail="Shopify order value ÷ same-currency Meta spend" />
          <HomeSignal label="Contribution after ads" value={data.profitability.current.contributionAfterAds == null ? "Unavailable" : formatMoney(data.profitability.current.contributionAfterAds, data.currency)} detail="Based on currently covered unit costs" />
          <HomeSignal label="Meta spend" value={metaCurrency ? formatMoney(metaCurrency.current.spend, metaCurrency.currency) : "No data"} detail={metaCurrency ? `${formatNumber(metaCurrency.current.impressions)} impressions` : "Connect/sync Meta to add paid evidence"} />
          <HomeSignal
            label="Priority findings"
            value={intelligence.available ? formatNumber(highPriority) : "Unavailable"}
            detail={!intelligence.available ? "Decision intelligence could not be evaluated" : highPriority ? "High / critical findings need review" : "No urgent deterministic findings"}
          />
        </div>
      </section>

      {pixelUnavailable ? (
        <StatePanel
          tone="error"
          eyebrow="STOREFRONT EVIDENCE"
          title="Stride Pixel analytics are temporarily unavailable."
          description={pixelBehavior.error ?? "The Pixel installation is active, but its current behavior summary could not be loaded. Stride is not treating missing storefront evidence as healthy data."}
          action={<button className="secondary-button" type="button" onClick={() => void pixelBehavior.reload()}>Retry Pixel analytics</button>}
        />
      ) : null}

      {performance.available ? <PerformanceTrendChart data={performance.data} /> : <StatePanel title="Performance trend is temporarily unavailable." description="Core metrics are still available. Refresh to retry the chart series." action={<button className="secondary-button" onClick={() => void dashboard.reload()}>Retry trend</button>} />}

      <div className="stride-v2-home-grid">
        <section className="stride-v2-home-attention">
          <div className="stride-v2-section-head">
            <div><span>Priority</span><h2>What needs attention</h2></div>
            <Link className="text-action" href="/app/intelligence">Open all decisions →</Link>
          </div>
          {!intelligence.available ? (
            <StatePanel tone="error" title="Decision intelligence is unavailable." description="Commerce analytics are still available; retry from Decisions." />
          ) : recommendations.length ? (
            <div className="stride-v2-attention-list">
              {recommendations.slice(0, 5).map((item) => (
                <Link className="stride-v2-attention-row" href="/app/intelligence" key={`${item.ruleId}:${item.entityId ?? item.title}`}>
                  <span>{titleCase(item.category)}</span>
                  <div>
                    <strong>{item.title}</strong>
                    <small>{item.decisionMessage ?? item.suggestedAction}</small>
                  </div>
                  <StatusBadge status={item.decisionAction ?? item.severity} tone={item.severity === "CRITICAL" || item.severity === "HIGH" ? "danger" : item.severity === "MEDIUM" ? "warn" : "neutral"} />
                </Link>
              ))}
            </div>
          ) : (
            <StatePanel title="Nothing urgent right now." description="No current deterministic rule crossed a high-priority threshold." />
          )}
        </section>

        <aside className="stride-v2-home-health">
          <div className="stride-v2-section-head">
            <div><span>Trust</span><h2>Data health</h2></div>
            <Link className="text-action" href="/app/settings/data-quality">Details →</Link>
          </div>
          <div className="stride-v2-health-stack">
            <HealthItem
              tone={data.availability.shopify.orderHistory.syncReady ? "good" : "warn"}
              title="Shopify"
              detail={data.availability.shopify.orderHistory.syncReady ? "Business truth ready" : "Order history needs attention"}
              meta={relativeTime(data.availability.shopify.lastStoreSyncedAt)}
            />
            <HealthItem
              tone={data.availability.meta.connected ? "good" : "warn"}
              title="Meta Ads"
              detail={data.availability.meta.connected ? `${data.availability.meta.selectedAdAccounts} selected account${data.availability.meta.selectedAdAccounts === 1 ? "" : "s"}` : "Not connected"}
              meta={data.availability.meta.connected ? relativeTime(data.availability.meta.lastInsightsSyncedAt) : "—"}
            />
            <HealthItem
              tone={pixelInstalled && !pixelUnavailable ? "good" : "warn"}
              title="Stride Pixel"
              detail={!pixelInstalled ? "Not active" : pixelUnavailable ? "Analytics unavailable" : `${behavior ? formatNumber(behavior.sessions) : "Loading"} recent sessions`}
              meta={!pixelInstalled ? "—" : pixelUnavailable ? "Needs retry" : relativeTime(store.pixelInstallation?.lastEventAt)}
            />
            <HealthItem
              tone={data.availability.inventoryMode === "TRUSTED" ? "good" : "warn"}
              title="Inventory"
              detail={data.availability.inventoryMode === "TRUSTED" ? "Trusted for decisions" : "Visible, not trusted for rules"}
              meta={titleCase(data.availability.inventoryMode)}
            />
          </div>
        </aside>
      </div>

      <section className="stride-v2-home-products">
        <div className="stride-v2-section-head">
          <div><span>Products</span><h2>Supply context worth watching</h2></div>
          <Link className="text-action" href="/app/products">Open products →</Link>
        </div>
        {!inventory.available ? (
          <StatePanel title="Inventory context is unavailable." description="Products and decisions remain available." />
        ) : inventoryItems.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Product / variant</th><th>Available</th><th>30d units</th><th>Velocity</th><th>Days cover</th></tr></thead>
              <tbody>
                {inventoryItems.map((row) => (
                  <tr key={row.inventoryItemId}>
                    <td><div className="table-primary"><strong>{row.product.title}</strong><span>{row.variant.displayName ?? row.variant.title}</span></div></td>
                    <td>{formatNumber(row.available)}</td>
                    <td>{formatNumber(row.unitsSoldInWindow)}</td>
                    <td>{row.unitsPerDay.toFixed(2)}/day</td>
                    <td>{row.daysCover == null ? "Not used" : `${row.daysCover.toFixed(1)}d`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <StatePanel title="No inventory rows yet." description="Inventory-aware decisions will appear after Shopify inventory is available." />
        )}
      </section>

      <section className="v1-context-bar" aria-label="Secondary workspace tools">
        <div className="v1-context-main"><strong>More workspace tools</strong><span>Operational detail stays available without crowding the primary navigation.</span></div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Link className="secondary-button" href="/app/customers">Customers</Link>
          <Link className="secondary-button" href="/app/orders">Orders</Link>
          <Link className="secondary-button" href="/app/reports">Reports</Link>
          <Link className="secondary-button" href="/app/activity">Activity</Link>
        </div>
      </section>

      {data.profitability.excludedMetaCurrencies.length ? (
        <StatePanel eyebrow="CURRENCY ISOLATION" title="Some Meta currencies are excluded from blended economics." description={`Excluded currencies: ${data.profitability.excludedMetaCurrencies.join(", ")}. Stride does not silently convert or combine them.`} />
      ) : null}
    </div>
  );
}

function HomeSignal({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="stride-v2-home-signal"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function HealthItem({ tone, title, detail, meta }: { tone: "good" | "warn"; title: string; detail: string; meta: string }) {
  return <div className={`stride-v2-health-item ${tone}`}><i /><div><strong>{title}</strong><small>{detail}</small></div><span>{meta}</span></div>;
}
