'use client';

import { PurchaseRoutingDetails } from './PurchaseRoutingPreview';

import Link from 'next/link';
import { beginGoogleAdsInstall } from '@/modules/advertising/advertising.api';
import { openProviderAuthorization } from '@/modules/shopify/shopify-app';
import { launchFeatures } from '@/shared/config/features';
import { useEffect, useMemo, useState } from 'react';
import { useSession } from '@/modules/session/SessionProvider';
import { getBillingState } from '@/modules/billing/billing.api';
import { StatePanel } from '@/shared/components/ui/StatePanel';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { useApiResource } from '@/shared/hooks/useApiResource';
import { PurchaseTrackingHealth } from './PurchaseTrackingHealth';
import { TrackingTestCard } from './TrackingTestCard';
import { trackingSetupKey } from './checkout-test-routing';
import { StorefrontTrackingCheck } from './StorefrontTrackingCheck';
import {
  beginMetaPurchaseSharingPermission,
  disableConversionDestination,
  enableManagedConversionDestination,
  getConversionDeliveries,
  getConversionDestinations,
  getManagedConversionOptions,
  providerNames,
  type AdProvider,
  type Destination,
} from './conversions.api';

const providers: AdProvider[] = [
  'META',
  ...(launchFeatures.tiktok ? ['TIKTOK' as const] : []),
  ...(launchFeatures.googleAds ? ['GOOGLE_ADS' as const] : []),
];

const at = (value: string | null) => (value ? new Date(value).toLocaleString() : '—');
const friendlyError = (value: string | null | undefined) =>
  value?.replace(/\s*\([A-Z0-9_]+\)\s*$/, '') ?? null;

function deliveryLabel(status: string) {
  switch (status) {
    case 'DELIVERED': return 'Sent';
    case 'PENDING': return 'Queued';
    case 'PROCESSING': return 'Sending';
    case 'RETRY': return 'Retrying';
    case 'DEAD': return 'Needs attention';
    case 'SKIPPED': return 'Not sent';
    default: return status;
  }
}

function destinationName(item: Destination) {
  return item.displayName || `${providerNames[item.provider]} purchase sharing`;
}

