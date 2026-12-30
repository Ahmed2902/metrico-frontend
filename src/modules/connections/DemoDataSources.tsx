"use client";

import type { ReactNode } from "react";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { BostaConnectionCard } from "@/modules/couriers/BostaConnectionCard";
import { PaymentGatewayCards } from "@/modules/payments/PaymentGatewayCards";
import { getSyncHealth, type SyncHealth, type SyncProvider } from "@/modules/business-performance/business-performance.api";
import { useSession } from "@/modules/session/SessionProvider";
import { lockedReason } from "@/modules/team/roles";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { formatNumber, relativeTime } from "@/shared/lib/format";
import styles from "@/modules/integrations/tracking-workspace.module.css";
import { demoSourceState } from "./demo-sources.model";
import { SourceCard } from "./SourceCard";
import { SourceSteps, type SourceStep } from "./SourceSteps";

/* The Data sources of the demo store: the same cards as the real page, with their buttons there to be seen but locked. State and last sync come from the demo store's own
   sync health, so this page agrees with the others. The real store's connections are never read here. */

type Summary = { catalog: { products: number; variants: number }; commerce: { orders: number } };
type Channel = { provider: SyncProvider; id: string; channel: string; name: string; logo: string; reads: string; chooseTitle: string; chosen: string; chooseBody: string; healthTitle: string; healthBody: string; actions: { connect: string; choose: string; disconnect: string; refresh: string } };

const CHANNELS: Channel[] = [
  { provider: "TIKTOK", id: "tiktok-integration", channel: "tiktok", name: "TikTok", logo: "/brand/providers/tiktok.svg", reads: "Ad spend and performance, and store events shared with TikTok.", chooseTitle: "Choose your ad account and pixel", chosen: "1 ad account, pixel live", chooseBody: "1 selected ad account", healthTitle: "Check event delivery", healthBody: "Live event sharing is on. Metrico has read campaign reports from this ad account.", actions: { connect: "Connect TikTok", choose: "Change ad account", disconnect: "Disconnect TikTok account", refresh: "Refresh campaign reports" } },
  { provider: "GOOGLE_ADS", id: "google-ads-integration", channel: "google", name: "Google Ads", logo: "/brand/providers/google-ads.svg", reads: "Ad spend, conversions and attribution as Google reports them. Not Shopify orders or revenue.", chooseTitle: "Choose the accounts to include", chosen: "1 account selected", chooseBody: "1 account selected.", healthTitle: "Bring in your data", healthBody: "Conversions and value are what Google reports. Metrico never shows them as Shopify orders or revenue.", actions: { connect: "Connect Google Ads", choose: "Refresh accounts", disconnect: "Disconnect", refresh: "Sync recent 35 days" } },
  { provider: "META", id: "meta-integration", channel: "meta", name: "Meta", logo: "/brand/providers/meta.svg", reads: "Ad spend and performance, and Shopify purchases shared with Meta.", chooseTitle: "Choose your ad account and pixel", chosen: "1 ad account, pixel live", chooseBody: "1 selected ad account", healthTitle: "Check event delivery", healthBody: "Live purchase sharing is on. Metrico has read campaign reports from this ad account.", actions: { connect: "Connect Meta", choose: "Change ad account", disconnect: "Disconnect Meta account", refresh: "Refresh campaign reports" } },
];

const Locked = ({ children, primary = false }: { children: ReactNode; primary?: boolean }) => <button type="button" className={primary ? "primary-button" : "secondary-button"} disabled title={lockedReason()}>{children}</button>;
const Why = () => <p className="mx-note" style={{ margin: 0 }} data-testid="source-locked">{lockedReason()}</p>;

