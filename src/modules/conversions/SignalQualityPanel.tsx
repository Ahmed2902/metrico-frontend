'use client';
import { useState } from 'react';
import { useSession } from '@/modules/session/SessionProvider';
import { getBillingState } from '@/modules/billing/billing.api';
import { useApiResource } from '@/shared/hooks/useApiResource';
import { StatePanel } from '@/shared/components/ui/StatePanel';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { storeApi } from '@/shared/lib/store-api';
import { providerNames, type AdProvider } from './conversions.api';
import styles from './signals.module.css';

type Coverage = { denominator: number; clickId: number; browserId: number; email: number; phone: number; externalId: number; userAgent: number; ip: number };
type Fact = { eventName: string; status: string; reasonCode: string | null; total: number; lastDelivery: string | null; coverage: Coverage };
type SignalHealth = { commercePurchases: number; enhancedMatchingApproved: boolean; providers: Array<{ provider: AdProvider; connection?: { status: string; tokenExpired?: boolean; permissionAvailable?: boolean; credentialSource?: string }; destinations: Array<{ id: string; name: string | null; active: boolean; enhancedMatching: boolean; funnelEvents: boolean }>; facts: Fact[] }> };
const labels = { clickId: 'Ad click identifier', browserId: 'Browser identifier', email: 'Email', phone: 'Phone', externalId: 'Customer identifier', userAgent: 'Browser context', ip: 'Purchase IP context' } as const;
function countCoverage(facts: Fact[]) {
  return facts.reduce<Coverage>((sum, f) => { for (const key of Object.keys(sum) as Array<keyof Coverage>) sum[key] += f.coverage[key]; return sum; }, { denominator: 0, clickId: 0, browserId: 0, email: 0, phone: 0, externalId: 0, userAgent: 0, ip: 0 });
}
const reasons: Record<string, string> = { CHECKOUT_PROOF_UNAVAILABLE: 'Customer matching needs a verified Shopify checkout relationship; permitted browser signals can still be shared.', SHOPIFY_MATCHING_API_UPGRADE_REQUIRED: 'Update the Shopify connection API version to enable verified customer matching.', CONSENT_BLOCKED: 'The shopper withdrew advertising permission.', MISSING_MATCH_IDENTIFIER: 'No permitted matching identifier is available.', CONNECTION_REAUTH_REQUIRED: 'Reconnect this ad channel to resume sharing.', ENTITLEMENT_BLOCKED: 'Your current plan does not include this ad channel.', PROVIDER_REJECTED: 'The ad platform rejected the event. Review sharing activity.', PROVIDER_RETRY: 'Stride will retry a temporary delivery failure.', EVENT_EXPIRED: 'The event expired before it could be sent.', INSTALLATION_REVOKED: 'Sharing stopped for an older Shopify installation.' };

