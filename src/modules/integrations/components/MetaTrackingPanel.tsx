"use client";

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
import { formatNumber, titleCase } from "@/shared/lib/format";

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
        <StatePanel eyebrow="META TRACKING" title="Tracking setup is owner/admin only." description="Your current role can use advertising analytics, but it cannot inspect or change Meta URL tracking setup." />
      </div>
    );
  }

  const data = audit.data;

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
      const result = await beginMetaTrackingPermissionUpgrade(storeId);
      window.location.assign(result.authorizationUrl);
    } catch (error) {
      setBusy(null);
      setMutationError(errorMessage(error, "Meta permission authorization could not be started"));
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
      setNotice(`${updated} ad${updated === 1 ? "" : "s"} updated${manual ? ` · ${manual} manual` : ""}${failed ? ` · ${failed} failed` : ""}. Sync Meta to refresh the local ad snapshot.`);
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
      <section className="v1-data-surface">
        <div className="v1-data-toolbar">
          <div><span>Ad identity setup</span><h3>Stride tracking</h3></div>
          <StatusBadge status={data ? `${data.coverage.exactPercent}% INSTALLED` : "CHECKING"} tone={data?.coverage.exactPercent === 100 ? "good" : data?.coverage.exactPercent ? "warn" : "neutral"} />
        </div>

        {audit.loading && !data ? <div className="surface-loading">Checking synced Meta ads…</div> : null}
        {audit.error ? <StatePanel tone="error" title="Stride tracking status could not be loaded." description={audit.error} action={<button className="secondary-button" type="button" onClick={() => void audit.reload()}>Retry audit</button>} /> : null}
        {mutationError ? <StatePanel tone="error" title="Tracking setup was not changed." description={mutationError} /> : null}
        {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Meta tracking</span><strong>{notice}</strong></div></div> : null}

        {data ? (
          <>
            <div className="provider-stat-grid">
              <div><span>Synced ads</span><strong>{formatNumber(data.coverage.total)}</strong></div>
              <div><span>Installed</span><strong>{formatNumber(data.coverage.exact)}</strong></div>
              <div><span>Partially installed</span><strong>{formatNumber(data.coverage.partial)}</strong></div>
              <div><span>Not installed</span><strong>{formatNumber(data.coverage.missing)}</strong></div>
              <div><span>Automatic setup</span><strong>{data.managementPermissionGranted ? "Authorized" : "Not authorized"}</strong></div>
            </div>

            <div className="mt-5 rounded-2xl border border-zinc-200/80 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-60">Manual setup · always available</span>
                  <strong className="mt-1 block text-sm">Add the Stride parameters in Meta Ads Manager.</strong>
                  <p className="mt-1 max-w-3xl text-sm opacity-70">Existing UTM parameters can stay. These extra IDs let Stride tie storefront visits back to the exact Meta campaign, ad set and ad.</p>
                </div>
                <button className="secondary-button" type="button" onClick={() => void copyTemplate()}>{copied ? "Copied" : "Copy template"}</button>
              </div>
              <code className="mt-4 block overflow-x-auto rounded-xl border border-zinc-200/80 px-3 py-3 text-xs">{data.manualConfiguration.urlParameters}</code>
            </div>

            <div className="mt-5 rounded-2xl border border-zinc-200/80 p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-60">Automatic setup · optional</span>
                  <strong className="mt-1 block text-sm">Install Stride tracking on supported ads</strong>
                  <p className="mt-1 max-w-3xl text-sm opacity-70">Stride only changes tracking parameters here. It does not change budgets, bids, targeting, schedules or delivery status. Meta may review a creative after reassignment.</p>
                </div>
                {!data.managementPermissionGranted ? (
                  <button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void requestPermission()}>{busy === "permission" ? "Opening Meta…" : "Authorize automatic setup"}</button>
                ) : (
                  <StatusBadge status="AUTOMATIC SETUP AUTHORIZED" tone="good" />
                )}
              </div>

              {data.managementPermissionGranted ? (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button className="secondary-button" type="button" disabled={busy !== null || targetAds.length === 0} onClick={() => void previewAutomaticSetup()}>{busy === "preview" ? "Building preview…" : `Preview ${targetAds.length} eligible ad${targetAds.length === 1 ? "" : "s"}`}</button>
                  <span className="text-xs opacity-65">Automatic batches are capped at {MAX_APPLY_BATCH}; unsupported or dynamic creatives stay in the manual group.</span>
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
              <thead><tr><th>Ad</th><th>Stride tracking</th><th>Setup method</th><th>Existing parameters</th></tr></thead>
              <tbody>{data.ads.map((ad) => {
                const urlSummary = summarizeUrlTags(ad.currentUrlTags);
                return (
                  <tr key={ad.metaAdId}>
                    <td><div className="v1-table-primary"><strong>{ad.name}</strong><span>{ad.metaAdId}</span></div></td>
                    <td><StatusBadge status={trackingStatusLabel(ad.trackingStatus)} tone={ad.trackingStatus === "EXACT" ? "good" : ad.trackingStatus === "PARTIAL" ? "warn" : "danger"} /></td>
                    <td>{ad.automaticSupported ? <StatusBadge status="AUTO-FIX AVAILABLE" tone="good" /> : <div className="v1-table-primary"><strong>Manual setup required</strong><span>{automaticSkipLabel(ad.automaticSkipReason)}</span></div>}</td>
                    <td className="max-w-[30rem]"><div className="v1-table-primary"><strong>{urlSummary.label}</strong><span title={ad.currentUrlTags ?? undefined}>{urlSummary.detail}</span></div></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </section>
      ) : null}

      {preview ? (
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Preview · no Meta writes yet</span><h3>Automatic setup preview</h3></div><StatusBadge status="PREVIEW ONLY" tone="info" /></div>
          <div className="v1-evidence-list">
            <div><strong>{formatNumber(preview.result.results.filter((item) => item.status === "PLANNED").length)} ready for automatic setup</strong><span>Stride will preserve existing URL parameters and add the exact campaign, ad set and ad identifiers.</span></div>
            <div><strong>{formatNumber(preview.result.results.filter((item) => item.status === "MANUAL_REQUIRED").length)} manual</strong><span>These creative formats are intentionally not rebuilt automatically.</span></div>
            <div><strong>{formatNumber(preview.result.results.filter((item) => item.status === "SKIPPED").length)} already installed</strong><span>Configured ads stay untouched.</span></div>
            {preview.result.results.some((item) => item.status === "FAILED") ? <div><strong>{formatNumber(preview.result.results.filter((item) => item.status === "FAILED").length)} failed</strong><span>These ads will not be changed; review the failure before applying the rest of the batch.</span></div> : null}
          </div>
          <label className="mt-4 flex items-start gap-3 rounded-xl border border-zinc-200/80 p-4 text-sm"><input className="mt-1" type="checkbox" checked={reviewAccepted} onChange={(event) => setReviewAccepted(event.target.checked)} /><span><strong className="block">I understand Meta may review ads after a creative assignment.</strong><span className="opacity-70">Apply uses exactly the {preview.adIds.length} ad{preview.adIds.length === 1 ? "" : "s"} included in this preview. Only tracking parameters are changed.</span></span></label>
          <div className="mt-4 flex flex-wrap gap-3"><button className="primary-button" type="button" disabled={!reviewAccepted || busy !== null} onClick={() => void applyPreview()}>{busy === "apply" ? "Applying tracking…" : "Apply previewed changes"}</button><button className="secondary-button" type="button" disabled={busy !== null} onClick={() => { setPreview(null); setReviewAccepted(false); }}>Cancel preview</button></div>
        </section>
      ) : null}
    </div>
  );
}

function trackingStatusLabel(status: string) {
  if (status === "EXACT") return "INSTALLED";
  if (status === "PARTIAL") return "PARTIALLY INSTALLED";
  return "NOT INSTALLED";
}

function automaticSkipLabel(reason: string | null | undefined) {
  if (reason === "DYNAMIC_CREATIVE") return "Dynamic creative — add tracking manually";
  if (reason === "CREATIVE_MISSING") return "Creative details are unavailable";
  if (reason === "UNSUPPORTED_CREATIVE_SHAPE") return "This creative format needs manual setup";
  return reason ? titleCase(reason) : "Automatic setup is unavailable";
}

function summarizeUrlTags(value: string | null | undefined) {
  if (!value) return { label: "No URL parameters", detail: "Stride identifiers are missing" };
  const params = new URLSearchParams(value.trim().replace(/^\?/, ""));
  const hasUtm = [...params.keys()].some((key) => key.toLowerCase().startsWith("utm_"));
  const strideCount = ["stride_meta_campaign_id", "stride_meta_adset_id", "stride_meta_ad_id"].filter((key) => params.has(key)).length;
  if (strideCount === 3) return { label: hasUtm ? "UTMs + Stride IDs" : "Stride IDs installed", detail: value };
  if (strideCount > 0) return { label: hasUtm ? "UTMs + partial Stride IDs" : "Partial Stride IDs", detail: value };
  if (hasUtm) return { label: "UTMs detected · Stride IDs missing", detail: value };
  return { label: "Other URL parameters · Stride IDs missing", detail: value };
}
