"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { relativeTime } from "@/shared/lib/format";
import { getSyncHealth, type SyncHealth } from "../business-performance.api";
import {
  ALERT_LABEL,
  PROVIDER_LABEL,
  formatBytes,
  supabaseLine,
  syncSummary,
} from "../business-performance.model";
import styles from "../business-performance.module.css";

export function SyncHealthView({ health }: { health: SyncHealth }) {
  const summary = syncSummary(health);
  return (
    <section className={styles.card} aria-labelledby="sync-health-title" data-testid="sync-health">
      <h2 id="sync-health-title">Sync health</h2>
      <p role="status">
        <StatusBadge status={summary.tone === "good" ? "Healthy" : "Needs attention"} tone={summary.tone} /> {summary.headline}
      </p>

      {health.integrations.length > 0 ? (
        <div className={styles.syncGrid}>
          {health.integrations.map((integration) => (
            <div className={styles.syncRow} key={integration.provider} data-provider={integration.provider}>
              <div>
                <strong>{PROVIDER_LABEL[integration.provider]}</strong>
                <div className={styles.syncMeta}>
                  {integration.lastSuccessAt ? `Last synced ${relativeTime(integration.lastSuccessAt)}` : integration.lastSuccessAt === undefined ? "Last sync time not known" : "Never synced"}
                  {" · "}
                  Read today: {formatBytes(integration.bytesToday)}
                </div>
                {integration.alerts.length > 0 ? (
                  <ul className={styles.alerts}>
                    {integration.alerts.map((alert) => (
                      <li key={alert}>{ALERT_LABEL[alert]}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <StatusBadge
                status={integration.freshness === "FRESH" ? "Fresh" : integration.freshness === "STALE" ? "Stale" : "Not synced"}
                tone={integration.freshness === "FRESH" ? "good" : "warn"}
              />
            </div>
          ))}
        </div>
      ) : null}

      <p className={styles.syncMeta}>Database and storage usage: {supabaseLine(health)}</p>
    </section>
  );
}

export function SyncHealthPanel() {
  const { store } = useSession();
  const resource = useApiResource(store ? `sync-health:${store.id}` : null, () => getSyncHealth(store!.id));

  if (!store) return null;
  if (resource.error)
    return (
      <StatePanel
        tone="error"
        title="Sync health could not be loaded."
        description={resource.error}
        action={
          <button className={`secondary-button ${styles.retry}`} type="button" onClick={() => void resource.reload()}>
            Try again
          </button>
        }
      />
    );
  if (!resource.data) return <div className={styles.skeleton} aria-busy="true" aria-label="Loading sync health" />;
  return <SyncHealthView health={resource.data} />;
}
