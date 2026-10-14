"use client";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { beginProviderInstall } from "@/modules/advertising/advertising.api";
import { openProviderAuthorization } from "@/modules/shopify/shopify-app";
import { applyTikTokTracking, getTikTokTrackingAudit, type TikTokTrackingResult } from "@/modules/advertising/tiktok-tracking.api";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { errorMessage } from "@/shared/lib/error-message";

export function TikTokTrackingPanel() {
  const { store } = useSession();
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const storeId = store?.id;
  const audit = useApiResource(storeId && canManage ? `tiktok-tracking:${storeId}` : null, () => getTikTokTrackingAudit(storeId!));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ result: TikTokTrackingResult; adIds: string[] } | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [smart, setSmart] = useState(false);
  const [copied, setCopied] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  if (!storeId || !canManage) return null;
  const data = audit.data;
  const eligible = (data?.ads ?? []).filter(ad => ad.automaticSupported && ad.trackingStatus !== "EXACT");
  const selected = selectedIds === null ? eligible.slice(0, 50).map(ad => ad.tiktokAdId) : eligible.filter(ad => selectedIds.includes(ad.tiktokAdId)).map(ad => ad.tiktokAdId);
  const target = selected;
  const template = smart ? data?.manualConfiguration.smartPlusUrlParameters : data?.manualConfiguration.urlParameters;
  async function copy() {
    if (!template) return;
    try { await navigator.clipboard.writeText(template); setCopied(true); }
    catch { setError("Copy failed. Select the template text and copy it manually."); }
  }
  async function reconnect() {
    setBusy(true); setError(null);
    try { await openProviderAuthorization(() => beginProviderInstall(storeId!, "tiktok")); }
    catch (e) { setError(errorMessage(e, "TikTok authorization could not be started.")); }
    finally { setBusy(false); }
  }
  async function createPreview() {
    if (!target.length) return;
    setBusy(true); setError(null); setNotice(null); setAccepted(false); setPreview(null);
    try { const adIds = [...target]; const result = await applyTikTokTracking(storeId!, { adIds, dryRun: true }); setPreview({ result, adIds }); }
    catch (e) { setError(errorMessage(e, "Tracking preview failed.")); }
    finally { setBusy(false); }
  }
  async function install() {
    if (!preview?.result.previewToken || !accepted) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const result = await applyTikTokTracking(storeId!, { adIds: preview.adIds, dryRun: false, previewToken: preview.result.previewToken });
      const updated = result.results.filter(r => r.status === "UPDATED").length;
      const failed = result.results.filter(r => r.status === "FAILED" || r.status === "MANUAL_REQUIRED");
      setNotice(`${updated} ads verified. Sync TikTok data to refresh coverage.`);
      if (failed.length) setError(failed.map(r => `Ad ${r.tiktokAdId}: ${r.message ?? "Manual setup required."}`).join(" "));
      setPreview(null); setAccepted(false);
    } catch (e) { setError(errorMessage(e, "Tracking installation failed. Refresh before retrying.")); }
    finally { setBusy(false); }
  }
  return <div className="mt-6 grid gap-4" aria-label="TikTok tracking setup">
    {audit.loading ? <p>Checking TikTok tracking…</p> : null}
    {audit.error ? <StatePanel tone="error" title="TikTok tracking could not be loaded." description={audit.error} action={<button className="secondary-button" onClick={() => void audit.reload()}>Retry</button>} /> : null}
    {error ? <StatePanel tone="error" title="Tracking needs attention." description={error} /> : null}
    {notice ? <p role="status">{notice}</p> : null}
    {data ? <>
      <section className="v1-data-surface">
        <h3 className="mb-4 font-semibold">Metrico tracking coverage</h3><div className="provider-stat-grid"><div><span>Synced ads</span><strong>{data.coverage.total}</strong></div><div><span>Installed</span><strong>{data.coverage.exact}</strong></div><div><span>Partially installed</span><strong>{data.coverage.partial}</strong></div><div><span>Not installed</span><strong>{data.coverage.missing}</strong></div></div>
        <p className="data-footnote compact">Coverage checks URL identifiers in synced ads. It does not prove ad attribution.{data.coverage.truncated ? " Showing the first 1,000 synced ads." : ""}</p>
      </section>
      <section className="rounded-2xl border border-[var(--v3-border)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><span className="text-xs uppercase">Manual setup · always available</span><h3>Add Metrico identifiers in TikTok Ads Manager</h3></div><button className="secondary-button" type="button" onClick={() => void copy()}>{copied ? "Copied" : "Copy template"}</button></div>
        <label className="mt-3 block">Campaign format <select className="ml-3" value={smart ? "smart" : "standard"} onChange={e => { setSmart(e.target.value === "smart"); setCopied(false); }}><option value="standard">Standard ads</option><option value="smart">Upgraded Smart+</option></select></label>
        <pre className="mt-3 overflow-x-auto rounded-xl border border-[var(--v3-border)] p-4 text-xs"><code>{template}</code></pre>
        <p className="data-footnote compact">Open the ad in TikTok Ads Manager, add these alongside existing URL parameters, save, then sync TikTok data. Standard ads expose campaign, ad group and creative IDs. Upgraded Smart+ also exposes the ad bundle ID.</p>
      </section>
      <section className="rounded-2xl border border-[var(--v3-border)] p-4">
        <span className="text-xs uppercase">Automatic setup · optional</span><h3>Install tracking on supported TikTok ads</h3>
        <p className="data-footnote compact">Metrico adds URL identifiers while preserving existing parameters. TikTok may review edited ads. Ad-update access must be approved for Metrico and authorized by the merchant; TikTok checks permission when installing.</p>
        <details className="mt-3"><summary>Choose ads for automatic setup · {selected.length} of 50 selected</summary><div className="mt-3 max-h-64 overflow-y-auto">{data.ads.filter(ad => ad.automaticSupported && ad.trackingStatus !== "EXACT").map(ad => <label key={ad.tiktokAdId} className="flex gap-3 py-2"><input type="checkbox" checked={selected.includes(ad.tiktokAdId)} disabled={busy || (selected.length >= 50 && !selected.includes(ad.tiktokAdId))} onChange={e => { const checked = e.target.checked; setSelectedIds(checked ? [...selected, ad.tiktokAdId] : selected.filter(id => id !== ad.tiktokAdId)); setPreview(null); setAccepted(false); }} />{ad.name} · {ad.tiktokAdId}</label>)}</div></details>
        <div className="mt-4 flex flex-wrap gap-3"><button className="primary-button" type="button" disabled={busy || !target.length} onClick={() => void createPreview()}>{busy ? "Working…" : `Preview ${target.length} eligible ads`}</button><button className="secondary-button" type="button" disabled={busy} onClick={() => void reconnect()}>Authorize automatic setup</button><button className="secondary-button" type="button" disabled={busy} onClick={() => { setPreview(null); setAccepted(false); setSelectedIds(null); void audit.reload(); }}>Refresh coverage</button></div>
        <p className="data-footnote compact">Select up to 50 ads. Uncheck an ad to choose another. Unsupported formats remain available through manual setup.</p>
      </section>
    </> : null}
    {preview ? <section className="rounded-2xl border border-[var(--v3-border)] p-4" aria-label="TikTok tracking preview"><h3>Review tracking changes</h3>
      <p>Preview expires after ten minutes. Ads changed since preview will not be updated.</p>
      {preview.result.results.map(r => <details key={r.tiktokAdId} className="mt-3"><summary>{data?.ads.find(ad => ad.tiktokAdId === r.tiktokAdId)?.name ?? "Ad"} · {r.tiktokAdId} · {r.status}</summary>{r.currentUrls?.map((url, i) => <div key={i}><strong>Current URL</strong><pre className="overflow-x-auto text-xs">{url}</pre><strong>Proposed URL</strong><pre className="overflow-x-auto text-xs">{r.nextUrls?.[i]}</pre></div>)}{r.message ? <p>{r.message}</p> : null}</details>)}
      {!preview.result.previewToken ? <p role="alert">Some ads could not be safely previewed. Refresh ads or use manual setup before retrying this batch.</p> : null}
      <label className="mt-4 flex gap-3"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />I reviewed these URLs and understand TikTok may review the edited ads.</label>
      <div className="mt-4 flex gap-3"><button className="primary-button" type="button" disabled={busy || !accepted || !preview.result.previewToken} onClick={() => void install()}>Install previewed tracking</button><button className="secondary-button" type="button" disabled={busy} onClick={() => { setPreview(null); setAccepted(false); }}>Cancel</button></div>
    </section> : null}
  </div>;
}

