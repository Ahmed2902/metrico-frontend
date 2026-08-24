"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import type { IntegrationSummary } from "@/modules/advertising/advertising.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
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
    <div className="feature-page">
      <PageHeader
        eyebrow="System"
        title="Settings"
        description="Store defaults, provider state, and the current safety boundaries of the Stride workspace."
        actions={<Link className="secondary-button" href="/app/integrations">Manage integrations</Link>}
      />

      <div className="settings-grid">
        <section className="surface-card settings-card">
          <div className="surface-card-head"><div><span>Store defaults</span><h2>Shopify source of truth</h2></div><StatusBadge status={store.shopifyConnection?.status ?? "NOT CONNECTED"} /></div>
          <dl className="settings-list">
            <div><dt>Store name</dt><dd>{store.name}</dd></div>
            <div><dt>Permanent domain</dt><dd>{store.myshopifyDomain}</dd></div>
            <div><dt>Currency</dt><dd>{store.currencyCode}</dd></div>
            <div><dt>Timezone</dt><dd>{store.ianaTimezone}</dd></div>
            <div><dt>Last Shopify sync</dt><dd>{relativeTime(providerState?.shopify?.lastSyncedAt)}</dd></div>
          </dl>
          <p className="data-footnote compact">Store currency and timezone come from Shopify. Stride does not silently replace provider truth with local guesses.</p>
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
          <div className="surface-card-head"><div><span>Connected providers</span><h2>Current data ownership</h2></div>{integrations.loading ? <StatusBadge status="LOADING" /> : null}</div>
          {integrations.error ? <StatePanel tone="error" title="Provider state could not be loaded." description={integrations.error} /> : (
            <div className="preference-grid">
              <div><span>Shopify</span><StatusBadge status={providerState?.shopify?.status ?? "NOT CONNECTED"} /><small>Catalog, inventory, orders, refunds, locations.</small></div>
              <div><span>Meta Ads</span><StatusBadge status={providerState?.meta?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.meta?.adAccounts.length)} selected ad accounts · last sync {relativeTime(providerState?.meta?.lastSyncedAt)}</small></div>
              <div><span>TikTok Ads</span><StatusBadge status={providerState?.tiktok?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.tiktok?.advertisers.length)} selected advertisers · last sync {relativeTime(providerState?.tiktok?.lastSyncedAt)}</small></div>
              <div><span>Provider money</span><strong>Never blindly blended</strong><small>Provider-specific currency remains explicit throughout the current workspace.</small></div>
            </div>
          )}
        </section>

        <section className="surface-card settings-card settings-wide-card">
          <div className="surface-card-head"><div><span>Intelligence behavior</span><h2>Recommendation preview</h2></div><StatusBadge status="NOT ENABLED" tone="info" /></div>
          <div className="preference-grid">
            <div><span>Automatic ad changes</span><strong>Off</strong><small>Current provider integrations are read-only from the Stride workspace.</small></div>
            <div><span>Decision engine</span><strong>Not enabled</strong><small>The recommendation UI stays visible without calling its API.</small></div>
            <div><span>Mapping precision</span><strong>Evidence-backed</strong><small>Provider mapping data can still be synced and inspected independently.</small></div>
            <div><span>Future guardrails</span><strong>Merchant review first</strong><small>The planned decision layer remains advisory rather than silently mutating providers.</small></div>
          </div>
          <p className="data-footnote compact"><strong>Current boundary:</strong> recommendation surfaces are previews only. No recommendation endpoint is called from Settings, Overview, Products, or Recommendations.</p>
        </section>
      </div>
    </div>
  );
}
