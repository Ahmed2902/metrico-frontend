'use client';

import { useEffect, useState } from 'react';
import { getPurchaseTestOrders, getPurchaseTestResult, queuePurchaseTest, providerNames, type Destination, type PurchaseTestOrder, type PurchaseTestResult } from './conversions.api';
import { PurchaseRoutingPreview } from './PurchaseRoutingPreview';
import { StatePanel } from '@/shared/components/ui/StatePanel';

export function PurchaseCheckoutTest({ storeId, destination, testCode }: { storeId: string; destination: Destination; testCode: string }) {
  const [orders, setOrders] = useState<PurchaseTestOrder[] | null>(null);
  const [orderId, setOrderId] = useState('');
  const [result, setResult] = useState<PurchaseTestResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const google = destination.provider === 'GOOGLE_ADS';
  const pending = result && ['PENDING', 'PROCESSING', 'RETRY'].includes(result.status);
  const sourceTag = destination.provider === 'META' ? 'meta' : destination.provider === 'TIKTOK' ? 'tiktok' : 'google';
  const validationOnly = google || result?.googleValidationOnly === true || ['VALIDATION_PASSED', 'VALIDATION_WARNINGS'].includes(result?.reasonCode ?? '');
  useEffect(() => {
    if (!pending || !result?.id) return;
    let active = true;
    const timer = setTimeout(() => {
      void getPurchaseTestResult(storeId, result.id).then(value => { if (active) { setResult(value); setError(null); } })
        .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Test status could not be checked.'); });
    }, 5000);
    return () => { active = false; clearTimeout(timer); };
  }, [pending, result, storeId]);
  async function loadOrders() {
    setBusy(true); setError(null);
    try { const value = await getPurchaseTestOrders(storeId); setOrders(value.orders); setOrderId(value.orders[0]?.id ?? ''); }
    catch (err) { setError(err instanceof Error ? err.message.replace(/\s*\([A-Z0-9_]+\)\s*$/, '') : 'Test orders could not be loaded.'); }
    finally { setBusy(false); }
  }
  async function refreshStatus() {
    if (!result?.id || busy) return;
    setBusy(true);
    try { const value = await getPurchaseTestResult(storeId, result.id); setResult(value); setError(null); }
    catch (err) { setError(err instanceof Error ? err.message : 'Test status could not be checked.'); }
    finally { setBusy(false); }
  }
  async function run() {
    if (!orderId || busy || (!google && !testCode.trim())) return;
    setBusy(true); setError(null);
    try { setResult(await queuePurchaseTest(storeId, destination.id, orderId, google ? undefined : testCode.trim())); }
    catch (err) { setError(err instanceof Error ? err.message.replace(/\s*\([A-Z0-9_]+\)\s*$/, '') : 'Checkout test could not start.'); }
    finally { setBusy(false); }
  }
  return <details className="mt-5"><summary className="cursor-pointer font-medium">Test a complete checkout · Development stores</summary>
    <div className="mt-3" aria-label="Development-store checkout test">
      <ol className="list-decimal pl-5 space-y-2"><li>Use your Shopify development store with test payments enabled.</li><li>Accept advertising consent on your storefront, complete a Shopify test-payment checkout, then load the synchronized order below. Load the order below after synchronization.</li><li>Check A explains source routing. Check B sends an isolated request to your selected channel.</li></ol>
      <details className="mt-3"><summary className="cursor-pointer">No campaign? Test source recognition with a tagged visit</summary><p className="mt-2">On this development store, add the following to your storefront URL before browsing and completing a new checkout:</p><code className="block break-all mt-2">?utm_source={sourceTag}&amp;utm_medium=cpc&amp;utm_campaign=metrico-routing-test</code><p className="merchant-muted mt-2">These are test source labels, not a real ad click. They check source routing only. Google receipt testing needs a genuine click identifier or approved customer matching; source tags alone do not supply those.</p></details>
      <p className="merchant-muted mt-2">{google ? 'Google validates the purchase request without uploading it.' : `The purchase is sent with your ${providerNames[destination.provider]} test code. Use a dedicated test tracking source and confirm it in Test Events.`} These deliveries are excluded from Metrico’s live tracking totals.</p>
      <button className="secondary-button mt-3" disabled={busy || Boolean(pending)} onClick={() => void loadOrders()}>Load test orders</button>
      {orders ? orders.length ? <label className="merchant-field mt-3"><span>Test-payment order</span><select value={orderId} onChange={event => { setOrderId(event.target.value); setResult(null); }} disabled={Boolean(pending)}>
        {orders.map(order => <option key={order.id} value={order.id}>{order.name} · {order.currentTotalAmount} {order.currencyCode}</option>)}
      </select></label> : <p className="merchant-muted mt-3">No recent test orders are synchronized. Complete a test checkout, wait for Shopify synchronization, then load again.</p> : null}
      {orders?.length && orderId ? <PurchaseRoutingPreview key={orderId} storeId={storeId} orderId={orderId} /> : null}
      {orders?.length ? <p className="merchant-muted mt-3">Check B · Provider receipt. This isolated test bypasses live source routing; success does not prove the order came from an ad. {google ? 'Google validates only; no conversion is uploaded.' : 'After acceptance, confirm the server Purchase in Events Manager → Test Events.'}</p> : null}
      {orders?.length ? <button className="secondary-button mt-3" disabled={busy || Boolean(pending) || !orderId || (!google && !testCode.trim())} onClick={() => void run()}>{busy ? 'Starting…' : 'Run checkout test'}</button> : null}
      {error ? <StatePanel tone="error" title="Checkout test needs attention." description={error} /> : null}
      {result ? <div role="status" className="merchant-inline-notice mt-3"><strong>{pending ? 'Checkout test queued or retrying.' : validationOnly ? result.reasonCode === 'VALIDATION_WARNINGS' ? 'Google returned validation warnings.' : result.reasonCode === 'VALIDATION_PASSED' || result.status === 'DELIVERED' ? 'Google purchase validation passed. No conversion was uploaded.' : 'Google purchase validation needs attention.' : result.status === 'DELIVERED' ? 'Channel accepted the checkout test.' : 'Checkout test needs attention.'}</strong>
        <p>{result.lastError ?? (validationOnly ? 'No conversion was uploaded. This checks the purchase request, not live delivery or attribution.' : result.status === 'DELIVERED' ? 'Confirm the matching Purchase in the channel’s Test Events screen. Acceptance is not proof of ad attribution.' : 'This test does not count as a live purchase delivery.')}</p>
        <details className="mt-2"><summary className="cursor-pointer">Checkout test reference</summary><p className="break-all">{result.id}</p>{result.providerRequestId ? <p className="break-all">{result.providerRequestId}</p> : null}</details>
        {error && pending ? <button className="secondary-button mt-2" disabled={busy} onClick={() => void refreshStatus()}>Check test status again</button> : null}
      </div> : null}
    </div>
  </details>;
}
