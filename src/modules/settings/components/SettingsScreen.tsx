"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import type { IntegrationSummary } from "@/modules/advertising/advertising.types";
import { launchFeatures } from "@/shared/config/features";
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
        eyebrow="Workspace"
        title="Settings"
        description="Store configuration, evidence readiness, and decision boundaries."
        actions={<Link className="secondary-button" href="/app/integrations">Manage integrations</Link>}
      />

      <section className="v1-settings-launch-grid">
        <Link href="/app/settings/inventory" className="v1-settings-launch-card">
          <span>Inventory trust</span>
          <strong>Set Shopify inventory trust.</strong>
          <p>Controls whether current stock can influence deterministic decision rules.</p>
          <small>Configure →</small>
        </Link>
        <Link href="/app/settings/data-quality" className="v1-settings-launch-card">
          <span>Data quality</span>
          <strong>Review evidence readiness.</strong>
          <p>History, freshness, mapping, and economics coverage in one place.</p>
          <small>Inspect →</small>
        </Link>
      </section>

      <div className="settings-grid">
        <section className="surface-card settings-card">
          <div className="surface-card-head"><div><span>Commerce</span><h2>Shopify store</h2></div><SourceBadge source="SHOPIFY" /></div>
          <dl className="settings-list">
            <div><dt>Store name</dt><dd>{store.name}</dd></div>
            <div><dt>Permanent domain</dt><dd>{store.myshopifyDomain}</dd></div>
            <div><dt>Currency</dt><dd>{store.currencyCode}</dd></div>
            <div><dt>Timezone</dt><dd>{store.ianaTimezone}</dd></div>
            <div><dt>Last Shopify sync</dt><dd>{relativeTime(providerState?.shopify?.lastSyncedAt)}</dd></div>
          </dl>
          <p className="data-footnote compact">Shopify remains the commerce source of truth; provider-attributed revenue stays separately labelled.</p>
        </section>

        <section className="surface-card settings-card">
          <div className="surface-card-head"><div><span>Account</span><h2>Current session</h2></div></div>
          <dl className="settings-list">
            <div><dt>Name</dt><dd>{user?.name ?? "—"}</dd></div>
            <div><dt>Email</dt><dd>{user?.email ?? "—"}</dd></div>
            <div><dt>Store role</dt><dd>{store.role ?? "—"}</dd></div>
          </dl>
        </section>

        <section className="surface-card settings-card settings-wide-card">
          <div className="surface-card-head"><div><span>Sources</span><h2>Providers</h2></div>{integrations.loading ? <StatusBadge status="LOADING" /> : null}</div>
          {integrations.error ? <StatePanel tone="error" title="Provider state could not be loaded." description={integrations.error} /> : (
            <div className="preference-grid">
              <div><span>Shopify</span><StatusBadge status={providerState?.shopify?.status ?? "NOT CONNECTED"} /><small>Products, inventory, orders, refunds, and store economics.</small></div>
              <div><span>Meta Ads</span><StatusBadge status={providerState?.meta?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.meta?.adAccounts.length)} selected ad accounts · synced {relativeTime(providerState?.meta?.lastSyncedAt)}</small></div>
              {launchFeatures.tiktok ? <div><span>TikTok</span><StatusBadge status={providerState?.tiktok?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.tiktok?.advertisers.length)} selected advertisers · synced {relativeTime(providerState?.tiktok?.lastSyncedAt)}</small></div> : null}
              <div><span>Attribution boundary</span><strong>Source-labelled</strong><small>Provider-attributed value never replaces Shopify commerce truth.</small></div>
            </div>
          )}
        </section>

        <section className="surface-card settings-card settings-wide-card">
          <div className="surface-card-head"><div><span>Policy</span><h2>Decision behavior</h2></div><StatusBadge status="DETERMINISTIC" tone="info" /></div>
          <div className="preference-grid">
            <div><span>Recommendation source</span><strong>Versioned rules</strong><small>Observed evidence, comparison windows, blockers, and confidence control findings.</small></div>
            <div><span>Meta writes</span><strong>Tracking setup only</strong><small>Optional tracking-parameter changes require preview and explicit approval. Budgets, bids, targeting, schedules, and delivery stay untouched.</small></div>
            <div><span>ROAS / CPA targets</span><strong>Not configured</strong><small>No merchant target is assumed until a persisted setting exists.</small></div>
            <div><span>Forecasting</span><strong>Disabled</strong><small>Current recommendations remain historical and deterministic rather than predictive.</small></div>
          </div>
        </section>
      </div>
    </div>
  );
}
