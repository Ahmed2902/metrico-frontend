"use client";

import { plainMessage } from "@/shared/lib/plain-message";
import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, relativeTime } from "@/shared/lib/format";
import { getPixelOperationalHealth } from "../pixel-health.api";

export function PixelOperationalHealthPanel() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const health = useApiResource(
    storeId && canManage ? `pixel-operational-health:${storeId}` : null,
    () => getPixelOperationalHealth(storeId!),
  );

  if (!store || !canManage) return null;

  return (
    <div className="mt-6 rounded-2xl border border-[var(--v3-border)] bg-[var(--v3-surface-soft)] p-4 text-[var(--v3-text)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--v3-text-3)]">Operational health</span>
          <strong className="mt-1 block text-lg">Pixel worker and ingestion state</strong>
          <p className="mt-1 max-w-3xl text-sm text-[var(--v3-text-3)]">
            Backlog and freshness are exposed without inventing healthy/unhealthy thresholds before real-store baselines exist.
          </p>
        </div>
        <button className="secondary-button" type="button" disabled={health.loading} onClick={() => void health.reload()}>
          {health.loading ? "Checking…" : "Refresh health"}
        </button>
      </div>

      {health.error ? (
        <div className="mt-4">
          <StatePanel
            tone="error"
            title="Pixel operational health could not be loaded."
            description={health.error}
            action={<button className="secondary-button" type="button" onClick={() => void health.reload()}>Retry</button>}
          />
        </div>
      ) : null}

      {health.data ? (
        <>
          <div className="provider-detail-row mt-5">
            <Metric label="Accepted events · 24h" value={formatNumber(health.data.collector.acceptedEvents24h)} detail={relativeTime(health.data.collector.lastAcceptedEventAt)} />
            <Metric label="Journey repairs pending" value={formatNumber(health.data.journeyRepair.pending)} detail={oldest(health.data.journeyRepair.oldestQueuedAt)} />
            <Metric label="Order links pending" value={formatNumber(health.data.pendingOrderLinks.pending)} detail={oldest(health.data.pendingOrderLinks.oldestPendingAt)} />
            <Metric
              label="Retention cleanup"
              value={formatNumber(health.data.retention.expiredEventsPendingCleanup + health.data.retention.expiredSessionsPendingCleanup)}
              detail={`${formatNumber(health.data.retention.expiredEventsPendingCleanup)} events · ${formatNumber(health.data.retention.expiredSessionsPendingCleanup)} sessions`}
            />
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <RollupCard
              label="Behavior rollup"
              pending={health.data.behaviorRollup.pendingSessions}
              lastRolledUpAt={health.data.behaviorRollup.lastRolledUpAt}
              oldestDirtyAt={health.data.behaviorRollup.oldestDirtyAt}
              error={health.data.behaviorRollup.lastError}
            />
            <RollupCard
              label="Attribution rollup"
              pending={health.data.attributionRollup.pendingSessions}
              lastRolledUpAt={health.data.attributionRollup.lastRolledUpAt}
              oldestDirtyAt={health.data.attributionRollup.oldestDirtyAt}
              error={health.data.attributionRollup.lastError}
            />
          </div>

          {health.data.installation.lastError ? (
            <div className="mt-4">
              <StatePanel tone="error" eyebrow="PIXEL INSTALLATION" title="The installation reports an error." description={plainMessage(health.data.installation.lastError, "Shopify did not confirm the pixel. Open Connections and enable tracking again.")} />
            </div>
          ) : null}

          <p className="mt-4 text-xs leading-relaxed text-[var(--v3-text-3)]">
            Checked {relativeTime(health.data.checkedAt)}. Rejected collector batches are intentionally counted in application logs rather than persisted with shopper payloads.
          </p>
        </>
      ) : health.loading ? <div className="surface-loading mt-4">Reading Pixel worker state…</div> : null}
    </div>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function RollupCard({ label, pending, lastRolledUpAt, oldestDirtyAt, error }: { label: string; pending: number; lastRolledUpAt: string | null; oldestDirtyAt: string | null; error: string | null }) {
  return (
    <div className="rounded-xl border border-[var(--v3-border)] bg-[var(--v3-surface)] p-4">
      <div className="flex items-center justify-between gap-3"><strong>{label}</strong><span className="text-sm text-[var(--v3-text-3)]">{formatNumber(pending)} pending</span></div>
      <p className="mt-2 text-sm text-[var(--v3-text-3)]">Last rollup {relativeTime(lastRolledUpAt)} · {oldestDirtyAt ? `oldest pending ${relativeTime(oldestDirtyAt)}` : "no queued sessions"}</p>
      {error ? <p className="mt-2 text-sm font-medium text-[var(--v3-danger)]">{plainMessage(error, "The last update did not finish.")}</p> : null}
    </div>
  );
}

function oldest(value: string | null) {
  return value ? `Oldest ${relativeTime(value)}` : "No backlog";
}
