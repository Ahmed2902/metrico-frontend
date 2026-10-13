'use client';

import { useApiResource } from '@/shared/hooks/useApiResource';
import { storeApi } from '@/shared/lib/store-api';
import { StatePanel } from '@/shared/components/ui/StatePanel';
import { providerNames, type AdProvider } from './conversions.api';
import type { SignalHealth } from './SignalQualityPanel';

export function PurchaseTrackingHealth({ storeId, provider }: { storeId: string; provider: AdProvider }) {
  // Share the same cache and in-flight request with the advanced diagnostics panel.
  const health = useApiResource(`signals:${storeId}`, () => storeApi<SignalHealth>(storeId, '/conversion-delivery/signal-health'));
  const data = health.data?.providers.find(row => row.provider === provider)?.purchases;
  return <section className="merchant-conversion-card mt-5" aria-label="Purchase tracking health">
    <div className="merchant-card-heading merchant-card-heading-row"><div><span>Since installation · Up to 30 days</span><h3>Are your purchases reaching {providerNames[provider]}?</h3></div>
      <button className="secondary-button" disabled={health.loading} onClick={() => void health.reload()}>Refresh purchase health</button></div>
    {health.error ? <StatePanel tone="error" title="Purchase health could not be loaded." description={health.error} /> : data ? <>
      <dl className="grid grid-cols-2 gap-4 mt-4 sm:grid-cols-5">
        {([['Shopify purchases', data.orders], ['Accepted by channel', data.accepted], ['Queued or retrying', data.waiting], ['Needs attention', data.failed], ['Not queued', data.notQueued]] as const).map(([label, value]) => <div key={label}><dt className="merchant-muted text-sm">{label}</dt><dd className="text-2xl font-semibold mt-1">{value}</dd></div>)}
      </dl>
      <p className="merchant-muted mt-4">Acceptance confirms the channel received a purchase; it does not confirm ad attribution. Test orders are excluded.</p>
      {data.notQueued > 0 ? <p className="merchant-muted mt-2">Some purchases have not been queued. Only purchases with an eligible recorded paid touch for this channel are routed here. Others can correctly remain unqueued. Delivery also needs an active destination, advertising permission and usable matching information.</p> : null}
      {data.orders === 0 ? <p className="merchant-muted mt-2">No live orders are recorded yet. Use the development-store checkout test below to check your setup.</p> : null}
    </> : <p className="merchant-muted">{health.loading ? 'Checking purchase delivery…' : 'Purchase reconciliation will appear after the backend update is deployed.'}</p>}
  </section>;
}
