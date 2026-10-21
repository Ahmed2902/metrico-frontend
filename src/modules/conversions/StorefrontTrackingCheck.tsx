'use client';

import { useState } from 'react';
import { getPixelStatus } from '@/modules/pixel/pixel.api';
import type { PixelStatus } from '@/modules/pixel/pixel.types';
import { StatePanel } from '@/shared/components/ui/StatePanel';

export function StorefrontTrackingCheck({ storeId }: { storeId: string }) {
  const [status, setStatus] = useState<PixelStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function check() {
    if (busy) return;
    setBusy(true); setError(null);
    try { setStatus(await getPixelStatus(storeId)); }
    catch { setError('We couldn’t check storefront tracking. Try again.'); }
    finally { setBusy(false); }
  }
  return <section className="merchant-conversion-card" aria-label="Storefront tracking check">
    <div className="merchant-card-heading"><div><span>Before you test an ad channel</span><h3>Check that your store sends events</h3>
      <p>Open your storefront, accept tracking where requested, view a product and add it to your cart. Then check the last event received by Metrico.</p>
    </div></div>
    <button className="secondary-button" disabled={busy} onClick={() => void check()}>{busy ? 'Checking…' : 'Check storefront tracking'}</button>
    {error ? <StatePanel tone="error" title="Storefront tracking could not be checked." description={error} /> : null}
    {status ? <div className="mt-4" role="status">
      <strong>{status.status === 'ACTIVE' ? 'Storefront tracking is installed.' : 'Storefront tracking needs setup.'}</strong>
      <p>{status.lastEventAt ? `Last event received: ${new Date(status.lastEventAt).toLocaleString()}. Check that this time matches your visit.` : 'Metrico has not received a storefront event yet. Check your privacy choices and pixel installation, then try another visit.'}</p>
      <p>This checks collection in Metrico. Test each ad channel below to check its sharing connection.</p>
    </div> : null}
  </section>;
}
