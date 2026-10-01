'use client';
import Link from 'next/link';
import { launchFeatures } from '@/shared/config/features';
import { useEffect, useState } from 'react';
import { useSession } from '@/modules/session/SessionProvider';
import { getBillingState } from '@/modules/billing/billing.api';
import { StatePanel } from '@/shared/components/ui/StatePanel';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { useApiResource } from '@/shared/hooks/useApiResource';
import { disableConversionDestination, getConversionDeliveries, getConversionDestinations, providerNames, saveConversionDestination, type AdProvider, type Destination, type DestinationInput } from './conversions.api';
const providers: AdProvider[] = ['META', ...(launchFeatures.tiktok ? ['TIKTOK' as const] : []), 'GOOGLE_ADS'];
const at = (value: string | null) => value ? new Date(value).toLocaleString() : '—';

function DestinationForm({ storeId, provider, existing, onSaved }: { storeId: string; provider: AdProvider; existing?: Destination; onSaved(): void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const google = provider === 'GOOGLE_ADS';
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const form = event.currentTarget; const values = new FormData(form);
    const text = (name: string) => String(values.get(name) ?? '').trim();
    const input: DestinationInput = { provider, externalId: text('externalId') };
    if (text('displayName')) input.displayName = text('displayName');
    if (google) {
      input.customerId = text('customerId');
      if (text('loginCustomerId')) input.loginCustomerId = text('loginCustomerId');
      input.googleConsentMode = values.get('granted') === 'on' ? 'GRANTED' : 'ACCOUNT_DEFAULT';
    } else {
      input.accessToken = text('accessToken');
      if (text('testEventCode')) input.testEventCode = text('testEventCode');
    }
    setBusy(true); setError(null);
    try { await saveConversionDestination(storeId, input); form.reset(); onSaved(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Destination could not be saved.'); }
    finally { setBusy(false); }
  }
  return <form className="integration-config-form" onSubmit={event => void submit(event)} aria-label={`${providerNames[provider]} conversion setup`}>
    <h3>{existing ? 'Update' : 'Add'} {providerNames[provider]} destination</h3>
    <label className="integration-field">{google ? 'Conversion action ID' : 'Pixel / dataset ID'}<input name="externalId" required maxLength={255} pattern={google ? '[0-9]+' : undefined} defaultValue={existing?.externalId} readOnly={Boolean(existing)} /></label>
    <label className="integration-field">Display name (optional)<input name="displayName" maxLength={255} defaultValue={existing?.displayName ?? ''} /></label>
    {google ? <>
      <label className="integration-field">Google Ads customer ID (10 digits)<input name="customerId" required inputMode="numeric" pattern="[0-9]{10}" defaultValue={existing?.configJson?.customerId ?? ''} /></label>
      <label className="integration-field">Manager login customer ID (optional, 10 digits)<input name="loginCustomerId" inputMode="numeric" pattern="[0-9]{10}" defaultValue={existing?.configJson?.loginCustomerId ?? ''} /></label>
      <p>Uses the connected Google account. Reconnect Google Ads if Data Manager permission has not been granted.</p>
      <label><input name="granted" type="checkbox" defaultChecked={existing?.configJson?.googleConsentMode === 'GRANTED'} /> Explicitly send granted ad-user-data and ad-personalization consent. Enable only when you have collected both permissions for these conversions.</label>
      <p>Unchecked uses the Google account default. Stride still requires consented attribution identifiers.</p>
    </> : <>
      <label className="integration-field">Events API access token<input name="accessToken" type="password" required minLength={8} maxLength={4096} autoComplete="new-password" /></label>
      <p>Use a token from the provider&apos;s Events Manager. Tokens are stored securely and cannot be read back. Enter a token again when updating.</p>
      <label className="integration-field">Test event code (optional)<input name="testEventCode" maxLength={255} defaultValue={existing?.configJson?.testEventCode ?? ''} /></label>
    </>}
    {error ? <StatePanel tone="error" title="Destination could not be saved." description={error} /> : null}
    <button className="primary-button" disabled={busy} type="submit">{busy ? 'Saving…' : 'Save destination'}</button>
  </form>;
}

export function ConversionDeliveryPanel() {
  const { store } = useSession();
  const billing = useApiResource(store ? `billing:${store.id}` : null, () => getBillingState(store!.id));
  const active = billing.data?.accessActive === true;
  const destinations = useApiResource(store && active ? `conversion-destinations:${store.id}` : null, () => getConversionDestinations(store!.id));
  const [provider, setProvider] = useState<AdProvider>('META');
  const [filter, setFilter] = useState<AdProvider | ''>('');
  const deliveries = useApiResource(store && active ? `conversion-deliveries:${store.id}:${filter}` : null, () => getConversionDeliveries(store!.id, filter));
  const [editing, setEditing] = useState<Destination | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canManage = store?.role === 'OWNER' || store?.role === 'ADMIN';
  const canConfigure = active && (billing.data?.entitlements.serverSideConversions === 'ALL_CONFIGURED_PROVIDERS' || billing.data?.essentialsAdProvider === provider);
  const reloadDeliveries = deliveries.reload;
  const pending = deliveries.data?.items.some(item => ['PENDING', 'PROCESSING', 'RETRY'].includes(item.status));
  useEffect(() => {
    if (!active || !store) return;
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void reloadDeliveries(); }, pending ? 15_000 : 60_000);
    return () => window.clearInterval(timer);
  }, [active, store, pending, reloadDeliveries]);
  async function disable(item: Destination) {
    if (!store || !canManage || busy || !window.confirm(`Disable ${providerNames[item.provider]} destination ${item.externalId}?`)) return;
    setBusy(item.id); setError(null); setNotice(null);
    try { await disableConversionDestination(store.id, item.id); if (editing?.id === item.id) setEditing(null); setNotice('Destination disabled.'); await destinations.reload(); await deliveries.reload(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Destination could not be disabled.'); }
    finally { setBusy(null); }
  }
  if (!store) return null;
  return <section className="integration-provider-zone" aria-label="Server-side conversions">
    <header className="integration-zone-header"><div className="integration-zone-copy"><span>Conversion delivery</span><h2>Server-side conversions</h2><p>Send Shopify-backed purchases to Meta, TikTok and Google Ads using consented Pixel attribution. Ads reporting remains separate.</p></div></header>
    <div className="integration-zone-body">
      {billing.loading ? <StatePanel title="Loading conversion access…" /> : billing.error ? <StatePanel tone="error" title="Conversion access unavailable." description={billing.error} action={<button className="secondary-button" onClick={() => void billing.reload()}>Retry access</button>} /> : !active ? <StatePanel title="An active subscription is required." action={<Link className="secondary-button" href="/app/settings">Manage plan</Link>} /> : <>
        {notice ? <p role="status">{notice}</p> : null}
        {error ? <StatePanel tone="error" title="Destination action failed." description={error} /> : null}
        {destinations.error ? <StatePanel tone="error" title="Destinations unavailable." description={destinations.error} action={<button className="secondary-button" onClick={() => void destinations.reload()}>Retry destinations</button>} /> : null}
        <section className="integration-provider-card"><h3>Configured destinations</h3><p>Configured means enabled for delivery; confirm provider acceptance in the delivery log.</p>
          {destinations.loading && !destinations.data ? <p>Loading destinations…</p> : destinations.data?.items.length === 0 ? <p>No conversion destinations configured.</p> : null}
          <ul className="integration-destination-list">{destinations.data?.items.map(item => <li key={item.id}>
            <div><strong>{providerNames[item.provider]} · {item.displayName ?? item.externalId}</strong><p>ID: {item.externalId}{item.configJson?.testEventCode ? ' · Test event mode' : ''}</p><StatusBadge status={item.status} /></div>
            {canManage ? <div className="integration-actions">{providers.includes(item.provider) ? <button className="secondary-button" onClick={() => { setEditing(item); setProvider(item.provider); setNotice(null); }}>Configure {item.externalId}</button> : null}
              {item.status === 'ACTIVE' ? <button className="secondary-button" disabled={Boolean(busy)} onClick={() => void disable(item)}>Disable {item.externalId}</button> : null}</div> : null}
          </li>)}</ul>
        </section>
        {canManage ? <section className="integration-provider-card">
          <label className="integration-field">Conversion provider<select aria-label="Conversion provider" value={provider} onChange={event => { setProvider(event.target.value as AdProvider); setEditing(null); }}>{providers.map(value => <option key={value} value={value}>{providerNames[value]}</option>)}</select></label>
          {editing ? <button className="secondary-button" onClick={() => setEditing(null)}>Add another destination</button> : null}
          {canConfigure ? <DestinationForm key={`${store.id}:${provider}:${editing?.id ?? 'new'}`} storeId={store.id} provider={provider} existing={editing ?? undefined} onSaved={() => { setEditing(null); setNotice('Destination saved. Check the delivery log after an eligible purchase.'); void destinations.reload(); void deliveries.reload(); }} /> : <StatePanel title="Select this channel or upgrade your plan to configure it." action={<Link className="secondary-button" href="/app/settings">Manage plan and channel</Link>} />}
        </section> : <p>Only store owners and admins can configure or disable destinations.</p>}
        <section className="integration-provider-card"><div className="integration-actions"><h3>Recent conversion deliveries</h3><label className="integration-field">Delivery provider<select aria-label="Delivery provider" value={filter} onChange={event => setFilter(event.target.value as AdProvider | '')}><option value="">All providers</option>{providers.map(value => <option key={value} value={value}>{providerNames[value]}</option>)}</select></label><button className="secondary-button" disabled={deliveries.loading} onClick={() => void deliveries.reload()}>Refresh deliveries</button></div>
          <p>Latest 50 deliveries. Eligible purchases need a Shopify order and a consented matching click identifier. Retries run automatically; failed deliveries show the provider error.</p>
          {deliveries.error ? <StatePanel tone="error" title="Deliveries unavailable." description={deliveries.error} /> : null}
          {deliveries.loading && !deliveries.data ? <p>Loading deliveries…</p> : deliveries.data?.items.length === 0 ? <p>No deliveries yet. Configuration alone does not generate a purchase.</p> : null}
          <ul className="integration-delivery-list">{deliveries.data?.items.map(item => <li key={item.id}><div><strong>{providerNames[item.provider]} · Order {item.shopifyOrderId}</strong><StatusBadge status={item.status} /></div><p>{item.value} {item.currencyCode} · {item.eventName} · {at(item.eventAt)} · Destination {item.destination.displayName ?? item.destination.externalId}</p><p>Attempts: {item.attempts}{item.status === 'RETRY' ? ` · Next retry: ${at(item.nextAttemptAt)}` : item.deliveredAt ? ` · Delivered: ${at(item.deliveredAt)}` : ''}</p>{item.lastError ? <p role="status">{item.lastError}</p> : null}</li>)}</ul>
        </section>
      </>}
    </div>
  </section>;
}
