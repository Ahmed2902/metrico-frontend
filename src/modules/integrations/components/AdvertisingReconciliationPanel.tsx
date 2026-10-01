'use client';
import { launchFeatures } from '@/shared/config/features';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '@/modules/session/SessionProvider';
import { StatePanel } from '@/shared/components/ui/StatePanel';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { useApiResource } from '@/shared/hooks/useApiResource';
import { providerNames, type AdProvider } from '@/modules/conversions/conversions.api';
import { getAdvertisingReconciliation, requestAdvertisingSync } from '../advertising-reconciliation.api';
const at = (value: string | null) => value ? new Date(value).toLocaleString() : 'Not yet';
export function AdvertisingReconciliationPanel() {
  const { store, reloadStores } = useSession();
  const resource = useApiResource(store ? `advertising-reconciliation:${store.id}` : null, () => getAdvertisingReconciliation(store!.id));
  const [busy, setBusy] = useState<AdProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldowns, setCooldowns] = useState<Partial<Record<AdProvider, number>>>({});
  const [now, setNow] = useState(() => Date.now());
  const canManage = store?.role === 'OWNER' || store?.role === 'ADMIN';
  const pending = resource.data?.providers.some(item => item.status === 'RUNNING' || item.status === 'BACKOFF' || item.manualRequestedAt || item.urgentAt);
  const reload = resource.reload;
  const successes = useRef<string | null>(null);
  // Refresh while visible. Polling never treats an accepted request as completed work.
  useEffect(() => { if (!store) return; const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void reload(); }, pending ? 15_000 : 60_000); return () => window.clearInterval(timer); }, [store, pending, reload]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    if (!resource.data) return;
    const next = resource.data.providers.map(item => `${item.provider}:${item.lastSucceededAt ?? ''}`).sort().join('|');
    if (successes.current !== null && successes.current !== next) { setNotice(null); void reloadStores(); }
    successes.current = next;
  }, [resource.data, reloadStores]);
  async function sync(provider: AdProvider) {
    if (!store || !canManage || busy) return; setBusy(provider); setError(null); setNotice(null);
    try {
      const result = await requestAdvertisingSync(store.id, provider);
      if (result.status === 'COOLDOWN') {
        setCooldowns(current => ({ ...current, [provider]: result.retryAt ? Date.parse(result.retryAt) : Date.now() + 300_000 }));
        setNotice(`${providerNames[provider]} sync is cooling down. Retry after ${result.retryAt ? at(result.retryAt) : 'a few minutes'}.`);
      } else setNotice(`${providerNames[provider]} sync is ${result.status.toLowerCase()}. Status updates automatically; completion is reported by the server.`);
      await reload();
    } catch (err) { setError(err instanceof Error ? err.message : 'Sync could not be requested.'); }
    finally { setBusy(null); }
  }
  if (!store) return null;
  return <section className="integration-provider-zone" aria-label="Advertising sync status">
    <header className="integration-zone-header"><div className="integration-zone-copy"><span>Background updates</span><h2>Advertising sync status</h2><p>Daily reporting and catalog updates run in the background for configured channels.</p></div><button className="secondary-button" disabled={resource.loading} onClick={() => void reload()}>Refresh sync status</button></header>
    <div className="integration-zone-body">
      {notice ? <p role="status">{notice}</p> : null}
      {error || resource.error ? <StatePanel tone="error" title="Sync status action failed." description={error ?? resource.error} /> : null}
      {resource.loading && !resource.data ? <p>Loading sync schedules…</p> : resource.data?.providers.length === 0 ? <p>No advertising schedules yet. Connect a channel and select at least one advertising account.</p> : null}
      <div className="integration-sync-grid">{resource.data?.providers.map(item => {
        const coolingDown = (cooldowns[item.provider] ?? 0) > now;
        const label = item.status === 'IDLE' && item.manualRequestedAt ? 'QUEUED' : item.status === 'BACKOFF' ? 'RETRY SCHEDULED' : item.status;
        return <article className="integration-provider-card" key={item.provider}><h3>{providerNames[item.provider]}</h3><StatusBadge status={label} />
          <dl><dt>Last reporting success</dt><dd>{at(item.lastSucceededAt)}</dd><dt>Last catalog success</dt><dd>{at(item.lastCatalogSucceededAt)}</dd><dt>Next reporting update</dt><dd>{at(item.nextDailyAt)}</dd>{item.nextCatalogAt ? <><dt>Next catalog update</dt><dd>{at(item.nextCatalogAt)}</dd></> : null}{item.retryAt ? <><dt>Retry scheduled</dt><dd>{at(item.retryAt)}</dd></> : null}{item.manualRequestedAt ? <><dt>Manual request queued</dt><dd>{at(item.manualRequestedAt)}</dd></> : null}{item.urgentAt ? <><dt>Event update scheduled</dt><dd>{at(item.urgentAt)}</dd></> : null}</dl>
          {item.lastError ? <p role="status">{item.lastError}</p> : null}{item.suspendedReason ? <p>Paused: {item.suspendedReason}. Check the connection and subscription.</p> : null}
          {canManage && (item.provider !== 'TIKTOK' || launchFeatures.tiktok) ? <button className="secondary-button" disabled={Boolean(busy) || item.status === 'RUNNING' || item.status === 'SUSPENDED' || Boolean(item.manualRequestedAt) || coolingDown} onClick={() => void sync(item.provider)}>{busy === item.provider ? 'Requesting…' : coolingDown ? 'Sync cooldown' : `Sync ${providerNames[item.provider]} now`}</button> : null}
        </article>;
      })}</div>
    </div>
  </section>;
}
