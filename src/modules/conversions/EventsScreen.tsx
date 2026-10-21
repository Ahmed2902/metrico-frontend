"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getBillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { launchFeatures } from "@/shared/config/features";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { storeApi } from "@/shared/lib/store-api";
import { relativeTime } from "@/shared/lib/format";
import { TrackingDisclosure, TrackingNavigation, MerchantAction } from "@/modules/integrations/components/TrackingWorkspace";
import { PixelOperationalHealthPanel } from "@/modules/pixel/components/PixelOperationalHealthPanel";
import { AdvertisingReconciliationPanel } from "@/modules/integrations/components/AdvertisingReconciliationPanel";
import styles from "@/modules/integrations/tracking-workspace.module.css";
import { SignalQualityPanel, type SignalHealth } from "./SignalQualityPanel";
import { ConversionDeliveryPanel } from "./ConversionDeliveryPanel";
import { providerNames, type AdProvider } from "./conversions.api";
import { deliveryCategories, eventActivity, summarizeEventDelivery } from "./event-summary";

export function EventsScreen() {
  const { store } = useSession();
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const billing = useApiResource(store ? `billing:${store.id}` : null, () => getBillingState(store!.id));
  const active = billing.data?.accessActive === true;
  const health = useApiResource(store && active ? `signals:${store.id}` : null, () => storeApi<SignalHealth>(store!.id, "/conversion-delivery/signal-health"));
  const monitoring = useApiResource(store && active && canManage ? `delivery-health:${store.id}` : null,
    () => storeApi<{ items: Array<{ provider: AdProvider; alerts: string[] }> }>(store!.id, "/conversion-delivery/delivery-health"));
  const [selection, setSelection] = useState<AdProvider | "">("");
  const [advanced, setAdvanced] = useState(false);
  const providers = health.data?.providers.filter(p => (launchFeatures.tiktok || p.provider !== "TIKTOK") && (launchFeatures.googleAds || p.provider !== "GOOGLE_ADS")) ?? [];
  const provider = providers.find(p => p.provider === selection) ?? providers.find(p => p.destinations.some(d => d.active)) ?? providers[0];
  const summary = summarizeEventDelivery(provider?.facts ?? []);
  const reload = health.reload;
  const reloadMonitoring = monitoring.reload;
  useEffect(() => {
    if (!active || !store) return;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") { void reload(); if (canManage) void reloadMonitoring(); } }, summary.waiting ? 15000 : 60000);
    return () => window.clearInterval(timer);
  }, [active, store, summary.waiting, reload, canManage, reloadMonitoring]);
  useEffect(() => {
    const openAdvanced = () => { if (["#advanced-events", "#signal-quality"].includes(window.location.hash)) setAdvanced(true); };
    openAdvanced(); window.addEventListener("hashchange", openAdvanced);
    return () => window.removeEventListener("hashchange", openAdvanced);
  }, []);
  const destinationLink = `/app/integrations#${provider?.provider === "TIKTOK" ? "tiktok-integration" : provider?.provider === "GOOGLE_ADS" ? "google-ads-integration" : "meta-integration"}`;
  const operationalIssue = Boolean(monitoring.data?.items.find(item => item.provider === provider?.provider)?.alerts.length);
  const monitoringUnavailable = canManage && Boolean(monitoring.error);
  const live = provider?.destinations.some(d => d.active && (d.deliveryMode ?? "LIVE") === "LIVE");
  const preview = provider?.destinations.some(d => d.active && d.deliveryMode === "SHADOW");
  const connectionIssue = provider?.connection && (provider.connection.tokenExpired || provider.connection.permissionAvailable === false || !["ACTIVE", "NOT_CONNECTED"].includes(provider.connection.status));
  const latest = provider?.facts.flatMap(f => f.lastDelivery ? [f.lastDelivery] : []).sort().at(-1);
  const activity = provider ? eventActivity(provider, health.data?.commercePurchases ?? 0) : [];
  const maxObserved = Math.max(1, ...activity.map(row => row.observed));
  function details() { setAdvanced(true); window.setTimeout(() => document.getElementById("advanced-events")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0); }
  return <div className={`feature-page ${styles.page}`}>
    <PageHeader eyebrow="Tracking" title="Events" description="See what your store records and what each ad platform receives." actions={<button className="secondary-button" disabled={health.loading} onClick={() => { void health.reload(); if (canManage) void monitoring.reload(); }}>Refresh events</button>} />
    <TrackingNavigation current="events" />
    {!store ? <StatePanel title="Connect your Shopify store first." action={<Link href="/app/integrations" className="primary-button">Open Connections</Link>} />
      : billing.error ? <StatePanel tone="error" title="We couldn’t check event access." action={<button className="secondary-button" onClick={() => void billing.reload()}>Try again</button>} />
        : billing.loading ? <p role="status">Checking your plan…</p>
          : !active ? <StatePanel title="An active plan is needed to view event delivery." action={<Link href="/app/billing" className="primary-button">Review plan</Link>} />
            : <>
              {store.pixelInstallation?.status !== "ACTIVE" ? <MerchantAction title="Enable storefront tracking" steps={["Open Connections and choose Enable tracking on the Metrico Pixel card.", "Visit your store and a product after allowing the relevant privacy choices."]} after="Permitted storefront activity will appear here. Shopify orders and platform delivery have separate requirements."><Link className="primary-button" href="/app/integrations#pixel-integration">Enable tracking</Link></MerchantAction> : null}
              {health.error ? <StatePanel tone="error" title="Events could not be loaded." description={health.error} action={<button className="secondary-button" onClick={() => void health.reload()}>Try again</button>} /> : health.loading && !health.data ? <p role="status">Loading event activity…</p> : null}
              {provider ? <div className={styles.section}>
                <div className={styles.toolbar}><label className={styles.field}><span>Ad platform</span><select aria-label="Event platform" value={provider.provider} onChange={e => setSelection(e.target.value as AdProvider)}>{providers.map(p => <option key={p.provider} value={p.provider}>{providerNames[p.provider]}</option>)}</select></label><p className={styles.muted}>Last 30 days · Test deliveries excluded</p></div>
                <section className={styles.card} aria-label="Event sharing status">
                  <div className={styles.cardHeader}><div><h2>{connectionIssue || summary.failed || operationalIssue ? "Event sharing needs your attention" : preview && !live ? "Preview is on" : !live ? "Event sharing is not live" : summary.received ? `Events are reaching ${providerNames[provider.provider]}` : "Waiting for eligible customer activity"}</h2><p>Last successful delivery: {latest ? relativeTime(latest) : "None recorded yet"}</p></div><StatusBadge status={connectionIssue || summary.failed || operationalIssue ? "Needs attention" : monitoringUnavailable ? "Delivery check unavailable" : preview && !live ? "Preview only" : live ? "Live sharing enabled" : "Not sharing"} tone={connectionIssue || summary.failed || operationalIssue || monitoringUnavailable ? "warn" : live && summary.received ? "good" : "neutral"} /></div>
                  {monitoringUnavailable ? <StatePanel tone="error" title="Delivery monitoring could not be loaded." description="The activity counts below remain available, but the operational delivery check is unavailable." action={<button className="secondary-button" onClick={() => void monitoring.reload()}>Retry delivery check</button>} /> : null}
                  {operationalIssue ? <p role="status" className={styles.notice}>Purchase delivery needs attention. Review the connection and waiting events under Advanced details. <button className="secondary-button" onClick={details}>Review delivery details</button></p> : null}
                  <dl className={styles.metrics}><div><dt>Received by platform</dt><dd>{summary.received.toLocaleString()}</dd></div><div><dt>Waiting to send</dt><dd>{summary.waiting.toLocaleString()}</dd></div><div><dt>Needs attention</dt><dd>{summary.failed.toLocaleString()}</dd></div></dl>
                  {connectionIssue ? <MerchantAction title={`Restore your ${providerNames[provider.provider]} connection`} steps={["Open the platform’s connection card and choose Reconnect or Update account access.", "Approve the requested access using the account that manages this store’s ads and pixel."]} after="Metrico will check access again before retrying eligible events."><Link href={destinationLink} className="primary-button">Review connection</Link></MerchantAction>
                    : !live ? <MerchantAction title={preview ? "Enable live sharing when you’re ready" : "Choose a pixel for this platform"} steps={["Open the platform card in Connections and finish ad account and pixel selection.", "Review other tracking apps using the same pixel, then explicitly enable live sharing."]} after="Future eligible events can be sent. Preview records are not platform acknowledgements."><Link href={destinationLink} className="primary-button">{preview ? "Review sharing setup" : "Choose a pixel"}</Link></MerchantAction>
                      : summary.failed ? <p className={styles.notice}>Some events could not be sent. <button className="secondary-button" onClick={details}>Review delivery details</button> Metrico retries temporary failures automatically.</p> : null}
                  <p className={styles.muted}>Received means the platform accepted the event. It does not confirm customer matching or ad attribution.</p>
                  {live && provider.provider !== "GOOGLE_ADS" && provider.destinations.some(d => d.active && !d.funnelEvents) ? <MerchantAction title={canManage ? "Enable product, cart and checkout event sharing" : "Ask an owner to enable storefront event sharing"} steps={["Open Advanced details and find this platform’s sharing settings.", "After checking for overlapping trackers, enable storefront funnel events and select Metrico as the app sharing them."]} after="Later eligible product views, cart additions and checkout starts can be queued for this platform."><button className="secondary-button" onClick={details}>Review sharing settings</button></MerchantAction> : null}
                </section>
                <div className={styles.grid}>
                  <section className={styles.card}><h2>Delivery results</h2><DeliveryDonut summary={summary} /><p className={styles.muted}>Each recorded delivery appears once in this chart for the selected platform. Preview and excluded events are not counted as received.</p></section>
                  <section className={styles.card}><h2>Store activity</h2><div className={styles.tableWrap}><table className={styles.table}><caption>Observed activity and received deliveries are different measures. Visits blocked before collection cannot be counted. Purchases come from Shopify; organic orders can correctly remain unsent.</caption><thead><tr><th>Event</th><th>Recorded</th><th>Received</th></tr></thead><tbody>{activity.map(row => <tr key={row.eventName}><td>{row.label}<div className={styles.volume} aria-hidden="true"><svg viewBox="0 0 100 4" preserveAspectRatio="none"><rect width={row.observed / maxObserved * 100} height="4" /></svg></div></td><td>{row.observed.toLocaleString()}</td><td>{row.received.toLocaleString()}</td></tr>)}</tbody></table></div></section>
                </div>
                {!health.data?.enhancedMatchingApproved ? <p className={styles.notice}>Customer matching is waiting for Shopify approval. There is nothing for you to enable for that approval right now. Other permitted event sharing can still operate.</p> : provider.destinations.some(d => d.active && !d.enhancedMatching) ? <p className={styles.notice}>Optional: enable permitted customer matching under Advanced details if you want to share approved customer identifiers. <button className="secondary-button" onClick={details}>Review matching settings</button></p> : null}
                {provider.destinations.some(d => d.active && d.browserEvents) ? <MerchantAction title="Enable the app embed for Meta browser pairing" steps={["In Shopify’s theme editor, open App embeds for the published theme.", "Enable Metrico browser signals and click Save."]} after="The embed can attempt browser pairing when consent and browser access permit. This page does not verify the theme setting."><Link className="secondary-button" href="/app/integrations#pixel-integration">Open embed instructions</Link></MerchantAction> : null}
                <p className={styles.muted}>Completed checkouts, including cash on delivery, count as booked order value and estimated profit. Confirmed cancellations, returns and refunds adjust reporting; they do not create another Purchase event.</p>
              </div> : health.data ? <StatePanel title="No event-sharing channels are available yet." action={<Link className="primary-button" href="/app/integrations">Open Connections</Link>} /> : null}
              <section id="advanced-events" className={styles.section} aria-label="Advanced event details">
                <button className="secondary-button" aria-expanded={advanced} aria-controls="event-details" onClick={() => setAdvanced(!advanced)}>{advanced ? "Hide advanced details" : "Advanced details"}</button>
                {advanced ? <div id="event-details" className={styles.section}>
                  <SignalQualityPanel key={`signals:${store.id}`} />
                  <TrackingDisclosure title="Recent delivery records"><ConversionDeliveryPanel view="activity" key={`activity:${store.id}`} /></TrackingDisclosure>
                  <TrackingDisclosure title="Storefront collection details"><PixelOperationalHealthPanel key={store.id} /></TrackingDisclosure>
                  {canManage ? <TrackingDisclosure title="Campaign report refresh details"><AdvertisingReconciliationPanel key={store.id} /></TrackingDisclosure> : null}
                </div> : null}
              </section>
            </>}
  </div>;
}

