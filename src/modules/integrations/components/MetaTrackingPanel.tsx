"use client";

import { openProviderAuthorization } from "@/modules/shopify/shopify-app";

import { useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import {
  applyMetaTracking,
  beginMetaTrackingPermissionUpgrade,
  getMetaTrackingAudit,
} from "@/modules/advertising/meta-tracking.api";
import type { MetaTrackingApplyResult } from "@/modules/advertising/meta-tracking.types";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { formatNumber } from "@/shared/lib/format";

const MAX_APPLY_BATCH = 50;

type TrackingPreview = {
  result: MetaTrackingApplyResult;
  adIds: string[];
};

export function MetaTrackingPanel() {
  const { store } = useSession();
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const connected = store?.metaConnection?.status === "ACTIVE";
  const storeId = store?.id ?? null;
  const audit = useApiResource(
    storeId && connected && canManage ? `meta-tracking:${storeId}` : null,
    () => getMetaTrackingAudit(storeId!),
  );
  const [busy, setBusy] = useState<"permission" | "preview" | "apply" | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [preview, setPreview] = useState<TrackingPreview | null>(null);
  const [reviewAccepted, setReviewAccepted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const targetAds = useMemo(
    () => (audit.data?.ads ?? [])
      .filter((ad) => ad.trackingStatus !== "EXACT" && ad.automaticSupported)
      .slice(0, MAX_APPLY_BATCH)
      .map((ad) => ad.metaAdId),
    [audit.data?.ads],
  );

  if (!store || !connected) return null;

  if (!canManage) {
    return (
      <div className="mt-6">
        <StatePanel eyebrow="META TRACKING" title="Tracking configuration is owner/admin only." description="Your current role can use advertising analytics, but it cannot inspect or change provider tracking configuration." />
      </div>
    );
  }

  const data = audit.data;
  const manualRemaining = data?.ads.filter((ad) => ad.trackingStatus !== "EXACT" && !ad.automaticSupported).length ?? 0;
  const installed = data?.coverage.exact ?? 0;
  const total = data?.coverage.total ?? 0;

  async function copyTemplate() {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.manualConfiguration.urlParameters);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setMutationError("The browser could not copy the tracking template. Select the template manually instead.");
    }
  }

  async function requestPermission() {
    if (!storeId) return;
    setBusy("permission");
    setMutationError(null);
    try {
      await openProviderAuthorization(() => beginMetaTrackingPermissionUpgrade(storeId));
      setBusy(null);
    } catch (error) {
      setBusy(null);
      setMutationError(errorMessage(error, "Meta ads_management authorization could not be started"));
    }
  }

  async function previewAutomaticSetup() {
    if (!storeId || targetAds.length === 0) return;
    const adIds = [...targetAds];
    setBusy("preview");
    setMutationError(null);
    setNotice(null);
    setReviewAccepted(false);
    try {
      const result = await applyMetaTracking(storeId, { adIds, dryRun: true });
      setPreview({ result, adIds });
    } catch (error) {
      setPreview(null);
      setMutationError(errorMessage(error, "Meta tracking preview could not be created"));
    } finally {
      setBusy(null);
    }
  }

  async function applyPreview() {
    if (!storeId || !reviewAccepted || !preview || preview.adIds.length === 0) return;
    setBusy("apply");
    setMutationError(null);
    setNotice(null);
    try {
      const result = await applyMetaTracking(storeId, { adIds: preview.adIds, dryRun: false });
      const updated = result.results.filter((item) => item.status === "UPDATED").length;
      const manual = result.results.filter((item) => item.status === "MANUAL_REQUIRED").length;
      const failed = result.results.filter((item) => item.status === "FAILED").length;
      setNotice(`${updated} ad${updated === 1 ? "" : "s"} updated${manual ? ` · ${manual} manual` : ""}${failed ? ` · ${failed} failed` : ""}. Sync Meta before relying on local hierarchy snapshots.`);
      setPreview(null);
      setReviewAccepted(false);
      await audit.reload();
    } catch (error) {
      setMutationError(errorMessage(error, "Meta tracking changes could not be applied"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-6 grid gap-4">
      <section className="meta-tracking-workflow" aria-label="Meta tracking setup workflow">
        <WorkflowStep number="1" title="Audit" detail={data ? `${formatNumber(total)} synced ads checked` : "Check synced ads"} state={data ? "done" : "active"} />
        <WorkflowStep number="2" title="Review" detail={data ? `${formatNumber(total - installed)} need attention` : "Review coverage"} state={data ? (total - installed > 0 ? "active" : "done") : "pending"} />
        <WorkflowStep number="3" title="Auto-fix supported" detail={data ? `${formatNumber(targetAds.length)} eligible now` : "Optional"} state={data && targetAds.length > 0 ? (data.managementPermissionGranted ? "active" : "pending") : data ? "done" : "pending"} />
        <WorkflowStep number="4" title="Manual remaining" detail={data ? `${formatNumber(manualRemaining)} manual ad${manualRemaining === 1 ? "" : "s"}` : "Unsupported formats"} state={data && manualRemaining > 0 ? "active" : data ? "done" : "pending"} />
        <WorkflowStep number="5" title="Re-sync Meta" detail={notice ? "Sync after the applied changes" : "Refresh hierarchy after changes"} state={notice ? "active" : total > 0 && installed === total ? "active" : "pending"} />
      </section>

      <section className="v1-data-surface">
        <div className="v1-data-toolbar">
          <div><span>Ad identity</span><h3>Metrico tracking coverage</h3></div>
          <StatusBadge status={data ? `${data.coverage.exactPercent}% INSTALLED` : "CHECKING"} tone={data?.coverage.exactPercent === 100 ? "good" : data?.coverage.exactPercent ? "warn" : "neutral"} />
        </div>

        {audit.loading && !data ? <div className="surface-loading">Checking synced Meta ads…</div> : null}
        {audit.error ? <StatePanel tone="error" title="Meta tracking coverage could not be loaded." description={audit.error} action={<button className="secondary-button" type="button" onClick={() => void audit.reload()}>Retry audit</button>} /> : null}
        {mutationError ? <StatePanel tone="error" title="Tracking setup was not changed." description={mutationError} /> : null}
        {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Meta tracking</span><strong>{notice}</strong></div></div> : null}

        {data ? (
          <>
            <div className="provider-stat-grid">
              <div><span>Synced ads</span><strong>{formatNumber(data.coverage.total)}</strong></div>
              <div><span>Installed</span><strong>{formatNumber(data.coverage.exact)}</strong></div>
              <div><span>Partially installed</span><strong>{formatNumber(data.coverage.partial)}</strong></div>
              <div><span>Not installed</span><strong>{formatNumber(data.coverage.missing)}</strong></div>
              <div><span>Automatic setup permission</span><strong>{data.managementPermissionGranted ? "Granted" : "Not requested"}</strong></div>
            </div>

            <div className="mt-5 rounded-2xl border border-[var(--v3-border)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-60">Manual setup · always available</span>
                  <strong className="mt-1 block text-sm">Add the Metrico identifiers in Meta Ads Manager.</strong>
                  <p className="mt-1 max-w-3xl text-sm opacity-70">Existing UTM parameters can stay. These additional Metrico IDs let storefront touches resolve back to the exact campaign, ad set and ad.</p>
                </div>
                <button className="secondary-button" type="button" onClick={() => void copyTemplate()}>{copied ? "Copied" : "Copy template"}</button>
              </div>
              <code className="mt-4 block overflow-x-auto rounded-xl border border-[var(--v3-border)] px-3 py-3 text-xs">{data.manualConfiguration.urlParameters}</code>
            </div>

            <div className="mt-5 rounded-2xl border border-[var(--v3-border)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-60">Automatic setup · optional</span>
                  <strong className="mt-1 block text-sm">Install Metrico tracking on supported ads</strong>
                  <p className="mt-1 max-w-3xl text-sm opacity-70">Metrico only adds tracking parameters here. It does not change budgets, bids, targeting, schedules or delivery status. Some creative formats must still be configured manually.</p>
                </div>
                {!data.managementPermissionGranted ? (
                  <button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void requestPermission()}>{busy === "permission" ? "Opening Meta…" : "Authorize automatic setup"}</button>
                ) : (
                  <StatusBadge status="AUTOMATIC SETUP READY" tone="good" />
                )}
              </div>

              {data.managementPermissionGranted ? (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button className="secondary-button" type="button" disabled={busy !== null || targetAds.length === 0} onClick={() => void previewAutomaticSetup()}>{busy === "preview" ? "Building preview…" : `Preview ${targetAds.length} eligible ad${targetAds.length === 1 ? "" : "s"}`}</button>
                  <span className="text-xs opacity-65">Automatic batches are capped at {MAX_APPLY_BATCH}; unsupported formats remain manual.</span>
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </section>

      {data?.ads.length ? (
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Per-ad setup</span><h3>Tracking audit</h3></div><span className="text-sm opacity-65">Existing URL parameters are preserved</span></div>
          <div className="table-wrap">
            <table className="v1-analytics-table">
              <thead><tr><th>Ad</th><th>Metrico tracking</th><th>Setup method</th><th>Existing URL parameters</th></tr></thead>
              <tbody>{data.ads.map((ad) => <tr key={ad.metaAdId}><td><div className="v1-table-primary"><strong>{ad.name}</strong><span>{ad.metaAdId}</span></div></td><td><StatusBadge status={trackingStatusLabel(ad.trackingStatus)} tone={ad.trackingStatus === "EXACT" ? "good" : ad.trackingStatus === "PARTIAL" ? "warn" : "danger"} /></td><td>{ad.automaticSupported ? <StatusBadge status="AUTO-FIX AVAILABLE" tone="good" /> : <div className="v1-table-primary"><strong>Manual setup required</strong><span>{automaticSkipReason(ad.automaticSkipReason)}</span></div>}</td><td className="max-w-[30rem]"><div className="v1-table-primary"><strong>{ad.currentUrlTags ? "Parameters detected" : "No URL parameters"}</strong><span className="truncate">{ad.currentUrlTags ?? "Add the Metrico template in Meta Ads Manager"}</span></div></td></tr>)}</tbody>
            </table>
          </div>
        </section>
      ) : null}

      {preview ? (
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Preview · no Meta writes yet</span><h3>Automatic tracking setup</h3></div><StatusBadge status="PREVIEW ONLY" tone="info" /></div>
          <div className="v1-evidence-list">
            <div><strong>{formatNumber(preview.result.results.filter((item) => item.status === "PLANNED").length)} ready</strong><span>Supported ads where Metrico would preserve existing URL parameters and add exact Meta IDs.</span></div>
            <div><strong>{formatNumber(preview.result.results.filter((item) => item.status === "MANUAL_REQUIRED").length)} manual</strong><span>These creative formats cannot be changed automatically.</span></div>
            <div><strong>{formatNumber(preview.result.results.filter((item) => item.status === "SKIPPED").length)} already installed</strong><span>Ads that already have the full Metrico tracking template remain untouched.</span></div>
            {preview.result.results.some((item) => item.status === "FAILED") ? <div><strong>{formatNumber(preview.result.results.filter((item) => item.status === "FAILED").length)} failed</strong><span>These ads will not be changed; inspect the failure before applying the remaining batch.</span></div> : null}
          </div>
          <label className="mt-4 flex items-start gap-3 rounded-xl border border-[var(--v3-border)] p-4 text-sm"><input className="mt-1" type="checkbox" checked={reviewAccepted} onChange={(event) => setReviewAccepted(event.target.checked)} /><span><strong className="block">I understand Meta may review ads after a creative assignment.</strong><span className="opacity-70">Apply uses exactly the {preview.adIds.length} ad{preview.adIds.length === 1 ? "" : "s"} included in this preview. Only tracking parameters are changed.</span></span></label>
          <div className="mt-4 flex flex-wrap gap-3"><button className="primary-button" type="button" disabled={!reviewAccepted || busy !== null} onClick={() => void applyPreview()}>{busy === "apply" ? "Applying tracking…" : "Apply previewed tracking changes"}</button><button className="secondary-button" type="button" disabled={busy !== null} onClick={() => { setPreview(null); setReviewAccepted(false); }}>Cancel preview</button></div>
        </section>
      ) : null}
    </div>
  );
}

function WorkflowStep({ number, title, detail, state }: { number: string; title: string; detail: string; state: "done" | "active" | "pending" }) {
  return <div className={`meta-tracking-workflow-step ${state}`}><span className="meta-tracking-workflow-number">{state === "done" ? "✓" : number}</span><div><strong>{title}</strong><small>{detail}</small></div></div>;
}

function trackingStatusLabel(status: string) {
  if (status === "EXACT") return "INSTALLED";
  if (status === "PARTIAL") return "PARTIALLY INSTALLED";
  return "NOT INSTALLED";
}

function automaticSkipReason(reason: string | null) {
  if (reason === "DYNAMIC_CREATIVE") return "Dynamic creative requires manual setup";
  if (reason === "CREATIVE_MISSING") return "Creative data is missing from the synced ad";
  if (reason === "UNSUPPORTED_CREATIVE_SHAPE") return "This creative format requires manual setup";
  return "Automatic setup is unavailable for this ad";
}
