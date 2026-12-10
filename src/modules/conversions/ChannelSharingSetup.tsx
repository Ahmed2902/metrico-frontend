"use client";

import Link from "next/link";
import { useState } from "react";
import { beginGoogleAdsInstall } from "@/modules/advertising/advertising.api";
import { getBillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { openProviderAuthorization } from "@/modules/shopify/shopify-app";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { storeApi } from "@/shared/lib/store-api";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { MerchantAction } from "@/modules/integrations/components/TrackingWorkspace";
import styles from "@/modules/integrations/tracking-workspace.module.css";
import { disableConversionDestination, beginMetaPurchaseSharingPermission, enableManagedConversionDestination, getConversionDestinations,
  getManagedConversionOptions, providerNames, type AdProvider, type Destination } from "./conversions.api";

export function ChannelSharingSetup({ provider, onChange }: { provider: AdProvider; onChange?: () => void | Promise<unknown> }) {
  const { store } = useSession();
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const billing = useApiResource(store ? `billing:${store.id}` : null, () => getBillingState(store!.id));
  const allowed = (provider === "TIKTOK" || provider === "META") && billing.data?.accessActive === true &&
    (billing.data.entitlements.serverSideConversions === "ALL_CONFIGURED_PROVIDERS" || billing.data.essentialsAdProvider === provider);
  // TikTok keeps its original cache key so the TikTok panel and this setup share one read.
  const destinations = useApiResource(store && allowed ? `conversion-destinations:${store.id}${provider === "TIKTOK" ? "" : `:${provider}`}` : null, () => getConversionDestinations(store!.id, [provider]));
  const options = useApiResource(store && allowed && canManage ? `conversion-setup:${store.id}:${provider}` : null, () => getManagedConversionOptions(store!.id, provider));
  const [selection, setSelection] = useState("");
  const [changing, setChanging] = useState(false);
  const [ownershipReviewed, setOwnershipReviewed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const destination = destinations.data?.items.find(d => d.provider === provider && d.status === "ACTIVE");
  const name = providerNames[provider];
  const mode = destination?.configJson?.deliveryMode ?? "LIVE";
  const unavailable = options.data;

  async function perform(work: () => Promise<void>) {
    if (!store || !canManage || busy) return;
    setBusy(true); setError(null); setMessage(null);
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : "Setup could not be saved. Try again."); }
    finally { setBusy(false); }
  }
  async function savePixel() {
    if (!store || !selection || !options.data?.options.some(o => o.id === selection)) return;
    await perform(async () => {
      const saved = await enableManagedConversionDestination(store.id, provider, selection);
      setChanging(false); setOwnershipReviewed(false);
      setMessage((saved.configJson?.deliveryMode ?? "LIVE") === "LIVE"
        ? "Pixel selected. Live sharing is already enabled for this destination."
        : "Pixel selected. Preview is on; no live events are sent until you enable sharing below.");
      await Promise.all([destinations.reload(), onChange?.()]);
    });
  }
  async function disconnectPixel(item: Destination) {
    if (!store || !canManage || busy) return;
    if (!window.confirm(`Disconnect this ${name} pixel? Event sharing to this pixel will stop. Your ${name} account and campaign reports stay connected.`)) return;
    await perform(async () => {
      await disableConversionDestination(store.id, item.id);
      setChanging(false); setSelection(""); setOwnershipReviewed(false);
      setMessage("Pixel disconnected. Your account and campaign reports stay connected.");
      await Promise.all([destinations.reload(), onChange?.()]);
    });
  }
  async function activate(item: Destination) {
    if (!store || !ownershipReviewed) return;
    await perform(async () => {
      await storeApi(store.id, `/conversion-delivery/destinations/${encodeURIComponent(item.id)}/signals`, {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ enhancedMatching: item.configJson?.enhancedMatching === true,
          funnelEvents: provider !== "GOOGLE_ADS", overlapPolicy: "STRIDE_EXCLUSIVE", deliveryMode: "LIVE" }),
      });
      await Promise.all([destinations.reload(), onChange?.()]);
      setMessage("Live event sharing is enabled. Events will appear after eligible customer activity.");
    });
  }
  async function permission() {
    if (!store || provider === "TIKTOK") return;
    await perform(async () => {
      await openProviderAuthorization(() => provider === "GOOGLE_ADS" ? beginGoogleAdsInstall(store.id) : beginMetaPurchaseSharingPermission(store.id));
    });
  }
  if (!store || (provider !== "TIKTOK" && provider !== "META")) return null;
  if (billing.loading) return <p className={styles.muted}>Checking event-sharing access…</p>;
  if (billing.error) return <StatePanel tone="error" title="We couldn’t check your plan." description={billing.error} action={<button className="secondary-button" onClick={() => void billing.reload()}>Try again</button>} />;
  if (!allowed) return <StatePanel title="Event sharing needs an active plan with this channel." action={<Link href="/app/billing" className="secondary-button">Review plan</Link>} />;
  if (!canManage) return <p className={styles.muted}>Ask a store owner or admin to select the pixel or change event sharing.</p>;
  return <section className={styles.fields} aria-label={`${name} event sharing`}>
    <h3>Send store events to {name}</h3>
    <p className={styles.muted}>The ad account brings in campaign reports. Your selected pixel receives eligible store events.</p>
    {message ? <p role="status" className={styles.notice}>{message}</p> : null}
    {error ? <StatePanel tone="error" title="Event sharing was not changed." description={error} /> : null}
    {destinations.error ? <StatePanel tone="error" title="Your pixel selection could not be loaded." action={<button className="secondary-button" onClick={() => void destinations.reload()}>Try again</button>} /> : null}
    {destination && !changing ? <>
      <p><strong>{destination.displayName || `${name} pixel`}</strong> · {mode === "LIVE" ? "Live sharing enabled" : mode === "SHADOW" ? "Preview only" : "Sharing paused"}</p>
      <div className={styles.actions}><button className="secondary-button" disabled={busy} onClick={() => { setChanging(true); setSelection(""); }}>Change pixel</button><button className="secondary-button" disabled={busy} onClick={() => void disconnectPixel(destination)}>Disconnect pixel</button><Link href="/app/events" className="text-action">View events →</Link></div>
      {mode !== "LIVE" ? <MerchantAction title="Check other tracking apps before enabling sharing" steps={[
        `In Shopify, review Apps and sales channels for ${name} or other tracking apps.`,
        `If another integration sends the same events to this ${name} pixel, turn off that overlapping sharing first. You can keep its reporting connection.`,
        "Confirm below, then enable Metrico event sharing.",
      ]} after="Metrico can send eligible purchases and supported storefront events. Your pixel’s Events Manager may take time to update.">
        <label className={styles.check}><input type="checkbox" checked={ownershipReviewed} onChange={e => setOwnershipReviewed(e.target.checked)} /><span>I checked other trackers and want Metrico to send events to this pixel.</span></label>
        <button className="primary-button" disabled={busy || !ownershipReviewed} onClick={() => void activate(destination)}>{busy ? "Enabling…" : "Enable live event sharing"}</button>
      </MerchantAction> : <p className={styles.muted}>You can pause sharing or change optional matching settings under Events → Advanced details.</p>}
    </> : options.loading ? <p role="status">Finding pixels in your selected account…</p>
      : options.error ? <StatePanel tone="error" title="We couldn’t find your available pixels." description={options.error} action={<button className="secondary-button" onClick={() => void options.reload()}>Refresh pixels</button>} />
      : unavailable?.needsAdAccountSelection ? <p className={styles.notice}>First choose and save the ad account above, then refresh the pixel list. <button className="secondary-button" onClick={() => void options.reload()}>Refresh pixels</button></p>
      : !unavailable?.automaticSetupAvailable || (provider === "TIKTOK" && unavailable.needsPermission) ? <p className={styles.notice}>Event sharing is waiting for {name} approval. Your campaign reports can stay connected. No merchant action is required for this approval.</p>
      : unavailable.needsPermission ? <MerchantAction title={`Allow Metrico to send events to ${name}`} steps={[`Continue to ${name} using the login that manages this store’s pixel.`, "Approve event-sharing access, then return to Metrico to choose the pixel."]} after="The available pixels will appear here. You do not need to copy access tokens or IDs."><button className="primary-button" disabled={busy} onClick={() => void permission()}>{busy ? "Opening…" : `Continue with ${name}`}</button></MerchantAction>
      : !unavailable.options.length ? <MerchantAction title={`Make a website pixel available in ${name}`} steps={[`Open ${name} Events Manager and create or choose the website pixel for this store.`, "Give the connected business and ad account access to it, then return and refresh the list."]} after="Choose the pixel by its name below."><button className="secondary-button" onClick={() => void options.reload()}>Refresh pixels</button></MerchantAction>
      : <div className={styles.fields}>
        <label className={styles.field}><span>{`${name} pixel`}</span><select value={selection} onChange={e => setSelection(e.target.value)} aria-label={`${name} pixel`}><option value="">Choose the pixel used by this store</option>{unavailable.options.map(o => <option key={o.id} value={o.id}>{o.name}{o.accountName ? ` — ${o.accountName}` : ""}</option>)}</select><small>Use the pixel linked to this store’s ads. Saving a new destination starts in preview.</small></label>
        <div className={styles.actions}><button className="primary-button" disabled={busy || !selection} onClick={() => void savePixel()}>{busy ? "Saving…" : "Save pixel"}</button>{destination ? <button className="secondary-button" onClick={() => setChanging(false)}>Cancel</button> : null}</div>
      </div>}
  </section>;
}