function DeliveryDonut({ summary }: { summary: ReturnType<typeof summarizeEventDelivery> }) {
  const circumference = 2 * Math.PI * 42;
  let offset = 0;
  return <div className={styles.chart}>
    <svg viewBox="0 0 110 110" role="img" aria-label={summary.total ? `${summary.total} recorded event deliveries. Counts are listed beside the chart.` : "No recorded deliveries yet"}>
      <circle cx="55" cy="55" r="42" fill="none" strokeWidth="10" className={styles.track} />
      {deliveryCategories.map(category => { const length = summary.total ? summary[category.key] / summary.total * circumference : 0; const previous = offset; offset += length; return <circle key={category.key} cx="55" cy="55" r="42" fill="none" strokeWidth="10" className={styles[category.key]} strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-previous} transform="rotate(-90 55 55)" />; })}
      <text x="55" y="54" textAnchor="middle" className={styles.chartTotal}>{summary.total.toLocaleString()}</text><text x="55" y="66" textAnchor="middle" className={styles.chartCaption}>{summary.total ? "recorded deliveries" : "waiting for activity"}</text>
    </svg>
    <ul className={styles.legend}>{deliveryCategories.map(category => <li key={category.key}><span aria-hidden="true" className={`${styles.dot} ${styles[category.key]}`} /><span>{category.label}</span><strong>{summary[category.key].toLocaleString()}</strong></li>)}</ul>
  </div>;
}