export function ConversionDeliveryPanel({ view = 'all' }: { view?: 'all' | 'activity' | 'testing' }) {
  const { store } = useSession();
  const billing = useApiResource(store ? `billing:${store.id}` : null, () => getBillingState(store!.id));
  const active = billing.data?.accessActive === true;
  const [provider, setProvider] = useState<AdProvider>('META');
  const [filter, setFilter] = useState<AdProvider | ''>('');
  const [selectedOptionId, setSelectedOptionId] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canManage = store?.role === 'OWNER' || store?.role === 'ADMIN';
  const canConfigure = active && (
    billing.data?.entitlements.serverSideConversions === 'ALL_CONFIGURED_PROVIDERS' ||
    billing.data?.essentialsAdProvider === provider
  );

  const destinations = useApiResource(
    store && active ? `conversion-destinations:${store.id}` : null,
    () => getConversionDestinations(store!.id),
  );
  const options = useApiResource(
    store && active && view === 'all' && canManage && canConfigure
      ? `conversion-setup:${store.id}:${provider}`
      : null,
    () => getManagedConversionOptions(store!.id, provider),
  );
  const deliveries = useApiResource(
    store && active && view !== 'testing' ? `conversion-deliveries:${store.id}:${filter}` : null,
    () => getConversionDeliveries(store!.id, filter),
  );

  const activeProviderDestination = useMemo(
    () => destinations.data?.items.find((item) => item.provider === provider && item.status === 'ACTIVE') ?? null,
    [destinations.data, provider],
  );
  const effectiveOptionId = selectedOptionId || options.data?.options[0]?.id || '';
  const reloadDeliveries = deliveries.reload;
  const pending = deliveries.data?.items.some((item) => ['PENDING', 'PROCESSING', 'RETRY'].includes(item.status));

  useEffect(() => {
    setSelectedOptionId('');
    setError(null);
    setNotice(null);
  }, [provider]);

  useEffect(() => {
    if (!active || !store || view === 'testing') return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void reloadDeliveries();
    }, pending ? 15_000 : 60_000);
    return () => window.clearInterval(timer);
  }, [active, store, pending, reloadDeliveries, view]);

  async function enableAutomatic() {
    if (!store || !effectiveOptionId || busy) return;
    setBusy('enable'); setError(null); setNotice(null);
    try {
      const result = await enableManagedConversionDestination(store.id, provider, effectiveOptionId);
      setNotice(`${providerNames[result.provider]} purchase sharing is on. New eligible Shopify purchases will be sent automatically.`);
      await destinations.reload();
      await deliveries.reload();
    } catch (err) {
      setError(friendlyError(err instanceof Error ? err.message : null) ?? 'Purchase sharing could not be enabled.');
    } finally {
      setBusy(null);
    }
  }

  async function requestProviderPermission() {
    if (!store || busy || provider === 'TIKTOK') return;
    setBusy('permission'); setError(null); setNotice(null);
    try {
      await openProviderAuthorization(() => provider === 'GOOGLE_ADS' ? beginGoogleAdsInstall(store.id) : beginMetaPurchaseSharingPermission(store.id));
    } catch (err) {
      setError(friendlyError(err instanceof Error ? err.message : null) ?? `${providerNames[provider]} permission could not be opened.`);
    } finally {
      setBusy(null);
    }
  }

  async function disable(item: Destination) {
    if (!store || !canManage || busy || !window.confirm(`Turn off purchase sharing for ${providerNames[item.provider]}?`)) return;
    setBusy(item.id); setError(null); setNotice(null);
    try {
      await disableConversionDestination(store.id, item.id);
      setNotice(`${providerNames[item.provider]} purchase sharing is off.`);
      await destinations.reload();
      await deliveries.reload();
    } catch (err) {
      setError(friendlyError(err instanceof Error ? err.message : null) ?? 'Purchase sharing could not be turned off.');
    } finally {
      setBusy(null);
    }
  }

  if (!store) return null;

  return (
    <section className="integration-provider-zone merchant-conversion-zone" aria-label="Purchase sharing">
      {view === 'all' ? <header className="integration-zone-header merchant-conversion-header">
        <div className="integration-zone-marker" aria-hidden="true" />
        <div className="integration-zone-copy">
          <span>Purchase sharing</span>
          <h2>Send confirmed Shopify purchases back to your ad channels</h2>
          <p>
            Set this up once. When Metrico can match an ad visit to a real Shopify order, it sends the purchase automatically and retries temporary failures in the background.
          </p>
        </div>
      </header> : null}

      <div className="integration-zone-body merchant-conversion-body">
        {billing.loading ? (
          <StatePanel title="Checking your plan…" />
        ) : billing.error ? (
          <StatePanel
            tone="error"
            title="We couldn’t check purchase sharing."
            description={friendlyError(billing.error) ?? undefined}
            action={<button className="secondary-button" onClick={() => void billing.reload()}>Try again</button>}
          />
        ) : !active ? (
          <StatePanel
            title="Purchase sharing is not included in the current access state."
            action={<Link className="secondary-button" href="/app/settings">View plan</Link>}
          />
        ) : (
          <>
            {notice ? <div className="merchant-inline-notice" role="status">{notice}</div> : null}
            {error ? <StatePanel tone="error" title="Purchase sharing needs attention." description={error} /> : null}

            {view !== 'activity' ? <StorefrontTrackingCheck key={store.id} storeId={store.id} /> : null}

            {view === 'all' ? <section className="merchant-conversion-card merchant-conversion-summary">
              <div className="merchant-card-heading">
                <div>
                  <span>Current setup</span>
                  <h3>Channels sharing purchases</h3>
                  <p>Reporting shows ad performance. Purchase sharing sends eligible store purchases to the channel. You set up and test sharing below.</p>
                </div>
              </div>

              {destinations.error ? (
                <StatePanel
                  tone="error"
                  title="We couldn’t load your purchase sharing setup."
                  description={friendlyError(destinations.error) ?? undefined}
                  action={<button className="secondary-button" onClick={() => void destinations.reload()}>Try again</button>}
                />
              ) : destinations.loading && !destinations.data ? (
                <p className="merchant-muted">Loading your connected channels…</p>
              ) : destinations.data?.items.filter((item) => item.status === 'ACTIVE').length ? (
                <div className="merchant-destination-grid">
                  {destinations.data.items.filter((item) => item.status === 'ACTIVE').map((item) => (
                    <article className="merchant-destination-card" key={item.id}>
                      <div>
                        <span>{providerNames[item.provider]}</span>
                        <strong>{destinationName(item)}</strong>
                        <small>New eligible purchases are shared automatically.</small>
                      </div>
                      <StatusBadge status="ACTIVE" />
                      {canManage ? (
                        <button
                          className="secondary-button"
                          disabled={Boolean(busy)}
                          onClick={() => void disable(item)}
                        >
                          Turn off
                        </button>
                      ) : null}
                    </article>
                  ))}
                </div>
              ) : (
                <div className="merchant-empty-state">
                  <strong>No channels are sharing purchases yet.</strong>
                  <p>Choose a channel below and Metrico will guide you through the shortest available setup.</p>
                </div>
              )}
            </section> : null}

            {view === 'all' ? canManage ? (
              <section className="merchant-conversion-card merchant-conversion-setup">
                <div className="merchant-card-heading">
                  <div>
                    <span>Step 1 · Choose a channel</span>
                    <h3>Turn on purchase sharing</h3>
                    <p>Choose the ad channel. Metrico discovers what it can from the account you already connected.</p>
                  </div>
                </div>

                <div className="merchant-setup-grid">
                  <label className="merchant-field">
                    <span>Ad channel</span>
                    <select
                      aria-label="Ad channel for purchase sharing"
                      value={provider}
                      onChange={(event) => setProvider(event.target.value as AdProvider)}
                    >
                      {providers.map((value) => <option key={value} value={value}>{providerNames[value]}</option>)}
                    </select>
                  </label>

                  {!canConfigure ? (
                    <StatePanel
                      title="This channel isn’t included in your current plan selection."
                      action={<Link className="secondary-button" href="/app/settings">Manage plan and channel</Link>}
                    />
                  ) : activeProviderDestination ? (
                    <div className="merchant-ready-state">
                      <span className="merchant-ready-dot" aria-hidden="true" />
                      <div>
                        <strong>{providerNames[provider]} purchase sharing is already on.</strong>
                        <p>{destinationName(activeProviderDestination)} is receiving eligible confirmed purchases automatically.</p>
                      </div>
                    </div>
                  ) : options.loading && !options.data ? (
                    <div className="merchant-ready-state"><div><strong>Checking your connected {providerNames[provider]} account…</strong><p>This usually takes a moment.</p></div></div>
                  ) : options.error ? (
                    <StatePanel
                      tone="error"
                      title={`We couldn’t prepare ${providerNames[provider]} automatically.`}
                      description={friendlyError(options.error) ?? undefined}
                      action={<button className="secondary-button" onClick={() => void options.reload()}>Try again</button>}
                    />
                  ) : !options.data?.automaticSetupAvailable || (provider === 'TIKTOK' && options.data.needsPermission) ? (
                    <div className="merchant-empty-state">
                      <strong>Purchase sharing for {providerNames[provider]} is waiting for channel approval.</strong>
                      <p>Your reporting connection can stay active. Metrico will offer automatic destination selection once purchase-sharing permission is available. No API keys or technical IDs are needed here.</p>
                    </div>
                  ) : options.data.needsAdAccountSelection ? (
                    <StatePanel
                      title={`Choose the ${providerNames[provider]} ad account you use for this store first.`}
                      description="Once the ad account is selected, Metrico can find the right purchase destination automatically."
                      action={<Link className="secondary-button" href={provider === 'GOOGLE_ADS' ? '/app/integrations#google-ads-integration' : provider === 'TIKTOK' ? '/app/integrations#tiktok-integration' : '/app/integrations#meta-integration'}>Choose {providerNames[provider]} account</Link>}
                    />
                  ) : options.data.needsPermission ? (
                    <div className="merchant-permission-card">
                      <div>
                        <span>One {providerNames[provider]} permission</span>
                        <strong>Allow Metrico to send confirmed purchases to {providerNames[provider]}</strong>
                        <p>{providerNames[provider]} will ask you to approve this once. You won’t need to copy a token, API key, Pixel ID, or Dataset ID.</p>
                      </div>
                      <button className="primary-button" disabled={Boolean(busy)} onClick={() => void requestProviderPermission()}>
                        {busy === 'permission' ? `Opening ${providerNames[provider]}…` : `Continue with ${providerNames[provider]}`}
                      </button>
                    </div>
                  ) : options.data.options.length === 0 ? (
                    <StatePanel
                      title={`No purchase-sharing destination was found in your selected ${providerNames[provider]} account.`}
                      description={provider === 'GOOGLE_ADS' ? 'Choose a selected account with an enabled Purchase import action owned by that account. Website tags and manager-owned actions are not eligible here.' : `Your reporting connection is separate from purchase sharing. Create or link a website pixel/dataset in ${providerNames[provider]} Events Manager, give this account access, then refresh destinations here.`}
                      action={<Link className="secondary-button" href={provider === 'GOOGLE_ADS' ? '/app/integrations#google-ads-integration' : provider === 'TIKTOK' ? '/app/integrations#tiktok-integration' : '/app/integrations#meta-integration'}>Review selected {providerNames[provider]} account</Link>}
                    />
                  ) : (
                    <div className="merchant-auto-setup">
                      <label className="merchant-field">
                        <span>Send purchases to</span>
                        <select
                          aria-label={`${providerNames[provider]} purchase destination`}
                          value={effectiveOptionId}
                          onChange={(event) => setSelectedOptionId(event.target.value)}
                        >
                          {options.data.options.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name}{option.accountName ? ` — ${option.accountName}` : ''}
                            </option>
                          ))}
                        </select>
                        <small>These choices come directly from the {providerNames[provider]} account already connected to Metrico.</small>
                      </label>
                      <div className="merchant-auto-setup-action">
                        <div>
                          <strong>Step 2 · Turn on sharing</strong>
                          <p>Then run a test below. Metrico sends eligible Shopify purchases automatically and retries temporary failures.</p>
                        </div>
                        <button className="primary-button" disabled={!effectiveOptionId || Boolean(busy)} onClick={() => void enableAutomatic()}>
                          {busy === 'enable' ? 'Turning on…' : 'Turn on purchase sharing'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            ) : (
              <p className="merchant-muted">Only store owners and admins can change purchase sharing. Use the activity channel selector below to inspect purchase health.</p>
            ) : null}

            {view === 'all' ? <PurchaseTrackingHealth storeId={store.id} provider={canManage ? provider : filter || destinations.data?.items.find(item => item.status === 'ACTIVE')?.provider || provider} /> : null}

            {view !== 'activity' && canManage && destinations.data ? <TrackingTestCard key={trackingSetupKey(store.id, destinations.data.items)} storeId={store.id} destinations={destinations.data.items} enabledProviders={providers} /> : null}

            {view !== 'testing' ? <section className="merchant-conversion-card merchant-delivery-activity">
              <div className="merchant-card-heading merchant-card-heading-row">
                <div>
                  <span>Activity</span>
                  <h3>Recent event deliveries</h3>
                  <p>Metrico handles this automatically. This list is here so you can confirm what was sent and spot anything that needs attention.</p>
                </div>
                <div className="merchant-activity-controls">
                  <label className="merchant-field merchant-field-compact">
                    <span>Channel</span>
                    <select aria-label="Purchase sharing activity channel" value={filter} onChange={(event) => setFilter(event.target.value as AdProvider | '')}>
                      <option value="">All channels</option>
                      {providers.map((value) => <option key={value} value={value}>{providerNames[value]}</option>)}
                    </select>
                  </label>
                  <button className="secondary-button" disabled={deliveries.loading} onClick={() => void deliveries.reload()}>
                    Refresh
                  </button>
                </div>
              </div>

              {deliveries.error ? (
                <StatePanel tone="error" title="We couldn’t load recent purchase sharing." description={friendlyError(deliveries.error) ?? undefined} />
              ) : deliveries.loading && !deliveries.data ? (
                <p className="merchant-muted">Loading recent event deliveries…</p>
              ) : deliveries.data?.items.length === 0 ? (
                <div className="merchant-empty-state">
                  <strong>No events have been shared yet.</strong>
                  <p>Eligible Shopify purchases appear here when advertising permission and usable matching information are available. The channel decides whether they are attributed to an ad.</p>
                </div>
              ) : (
                <div className="merchant-delivery-list">
                  {deliveries.data?.items.map((item) => (
                    <article className="merchant-delivery-row" key={item.id}>
                      <div className="merchant-delivery-main">
                        <strong>{item.shopifyOrderId ? `Order ${item.shopifyOrderId}` : item.eventName.toLowerCase().replaceAll('_', ' ')}</strong>
                        <span>Destination: {providerNames[item.provider]}{item.value !== null && item.currencyCode ? ` · ${item.value} ${item.currencyCode}` : ''}</span>
                        <small className="merchant-muted">{item.routingEvidence?.policy === "OBSERVED_PAID_TOUCHES_V1" ? `Recorded paid sources: ${item.routingEvidence.eligibleProviders.map(p => providerNames[p]).join(", ")}. Delivery is not ad attribution.` : "Historical delivery: source-based routing was not recorded."}</small>
                      </div>
                      <div className="merchant-delivery-time">
                        <span>{at(item.eventAt)}</span>
                        {item.deliveredAt ? <small>Sent {at(item.deliveredAt)}</small> : item.status === 'RETRY' ? <small>Retry scheduled {at(item.nextAttemptAt)}</small> : null}
                      </div>
                      <StatusBadge status={deliveryLabel(item.status)} />
                      {item.sourceOrderId ? <PurchaseRoutingDetails storeId={store.id} orderId={item.sourceOrderId} /> : null}
                      {item.lastError ? <p className="merchant-delivery-error" role="status">{item.reasonCode === 'SOURCE_ROUTE_BLOCKED' ? 'Delivery withheld: no retained eligible paid touch for this channel. This does not mean Shopify order capture failed.' : item.reasonCode === 'WAITING_FOR_MATCH' ? 'Waiting briefly for permitted matching information. No action is needed yet.' : item.reasonCode === 'MISSING_MATCH_IDENTIFIER' ? 'This event could not be matched with the available permitted information. Check sharing setup and customer matching permissions.' : friendlyError(item.lastError)}</p> : null}
                    </article>
                  ))}
                </div>
              )}
            </section> : null}
          </>
        )}
      </div>
    </section>
  );
}


