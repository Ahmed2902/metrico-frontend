'use client';

import { useEffect, useState } from 'react';
import { getPurchaseRouting, providerNames, type AdProvider, type PurchaseRouting } from './conversions.api';

import { launchFeatures } from '@/shared/config/features';

import { routingExplanations } from './checkout-test-routing';

const launchProviders: AdProvider[] = ['META', ...(launchFeatures.tiktok ? ['TIKTOK' as const] : []), ...(launchFeatures.googleAds ? ['GOOGLE_ADS' as const] : [])];

export function PurchaseRoutingPreview({ storeId, orderId, enabledProviders = launchProviders }: { storeId: string; orderId: string; enabledProviders?: AdProvider[] }) {
  const [data, setData] = useState<PurchaseRouting | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    setData(null); setError(null);
    void getPurchaseRouting(storeId, orderId).then(value => { if (active) setData(value); }).catch(err => { if (active) setError(err instanceof Error ? err.message : 'Source check could not be loaded.'); });
    return () => { active = false; };
  }, [storeId, orderId, refresh]);
  const visibleTouches = data?.routing.touches.filter(touch => enabledProviders.includes(touch.provider)) ?? [];
  const lastPaidTouch = data?.routing.lastPaidTouch;
  const lastPaidTouchLabel = lastPaidTouch
    ? enabledProviders.includes(lastPaidTouch.provider) ? providerNames[lastPaidTouch.provider] : 'A channel unavailable in this release'
    : 'Unknown';
  return <section className="merchant-conversion-card mt-4" aria-label="Purchase source check">
    <div className="merchant-card-heading"><div><span>Check A · Source and routing</span><h3>Which channels would receive this purchase?</h3></div></div>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">Checking the recorded journey…</p> : <>
      <p>Last recorded paid touch: <strong>{lastPaidTouchLabel}</strong>. This is Metrico’s last-touch view; it is separate from the platforms’ attribution.</p>
      {data.routing.reason === 'NO_PAID_TOUCH' ? <p className="merchant-muted mt-2">A direct visit is not automatically assigned to your connected ad account.</p> : null}
      {visibleTouches.length ? <ol className="mt-3 space-y-2">{visibleTouches.map((touch, i) => <li key={`${touch.provider}:${touch.observedAt}:${i}`}><strong>{providerNames[touch.provider]}</strong> · {new Date(touch.observedAt).toLocaleString()}{touch.campaign ? ` · Campaign label / ID: ${touch.campaign}` : ''}{touch.ad ? ` · Ad label / ID: ${touch.ad}` : ''}<small className="block merchant-muted">{touch.basis === 'UTM' ? 'Merchant-supplied URL tags; not verified platform attribution.' : 'Recorded click or ad-link evidence; not verified campaign credit.'}</small></li>)}</ol> : <p className="merchant-muted mt-2">No retained eligible paid touches are available.</p>}
      <ul className="mt-3 space-y-2">{data.channels.filter(channel => enabledProviders.includes(channel.provider)).map(channel => <li key={channel.provider}><strong>{providerNames[channel.provider]}: </strong>{channel.decision === 'SOURCE_ELIGIBLE' ? 'Source eligible. Matching, consent, account and plan checks still apply.' : routingExplanations[channel.decision] ?? 'No eligible paid touch for this channel.'}</li>)}</ul>
      <p className="merchant-muted mt-3">Metrico routes to eligible touched channels, not every connected account. TikTok → Meta can route to both; a direct return can retain the earlier paid touch. The lookback is up to 30 days of retained evidence. Conflicting evidence blocks automatic routing.</p>
      {data.order.isTest ? <p className="merchant-muted mt-2">This is a test order. The checkout test below checks eligible touched channels with sharing enabled. Meta/TikTok use Test Events.{enabledProviders.includes('GOOGLE_ADS') ? ' Google validates without uploading a conversion.' : ''}</p> : null}
    </>}
    <button className="secondary-button mt-3" onClick={() => setRefresh(x => x + 1)}>Refresh source check</button>
  </section>;
}

export function PurchaseRoutingDetails({ storeId, orderId }: { storeId: string; orderId: string }) {
  const [open, setOpen] = useState(false);
  return <div className="mt-2 col-span-full min-w-0"><button className="secondary-button" aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? 'Hide source check' : 'Why this channel?'}</button>{open ? <PurchaseRoutingPreview storeId={storeId} orderId={orderId} /> : null}</div>;
}