export function SignalQualityPanel() {
  const { store } = useSession();
  const billing = useApiResource(store ? `billing:${store.id}` : null, () => getBillingState(store!.id));
  const health = useApiResource(store && billing.data?.accessActive ? `signals:${store.id}` : null, () => storeApi<SignalHealth>(store!.id, '/conversion-delivery/signal-health'));
  const [busy, setBusy] = useState<string | null>(null); const [message, setMessage] = useState<string | null>(null);
  const canManage = store?.role === 'OWNER' || store?.role === 'ADMIN';
  async function update(id: string, enhancedMatching: boolean, funnelEvents: boolean) {
    if (!store || !canManage || busy) return;
    const storeId = store.id; setBusy(id); setMessage(null);
    try { await storeApi(storeId, `/conversion-delivery/destinations/${encodeURIComponent(id)}/signals`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enhancedMatching, funnelEvents }) }); await health.reload(); setMessage('Signal sharing settings updated.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Settings could not be updated. Try again.'); }
    finally { setBusy(null); }
  }
  if (!store || !billing.data?.accessActive) return null;
  return <section className={styles.panel} aria-label="Conversion signal quality">
    <div className={styles.heading}><div><h2>Conversion signals</h2><p>See what your connected ad platforms receive and where matching evidence is missing.</p></div><button className="secondary-button" disabled={health.loading} onClick={() => void health.reload()}>Refresh signals</button></div>
    {message ? <p role="status">{message}</p> : null}
    {health.error ? <StatePanel tone="error" title="Signal quality is unavailable" description={health.error} action={<button className="secondary-button" onClick={() => void health.reload()}>Try again</button>} /> : health.loading && !health.data ? <p role="status">Loading conversion signals…</p> : null}
    {health.data ? <p>{health.data.commercePurchases} Shopify purchases recorded in the last 30 days. Delivery counts can differ because of consent, identifiers and enabled destinations.</p> : null}
    <div className={styles.providers}>{health.data?.providers?.map(provider => {
      const purchases = provider.facts.filter(f => f.eventName === 'PURCHASE'); const coverage = countCoverage(purchases);
      const sent = purchases.filter(f => f.status === 'DELIVERED').reduce((n, f) => n + f.total, 0);
      const total = purchases.reduce((n, f) => n + f.total, 0); const connected = provider.destinations.some(d => d.active);
      const failures = provider.facts.filter(f => f.reasonCode); const connectionIssue = provider.connection && (provider.connection.tokenExpired || provider.connection.permissionAvailable === false || !['ACTIVE', 'NOT_CONNECTED'].includes(provider.connection.status)); const latest = provider.facts.flatMap(f => f.lastDelivery ? [f.lastDelivery] : []).sort().at(-1);
      return <article key={provider.provider} className={styles.provider}>
        <div className={styles.heading}><h3>{providerNames[provider.provider]}</h3><StatusBadge status={failures.length || connectionIssue ? 'Needs attention' : connected ? 'Sharing active' : 'Not sharing'} tone={failures.length || connectionIssue ? 'warn' : connected ? 'good' : 'neutral'} /></div>
        <p>{sent} of {total} queued purchases acknowledged by the platform in the last 30 days.</p>{connectionIssue ? <p>Reconnect this ad channel or review its sharing permissions.</p> : null}
        <dl className={styles.coverage}>{Object.entries(labels).filter(([key]) => provider.provider !== 'GOOGLE_ADS' || !['browserId', 'externalId', 'userAgent', 'ip'].includes(key)).map(([key, label]) => { const count = coverage[key as keyof typeof labels]; return <div key={key}><dt>{label}</dt><dd>{coverage.denominator ? `${Math.round(count / coverage.denominator * 100)}%` : 'No measured events'}<small>{count} / {coverage.denominator}</small></dd></div>; })}</dl>
        <p className={styles.note}>Coverage describes available identifiers on delivery attempts. It does not measure whether the platform matched a customer.</p>
        {latest ? <p>Last successful delivery: <time dateTime={latest}>{new Date(latest).toLocaleString()}</time></p> : <p>No successful delivery recorded yet.</p>}
        {failures.length ? <ul>{failures.map((f, index) => <li key={`${f.reasonCode}:${index}`}>{reasons[f.reasonCode!] ?? 'Review sharing activity for details.'} ({f.total} events)</li>)}</ul> : null}
        {provider.destinations.filter(d => d.active).map(destination => <div className={styles.settings} key={destination.id}>
          {canManage ? <><label><input type="checkbox" checked={destination.enhancedMatching} disabled={Boolean(busy) || !health.data?.enhancedMatchingApproved} onChange={event => void update(destination.id, event.target.checked, destination.funnelEvents)} /> Share permitted Shopify customer matching data</label>
            {provider.provider !== 'GOOGLE_ADS' ? <label><input type="checkbox" checked={destination.funnelEvents} disabled={Boolean(busy)} onChange={event => void update(destination.id, destination.enhancedMatching, event.target.checked)} /> Share storefront funnel events</label> : null}</> : <><p>{destination.enhancedMatching ? 'Enhanced matching active' : 'Enhanced matching off'}</p>{provider.provider !== 'GOOGLE_ADS' ? <p>Storefront funnel sharing {destination.funnelEvents ? 'on' : 'off'}</p> : null}</>}
          {!health.data?.enhancedMatchingApproved ? <p className={styles.note}>Customer matching is awaiting Shopify protected customer data approval.</p> : null}
        </div>)}
      </article>;
    })}</div>
    <p className={styles.note}>Shopify remains the source of purchase truth. Stride uses observed, consented evidence. Other tracking apps and native platform integrations may count events separately.</p>
  </section>;
}