function AdSource({ channel: c, health }: { channel: Channel; health: SyncHealth }) {
  const s = demoSourceState(health, c.provider);
  const last = s.lastSync ? relativeTime(s.lastSync) : null;
  const steps: SourceStep[] = [
    { id: "connect", title: `Connect your ${c.name} account`, summary: "Connected", state: s.connected ? "done" : "current", body: s.connected ? <><p className="mx-note" style={{ margin: 0 }}>{c.name} is connected.</p><div className={styles.actions}><Locked>{c.actions.disconnect}</Locked></div></>
      : <><p>Connect your account, then choose this store’s ad account.</p><div className={styles.actions}><Locked primary>{c.actions.connect}</Locked></div></> },
    { id: "choose", title: c.chooseTitle, summary: c.chosen, state: s.connected ? "done" : "later", body: s.connected ? <><p>{c.chooseBody}</p><div className={styles.actions}><Locked>{c.actions.choose}</Locked></div></> : <p className="mx-note" style={{ margin: 0 }}>Connect your {c.name} account first.</p> },
    { id: "health", title: c.healthTitle, summary: last ? `Reports refreshed ${last === "Just now" ? "just now" : last}` : null, state: !s.connected ? "later" : last ? "done" : "current", body: s.connected ? <><p>{c.healthBody}</p><div className={styles.actions}><Locked>{c.actions.refresh}</Locked></div></> : <p className="mx-note" style={{ margin: 0 }}>Choose an ad account first.</p> },
  ];
  return (
    <SourceCard id={c.id} testId={`source-${c.channel}`} ariaLabel={`${c.name} connection`} logo={c.logo} channel={c.channel} name={c.name} reads={c.reads} badges={s.badges} lastSynced={s.connected ? last : undefined}>
      {s.problem ? <p className="mx-note" style={{ margin: 0 }}>{s.problem}</p> : null}
      <SourceSteps label={`${c.name} setup`} steps={steps} />
      <Why />
    </SourceCard>
  );
}

function ShopifySource({ health }: { health: SyncHealth }) {
  const s = demoSourceState(health, "SHOPIFY");
  const summary = useStoreResource<Summary>("/integrations/shopify/summary");
  return (
    <SourceCard id="shopify-integration" testId="source-shopify" ariaLabel="Shopify connection" logo="/brand/providers/shopify.svg" channel="shopify" name="Shopify" reads="Orders, products, refunds and stock." badges={s.badges} lastSynced={s.connected ? (s.lastSync ? relativeTime(s.lastSync) : null) : undefined}>
      <p><strong>Demo store</strong></p>
      {s.problem ? <p className="mx-note" style={{ margin: 0 }}>{s.problem}</p> : null}
      <div className="shopify-sync-card">
        {summary.data ? (
          <div className="sync-facts">
            <span><strong>{formatNumber(summary.data.catalog.products)}</strong> products</span>
            <span><strong>{formatNumber(summary.data.catalog.variants)}</strong> variants</span>
            <span><strong>{formatNumber(summary.data.commerce.orders)}</strong> orders in the last 30 days</span>
          </div>
        ) : null}
        <Locked primary>Sync all Shopify data</Locked>
        <p>Products, inventory, orders and refunds. Past orders are read again too, with how each one was paid.</p>
      </div>
      <Locked>Disconnect Shopify</Locked>
      <Why />
    </SourceCard>
  );
}

export function DemoDataSources() {
  const { store } = useSession();
  const health = useApiResource(store ? `sync-health:${store.id}` : null, () => getSyncHealth(store!.id));
  return (
    <div className={styles.grid} data-testid="demo-sources">
      {health.data ? (
        <>
          <ShopifySource health={health.data} />
          {CHANNELS.map((c) => <AdSource key={c.provider} channel={c} health={health.data!} />)}
        </>
      ) : health.error ? (
        <StatePanel tone="error" title="The demo connections could not be loaded." description={health.error} action={<button type="button" className="secondary-button" onClick={() => void health.reload()}>Try again</button>} />
      ) : <p className="mx-note" role="status">Loading the demo connections…</p>}
      <BostaConnectionCard />
      <PaymentGatewayCards />
    </div>
  );
}
