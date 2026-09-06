"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import type { IntegrationSummary } from "@/modules/advertising/advertising.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatNumber, relativeTime } from "@/shared/lib/format";
import { useStoreResource } from "@/shared/hooks/useStoreResource";

export function SettingsScreen() {
  const { user, store } = useSession();
  const integrations = useStoreResource<{ integrations: IntegrationSummary }>(store ? "/integrations" : null);

  if (!store) return <div className="feature-page"><StatePanel title="No store is selected." /></div>;

  const providerState = integrations.data?.integrations;

  return (
    <div className="feature-page v1-settings-page">
      <PageHeader
        eyebrow="Settings · V1 intelligence"
        title="Settings"
        description="Control inventory trust, data quality and the evidence boundaries Stride is allowed to use."
        actions={<Link className="secondary-button" href="/app/integrations">Manage integrations</Link>}
      />

      <section className="v1-settings-launch-grid">
        <Link href="/app/settings/inventory" className="v1-settings-launch-card">
          <span>Inventory Intelligence</span>
          <strong>Choose whether Shopify stock is trusted.</strong>
          <p>Disabled, Trusted or Unreliable. Inventory can never drive recommendations until the merchant explicitly trusts it.</p>
          <small>Configure →</small>
        </Link>
        <Link href="/app/settings/data-quality" className="v1-settings-launch-card">
          <span>Data Quality</span>
          <strong>See what Stride can safely conclude.</strong>
          <p>History coverage, sync freshness, mapping confidence and economics coverage become explicit blockers instead of hidden caveats.</p>
          <small>Inspect quality →</small>
        </Link>
      </section>

      <div className="settings-grid">
        <section className="surface-card settings-card">
          <div className="surface-card-head"><div><span>Business truth</span><h2>Shopify store</h2></div><SourceBadge source="SHOPIFY" /></div>
          <dl className="settings-list">
            <div><dt>Store name</dt><dd>{store.name}</dd></div>
            <div><dt>Permanent domain</dt><dd>{store.myshopifyDomain}</dd></div>
            <div><dt>Currency</dt><dd>{store.currencyCode}</dd></div>
            <div><dt>Timezone</dt><dd>{store.ianaTimezone}</dd></div>
            <div><dt>Last Shopify sync</dt><dd>{relativeTime(providerState?.shopify?.lastSyncedAt)}</dd></div>
          </dl>
          <p className="data-footnote compact">Shopify remains the neutral commerce source of truth. V1 never silently replaces Shopify revenue with provider-attributed revenue.</p>
        </section>

        <section className="surface-card settings-card">
          <div className="surface-card-head"><div><span>Merchant account</span><h2>Current session</h2></div></div>
          <dl className="settings-list">
            <div><dt>Name</dt><dd>{user?.name ?? "—"}</dd></div>
            <div><dt>Email</dt><dd>{user?.email ?? "—"}</dd></div>
            <div><dt>Store role</dt><dd>{store.role ?? "—"}</dd></div>
          </dl>
        </section>

        <section className="surface-card settings-card settings-wide-card">
          <div className="surface-card-head"><div><span>Launch providers</span><h2>Evidence sources</h2></div>{integrations.loading ? <StatusBadge status="LOADING" /> : null}</div>
          {integrations.error ? <StatePanel tone="error" title="Provider state could not be loaded." description={integrations.error} /> : (
            <div className="preference-grid">
              <div><span>Shopify</span><StatusBadge status={providerState?.shopify?.status ?? "NOT CONNECTED"} /><small>Products, inventory, orders, refunds and store economics.</small></div>
              <div><span>Meta Ads</span><StatusBadge status={providerState?.meta?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.meta?.adAccounts.length)} selected ad accounts · last sync {relativeTime(providerState?.meta?.lastSyncedAt)}</small></div>
              <div><span>TikTok</span><strong>Secondary in V1</strong><small>The existing integration can remain available, but Shopify + Meta define the launch decision workspace.</small></div>
              <div><span>Attribution boundary</span><strong>Explicit</strong><small>Meta-attributed value stays labeled as provider evidence rather than Shopify revenue.</small></div>
            </div>
          )}
        </section>

        <section className="surface-card settings-card settings-wide-card">
          <div className="surface-card-head"><div><span>Decision behavior</span><h2>Deterministic V1</h2></div><StatusBadge status="NO PREDICTIVE ML" tone="info" /></div>
          <div className="preference-grid">
            <div><span>Recommendation source</span><strong>Versioned rules</strong><small>Observed changes, comparison periods, blockers and confidence determine whether a recommendation can be emitted.</small></div>
            <div><span>Automatic Meta changes</span><strong>Off</strong><small>V1 recommends investigation or controlled tests; it does not silently mutate budgets or campaign state.</small></div>
            <div><span>ROAS / CPA targets</span><strong>Not a V1 decision input</strong><small>Stride does not pretend merchant targets are configured until an explicit persisted setting is available.</small></div>
            <div><span>Predictive optimization</span><strong>Not enabled</strong><small>Forecasting and spend optimization remain outside V1 until broader proprietary merchant data supports reliable validation.</small></div>
          </div>
        </section>
      </div>
    </div>
  );
}
