"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import type { IntegrationSummary, IntelligenceResponse } from "@/modules/advertising/advertising.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatNumber, relativeTime } from "@/shared/lib/format";
import { useStoreResource } from "@/shared/hooks/useStoreResource";

export function SettingsScreen() {
  const { user, store } = useSession();
  const integrations = useStoreResource<{ integrations: IntegrationSummary }>(store ? "/integrations" : null);
  const intelligence = useStoreResource<IntelligenceResponse>(store ? "/intelligence/recommendations?lookbackDays=14&limit=1" : null);

  if (!store) return <div className="feature-page"><StatePanel title="No store is selected." /></div>;

  const providerState = integrations.data?.integrations;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="System"
        title="Settings"
        description="Read-only operating defaults, connected-provider state, and the safety behavior Stride uses when it turns commerce and paid-demand evidence into recommendations."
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
            <div><dt>Last Shopify sync</dt><dd>{relativeTime(providerState?.shopifyConnection?.lastSyncedAt)}</dd></div>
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
              <div><span>Shopify</span><StatusBadge status={providerState?.shopifyConnection?.status ?? "NOT CONNECTED"} /><small>Catalog, inventory, orders, refunds, locations.</small></div>
              <div><span>Meta Ads</span><StatusBadge status={providerState?.metaConnection?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.metaConnection?.adAccounts.length)} selected ad accounts · last sync {relativeTime(providerState?.metaConnection?.lastSyncedAt)}</small></div>
              <div><span>TikTok Ads</span><StatusBadge status={providerState?.tiktokConnection?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.tiktokConnection?.advertisers.length)} selected advertisers · last sync {relativeTime(providerState?.tiktokConnection?.lastSyncedAt)}</small></div>
              <div><span>Provider money</span><strong>Never blindly blended</strong><small>Cross-provider spend/ROAS is combined only when currencies are compatible.</small></div>
            </div>
          )}
        </section>

        <section className="surface-card settings-card settings-wide-card">
          <div className="surface-card-head"><div><span>Intelligence behavior</span><h2>Auditable V1 defaults</h2></div><StatusBadge status={intelligence.data?.engine.automaticMutations ? "AUTOMATION ON" : "ADVISORY ONLY"} tone="info" /></div>
          <div className="preference-grid">
            <div><span>Automatic ad changes</span><strong>{intelligence.data?.engine.automaticMutations ? "On" : "Off"}</strong><small>Stride recommends; the merchant decides.</small></div>
            <div><span>Decision engine</span><strong>{intelligence.data?.engine.label ?? "Rules V1"}</strong><small>Evidence is exposed beside every recommendation.</small></div>
            <div><span>Mapping precision</span><strong>Evidence-backed</strong><small>Ambiguous/shared mappings downgrade to MORE DATA instead of pretending product-level attribution is exact.</small></div>
            <div><span>Supply guardrails</span><strong>Tracked inventory first</strong><small>Runway and recorded restock timing can override an otherwise efficient paid signal.</small></div>
          </div>
          <p className="data-footnote compact"><strong>Current safety boundary:</strong> Stride reads advertising state and recommends SCALE, HOLD, REDUCE, PAUSE, TEST, or MORE DATA. It does not issue provider budget/status mutations.</p>
        </section>
      </div>
    </div>
  );
}
