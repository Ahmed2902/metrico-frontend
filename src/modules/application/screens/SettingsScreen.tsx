"use client";

import { useShopifySession } from "../ShopifySession";

export function SettingsScreen() {
  const { store } = useShopifySession();

  return <>
    <div className="page-head"><div><span className="page-eyebrow">SYSTEM</span><h1>Settings</h1><p>Store-level preferences that affect calculations and notifications.</p></div></div>
    <div className="product-detail-grid">
      <section className="detail-card"><h2>Store defaults</h2><div className="detail-kpis"><div><span>TIMEZONE</span><strong>{store?.ianaTimezone ?? "—"}</strong></div><div><span>CURRENCY</span><strong>{store?.currencyCode ?? "—"}</strong></div><div><span>SYNC</span><strong>Daily</strong></div></div><div className="detail-note">Timezone and currency come from Shopify when a store is connected. Manual overrides should be explicit rather than silently diverging from provider truth.</div></section>
      <section className="detail-card"><h2>Intelligence preferences</h2><div className="empty-state"><strong>Keep V1 conservative</strong><p>V1 remains advisory. Merchant-configurable risk tolerance, lead-time overrides, alert thresholds, and automatic ad actions can be added later without changing the core navigation.</p></div></section>
    </div>
  </>;
}
