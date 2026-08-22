"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";

export function SettingsScreen() {
  const { user, store } = useSession();

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="System"
        title="Settings"
        description="Store identity and product behavior that should remain explicit rather than silently diverging from Shopify."
      />

      <div className="settings-grid">
        <section className="surface-card settings-card">
          <div className="surface-card-head"><div><span>Store defaults</span><h2>Shopify source of truth</h2></div>{store ? <StatusBadge status="SYNCED FROM SHOPIFY" tone="good" /> : null}</div>
          <dl className="settings-list">
            <div><dt>Store name</dt><dd>{store?.name ?? "No store selected"}</dd></div>
            <div><dt>Permanent domain</dt><dd>{store?.myshopifyDomain ?? "—"}</dd></div>
            <div><dt>Currency</dt><dd>{store?.currencyCode ?? "—"}</dd></div>
            <div><dt>Timezone</dt><dd>{store?.ianaTimezone ?? "—"}</dd></div>
            <div><dt>Shopify status</dt><dd><StatusBadge status={store?.shopifyConnection?.status ?? "NOT CONNECTED"} /></dd></div>
          </dl>
          <p className="data-footnote compact">Currency and timezone come from Shopify. Manual overrides should be introduced only when a calculation explicitly needs them.</p>
          <Link className="text-action" href="/app/integrations">Manage Shopify connection →</Link>
        </section>

        <section className="surface-card settings-card">
          <div className="surface-card-head"><div><span>Merchant account</span><h2>Current session</h2></div></div>
          <dl className="settings-list">
            <div><dt>Name</dt><dd>{user?.name ?? "—"}</dd></div>
            <div><dt>Email</dt><dd>{user?.email ?? "—"}</dd></div>
            <div><dt>Store role</dt><dd>{store?.memberships[0]?.role ?? "—"}</dd></div>
          </dl>
        </section>

        <section className="surface-card settings-card settings-wide-card">
          <div className="surface-card-head"><div><span>Intelligence behavior</span><h2>Conservative V1 defaults</h2></div><StatusBadge status="ADVISORY ONLY" tone="info" /></div>
          <div className="preference-grid">
            <div><span>Automatic ad changes</span><strong>Off</strong><small>Northstar recommends; the merchant decides.</small></div>
            <div><span>Inventory evidence</span><strong>Provider truth</strong><small>Tracked state and Shopify quantities remain explicit.</small></div>
            <div><span>Mapping precision</span><strong>Evidence-backed</strong><small>Product / option / variant scope is never invented.</small></div>
            <div><span>Forecasting</span><strong>Auditable first</strong><small>Rule-based features before opaque model behavior.</small></div>
          </div>
        </section>
      </div>
    </div>
  );
}