type AcquisitionReport = { truncated: boolean; items: Array<{ channel: string; provider: string | null; paid: boolean | null; touches: number; exactAdTouches: number; campaigns?: Array<{ campaignId: string; adSetId: string | null; adId: string | null; touches: number }> }> };
export function AcquisitionPanel() {
  const { store } = useSession();
  const billing = useApiResource(store ? `billing:${store.id}` : null, () => getBillingState(store!.id));
  const report = useApiResource(store && billing.data?.accessActive ? `acquisition:${store.id}` : null, () => storeApi<AcquisitionReport>(store!.id, '/conversion-delivery/acquisition'));
  const [channel, setChannel] = useState('');
  if (!store || !billing.data?.accessActive) return null;
  const channels = [...new Set(report.data?.items?.map(item => item.channel) ?? [])];
  return <section className={styles.panel} aria-label="Observed acquisition channels"><div className={styles.heading}><div><h2>How visitors arrive</h2><p>Observed touch history across paid, organic, email and referral visits in the last 30 days.</p></div><label>Channel<select value={channel} onChange={event => setChannel(event.target.value)}><option value="">All channels</option>{channels.map(c => <option key={c} value={c}>{c.toLowerCase().replaceAll('_', ' ')}</option>)}</select></label></div>
    {report.error ? <StatePanel tone="error" title="Acquisition evidence is unavailable" description={report.error} action={<button className="secondary-button" onClick={() => void report.reload()}>Try again</button>} /> : null}
    {report.loading && !report.data ? <p role="status">Loading acquisition channels…</p> : report.data?.items?.length === 0 ? <p>Channels will appear after Stride records permitted storefront visits.</p> : null}
    <div className={styles.tableScroll}><table><caption>Observed acquisition touches by channel and source</caption><thead><tr><th scope="col">Channel</th><th scope="col">Source</th><th scope="col">Touches</th><th scope="col">Exact ad evidence</th></tr></thead><tbody>{report.data?.items?.filter(item => !channel || item.channel === channel).map(item => <tr key={`${item.channel}:${item.provider}:${item.paid}`}><td>{item.channel.toLowerCase().replaceAll('_', ' ')}{item.channel === 'OTHER' && item.paid ? ' (paid)' : ''}</td><td>{item.provider?.toLowerCase() ?? (item.channel === 'DIRECT' ? 'Direct' : 'Unknown')}</td><td>{item.touches}</td><td>{item.exactAdTouches}{item.campaigns?.length ? <details><summary>View exact ad evidence</summary><ul>{item.campaigns.map(c => <li key={`${c.campaignId}:${c.adSetId}:${c.adId}`}>Campaign {c.campaignId}{c.adSetId ? ` · Ad set ${c.adSetId}` : ''}{c.adId ? ` · Ad ${c.adId}` : ''}: {c.touches} touches</li>)}</ul></details> : null}</td></tr>)}</tbody></table></div>
    <p className={styles.note}>{report.data?.truncated ? 'Showing the latest 10,000 observed touches. ' : ''}Touches are visits in a journey, not unique customers or proof an ad caused a sale. Google click evidence without a confirmed channel appears as other paid traffic.</p>
  </section>;
}
