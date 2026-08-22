"use client";

import { relativeTime, type ShopifyStatus } from "../shopify-api";
import { useShopifySession } from "../ShopifySession";
import { useShopifyResource } from "../useShopifyResource";

export function IntegrationsScreen() {
  const { store } = useShopifySession();
  const status = useShopifyResource<ShopifyStatus>(store ? "/status" : null);
  const shopifyConnected = store?.shopifyConnection?.status === "ACTIVE";
  const metaConnected = store?.metaConnection?.status === "ACTIVE";
  const data = status.data;

  return <>
    <div className="page-head"><div><span className="page-eyebrow">SYSTEM · DATA SOURCES</span><h1>Integrations</h1><p>Connection health, permissions, sync coverage and the exact provider data available to the intelligence layer.</p></div></div>
    <section className="integration-grid">
      <article className="integration-card">
        <div className="integration-card-head"><div><h2>Shopify</h2><p>Catalog, variants, operational inventory, orders, refunds and locations.</p></div><span className={`connection-state ${shopifyConnected ? "ok" : ""}`}>{shopifyConnected ? "● CONNECTED" : store?.shopifyConnection?.status ?? "NOT CONNECTED"}</span></div>
        {!store ? <div className="empty-state"><strong>No store selected.</strong><p>In development auth-bypass mode you can inspect this screen without signing in. Live Shopify data still requires a real account/store.</p></div> : status.loading ? <div className="panel-state">Checking Shopify…</div> : data ? <>
          <div className="integration-stats"><div><span>PRODUCTS</span><strong>{data.counts.products}</strong></div><div><span>VARIANTS</span><strong>{data.counts.variants}</strong></div><div><span>ORDERS</span><strong>{data.counts.orders}</strong></div><div><span>LOCATIONS</span><strong>{data.counts.locations}</strong></div></div>
          <div className="integration-detail-grid"><div><span>API VERSION</span><strong>{data.connection?.apiVersion ?? "—"}</strong></div><div><span>LAST SYNC</span><strong>{relativeTime(data.connection?.lastSyncedAt)}</strong></div><div><span>LAST RECONCILIATION</span><strong>{relativeTime(data.connection?.lastReconciledAt)}</strong></div><div><span>ORDER HISTORY</span><strong>{data.orderHistory?.status ?? "Not started"}</strong></div></div>
          <div className="scope-list"><span>SCOPES</span>{data.connection?.scopes.map((scope) => <code key={scope}>{scope}</code>)}</div>
          <p className="detail-note">Northstar intentionally requests Shopify read scopes. Test-data generation must not require production merchants to grant write-order permissions.</p>
        </> : <div className="empty-state"><strong>Shopify status unavailable.</strong><p>{status.error ?? "Connect Shopify, then run the initial sync."}</p></div>}
      </article>
      <article className="integration-card"><div className="integration-card-head"><div><h2>Meta</h2><p>Ad accounts, campaigns, creatives, Insights and evidence-backed product mappings.</p></div><span className={`connection-state ${metaConnected ? "ok" : ""}`}>{metaConnected ? "● CONNECTED" : "NOT CONNECTED"}</span></div><div className="empty-state"><strong>{metaConnected ? "Meta connection detected" : "Meta is the next integration layer"}</strong><p>{metaConnected ? "The advertising pages will use the Meta read model once provider sync is implemented." : "Finish Shopify validation first. Meta onboarding then adds ad hierarchy, creative context, performance Insights and product/option mapping confidence."}</p></div></article>
    </section>
  </>;
}
