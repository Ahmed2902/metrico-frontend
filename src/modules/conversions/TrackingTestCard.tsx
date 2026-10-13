'use client';

import { useId, useState } from 'react';
import { PurchaseCheckoutTest } from './PurchaseCheckoutTest';
import { StatePanel } from '@/shared/components/ui/StatePanel';
import { providerNames, testTrackingDestination, type Destination, type TrackingTestResult } from './conversions.api';

export function TrackingTestCard({ storeId, destination }: { storeId: string; destination: Destination }) {
  const inputId = useId();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TrackingTestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const google = destination.provider === 'GOOGLE_ADS';
  const name = providerNames[destination.provider];
  async function run() {
    if (busy || (!google && !code.trim())) return;
    setBusy(true); setError(null); setResult(null);
    try { setResult(await testTrackingDestination(storeId, destination.id, google ? undefined : code.trim())); }
    catch (err) { setError(err instanceof Error ? err.message.replace(/\s*\([A-Z0-9_]+\)\s*$/, '') : 'The test could not finish. Try again.'); }
    finally { setBusy(false); }
  }
  return <section className="merchant-conversion-card mt-5" aria-label={`${name} tracking test`}>
    <div className="merchant-card-heading"><div><span>Step 3 · Test connection, source and checkout</span><h3>Test {name} sharing</h3>
      <p>{google ? 'Check that Google accepts your sharing setup without uploading a conversion.' : `Connection check: send a sample event to ${name}’s Test Events view. It won’t be recorded as a Shopify sale in Metrico.`}</p>
    </div></div>
    {!google ? <div className="merchant-field max-w-xl">
      <label htmlFor={inputId}>{name} test code</label>
      <input id={inputId} value={code} maxLength={255} autoComplete="off" onChange={event => { setCode(event.target.value); setResult(null); }} placeholder="Paste your Test Events code" aria-describedby={`${inputId}-help`} />
      <small id={`${inputId}-help`}>In {name} Events Manager, choose your website tracking source, open Test Events, and copy its test code.</small>
    </div> : null}
    <button className="secondary-button mt-4" disabled={busy || (!google && !code.trim())} onClick={() => void run()}>{busy ? 'Checking…' : google ? 'Validate Google setup' : `Send ${name} test event`}</button>
    {error ? <StatePanel tone="error" title="The test needs attention." description={error} /> : null}
    {result ? <div className="merchant-inline-notice mt-4" role="status">
      <strong>{result.status === 'VALIDATION_PASSED' ? 'Google accepted the validation request.' : `${name} accepted the test request.`}</strong>
      <p>{result.status === 'VALIDATION_PASSED' ? 'No conversion was uploaded. This checks the request; it does not prove a real purchase was received or attributed.' : `Next, find this sample Purchase in ${name} Events Manager → Test Events. That confirms the channel received the sample. A real purchase still needs storefront capture, consent and an eligible Shopify order.`}</p>
      {result.validationWarningCount > 0 ? <p>Google returned {result.validationWarningCount} warning(s). Review the destination in Google Ads before treating the setup as ready.</p> : null}
      <details className="mt-3"><summary className="cursor-pointer">Test reference</summary><p className="break-all">{result.testId}</p>{result.providerRequestId ? <p className="break-all">{result.providerRequestId}</p> : null}<p>{new Date(result.checkedAt).toLocaleString()}</p></details>
    </div> : null}
    <PurchaseCheckoutTest key={`${storeId}:${destination.id}`} storeId={storeId} destination={destination} testCode={code} />
  </section>;
}
