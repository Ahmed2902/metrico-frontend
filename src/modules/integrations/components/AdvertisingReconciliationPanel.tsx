'use client';

import { plainMessage } from '@/shared/lib/plain-message';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '@/modules/session/SessionProvider';
import { StatePanel } from '@/shared/components/ui/StatePanel';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { useApiResource } from '@/shared/hooks/useApiResource';
import { providerNames, type AdProvider } from '@/modules/advertising/provider-labels';
import { getAdvertisingReconciliation, requestAdvertisingSync } from '../advertising-reconciliation.api';

const at = (value: string | null) => (value ? new Date(value).toLocaleString() : 'Not yet');
const friendlyError = (value: string | null | undefined) =>
  (value ? plainMessage(value, 'This did not finish. Try again in a moment.') : null);

function statusLabel(item: { status: string; manualRequestedAt: string | null; lastSucceededAt: string | null }) {
  if (item.status === 'RUNNING') return 'Updating';
  if (item.status === 'BACKOFF') return 'Retrying';
  if (item.status === 'SUSPENDED') return 'Needs attention';
  if (item.manualRequestedAt) return 'Queued';
  return item.lastSucceededAt ? 'Reporting updated' : 'Waiting';
}

export function AdvertisingReconciliationPanel() {
  const { store, reloadStores } = useSession();
  const resource = useApiResource(
    store ? `advertising-reconciliation:${store.id}` : null,
    () => getAdvertisingReconciliation(store!.id),
  );
  const [busy, setBusy] = useState<AdProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldowns, setCooldowns] = useState<Partial<Record<AdProvider, number>>>({});
  const [now, setNow] = useState(() => Date.now());
  const canManage = store?.role === 'OWNER' || store?.role === 'ADMIN';
  const pending = resource.data?.providers.some(
    (item) => item.status === 'RUNNING' || item.status === 'BACKOFF' || item.manualRequestedAt || item.urgentAt,
  );
  const reload = resource.reload;
  const successes = useRef<string | null>(null);

  useEffect(() => {
    if (!store) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void reload();
    }, pending ? 15_000 : 60_000);
    return () => window.clearInterval(timer);
  }, [store, pending, reload]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!resource.data) return;
    const next = resource.data.providers
      .map((item) => `${item.provider}:${item.lastSucceededAt ?? ''}`)
      .sort()
      .join('|');
    if (successes.current !== null && successes.current !== next) {
      setNotice(null);
      void reloadStores();
    }
    successes.current = next;
  }, [resource.data, reloadStores]);

  async function reloadStatus() {
    setError(null);
    await reload();
  }

  async function sync(provider: AdProvider) {
    if (!store || !canManage || busy) return;
    setBusy(provider); setError(null); setNotice(null);
    try {
      const result = await requestAdvertisingSync(store.id, provider);
      if (result.status === 'COOLDOWN') {
        setCooldowns((current) => ({
          ...current,
          [provider]: result.retryAt ? Date.parse(result.retryAt) : Date.now() + 300_000,
        }));
        setNotice(`${providerNames[provider]} was updated recently. Metrico will allow another manual update after ${result.retryAt ? at(result.retryAt) : 'a short wait'}.`);
      } else {
        setNotice(`${providerNames[provider]} update requested. Metrico will refresh the status automatically when it finishes.`);
      }
      await reload();
    } catch (err) {
      setError(friendlyError(err instanceof Error ? err.message : null) ?? 'We could not request an update for this channel.');
    } finally {
      setBusy(null);
    }
  }

  if (!store) return null;

  return (
    <section className="integration-provider-zone merchant-sync-zone" aria-label="Ad data updates">
      <header className="integration-zone-header merchant-sync-header">
        <div className="integration-zone-marker" aria-hidden="true" />
        <div className="integration-zone-copy">
          <span>Automatic updates</span>
          <h2>Ad data updates</h2>
          <p>Metrico refreshes ad reporting in the background. These updates are separate from sending store events to your ad channels.</p>
        </div>
        <button className="secondary-button" disabled={resource.loading} onClick={() => void reloadStatus()}>
          Check status
        </button>
      </header>

      <div className="integration-zone-body merchant-sync-body">
        {notice ? <div className="merchant-inline-notice" role="status">{notice}</div> : null}
        {error || resource.error ? (
          <StatePanel
            tone="error"
            title="We couldn’t check ad data updates."
            description={friendlyError(error ?? resource.error) ?? 'Try again in a moment.'}
            action={<button className="secondary-button" onClick={() => void reloadStatus()}>Try again</button>}
          />
        ) : null}

        {resource.loading && !resource.data ? (
          <p className="merchant-muted">Checking your connected ad channels…</p>
        ) : resource.data && !resource.data.providers.some(item => item.provider === 'TIKTOK') ? (
          <div className="merchant-empty-state">
            <strong>No ad channels are ready for automatic updates yet.</strong>
            <p>Connect an ad channel and choose the ad account used by this store. Metrico will handle the update schedule after that.</p>
          </div>
        ) : (
          <div className="merchant-sync-grid">
            {resource.data?.providers.filter(item => item.provider === 'TIKTOK').map((item) => {
              const coolingDown = (cooldowns[item.provider] ?? 0) > now;
              const label = statusLabel(item);
              return (
                <article className="merchant-sync-card" key={item.provider}>
                  <div className="merchant-sync-card-head">
                    <h3>{providerNames[item.provider]}</h3>
                    <StatusBadge status={label} />
                  </div>

                  <dl className="merchant-sync-facts">
                    <div><dt>Last ad data update</dt><dd>{at(item.lastSucceededAt)}</dd></div>
                    <div><dt>Last product data update</dt><dd>{at(item.lastCatalogSucceededAt)}</dd></div>
                    <div><dt>Next automatic update</dt><dd>{at(item.nextDailyAt)}</dd></div>
                    {item.retryAt ? <div><dt>Next retry</dt><dd>{at(item.retryAt)}</dd></div> : null}
                    {item.manualRequestedAt ? <div><dt>Requested update</dt><dd>Waiting to start</dd></div> : null}
                  </dl>

                  {item.lastError ? <p className="merchant-sync-message" role="status">The last update did not finish. Metrico will retry automatically.</p> : null}
                  {item.suspendedReason ? <p className="merchant-sync-message">This connection needs attention before automatic updates can continue.</p> : null}

                  {canManage ? (
                    <button
                      className="secondary-button"
                      disabled={Boolean(busy) || item.status === 'RUNNING' || item.status === 'SUSPENDED' || Boolean(item.manualRequestedAt) || coolingDown}
                      onClick={() => void sync(item.provider)}
                    >
                      {busy === item.provider ? 'Requesting update…' : coolingDown ? 'Updated recently' : 'Update now'}
                    </button>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

