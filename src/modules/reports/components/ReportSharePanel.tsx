"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, LoadingState } from "@/shared/design-system";
import { formatStoreDate } from "@/shared/lib/store-time";
import { createReportLink, getLinkAccess, listReportLinks, revokeReportLink, type CreatedLink, type LinkAccess, type ReportLink } from "../report-snapshots.api";
import { COPY_ONCE, EXPIRY_CHOICES, LINK_STATUS, expiryText, linkBody, viewsText } from "../report-snapshots.model";

/* Share one report with someone outside the store. The link shows the numbers only: no order, customer or shipment. The full link is shown once, when it
   is made, and cannot be shown again. Anyone with the link can read it until it expires or is revoked. */
export function ReportSharePanel({ storeId, reportId, canManage, timeZone, demo = false }: { demo?: boolean; storeId: string; reportId: string; canManage: boolean; timeZone: string }) {
  const [links, setLinks] = useState<ReportLink[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expiry, setExpiry] = useState("30");
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<CreatedLink | null>(null);
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [access, setAccess] = useState<{ id: string; data: LinkAccess | null; error: string | null } | null>(null);

  const load = useCallback(() => {
    setError(null);
    listReportLinks(storeId, reportId).then((r) => setLinks(r.links)).catch((e: unknown) => { setLinks(null); setError(e instanceof Error ? e.message : "Could not load the links."); });
  }, [storeId, reportId]);
  useEffect(() => { load(); }, [load]);

  const create = async () => {
    setBusy(true); setNotice(null); setFresh(null); setCopied(null);
    try { const made = await createReportLink(storeId, linkBody(reportId, expiry)); setFresh(made); setLinks((cur) => [{ ...made }, ...(cur ?? [])]); }
    catch (e) { setNotice({ tone: "danger", text: (e as { status?: number }).status === 403 ? "Only owners and admins can share a report." : e instanceof Error ? e.message : "Could not make the link." }); }
    finally { setBusy(false); }
  };
  const copy = async () => {
    if (!fresh) return;
    try { await navigator.clipboard.writeText(fresh.url); setCopied("yes"); } catch { setCopied("failed"); }
  };
  const revoke = async (l: ReportLink) => {
    setBusy(true); setNotice(null);
    try { const out = await revokeReportLink(storeId, l.id); setLinks((cur) => (cur ?? []).map((x) => (x.id === l.id ? { ...x, ...out, status: "REVOKED" } : x))); if (fresh?.id === l.id) setFresh(null); setNotice({ tone: "success", text: "The link is revoked. It stops working now." }); }
    catch (e) { setNotice({ tone: "danger", text: e instanceof Error ? e.message : "Could not revoke the link." }); }
    finally { setBusy(false); }
  };
  const showAccess = async (l: ReportLink) => {
    if (access?.id === l.id) { setAccess(null); return; }
    setAccess({ id: l.id, data: null, error: null });
    try { setAccess({ id: l.id, data: await getLinkAccess(storeId, l.id), error: null }); }
    catch (e) { setAccess({ id: l.id, data: null, error: e instanceof Error ? e.message : "Could not load the access log." }); }
  };

  return (
    <section aria-label="Share this report" data-testid="share-panel" className="mx-stack">
      <h3 className="mx-section-title">Share this report</h3>
      <p className="mx-note" style={{ margin: 0 }}>A link shows this report&apos;s numbers to anyone who has it, without signing in. It never shows an order, a customer or a shipment, and it never changes: it shows this version.</p>
      {canManage ? (
        <div className="mx-row">
          <label className="mx-filter-field"><span>Link expires after</span>
            <select aria-label="Link expiry" value={expiry} onChange={(e) => setExpiry(e.target.value)} disabled={demo || busy}>{EXPIRY_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
          </label>
          <Button variant="primary" onClick={() => void create()} disabled={demo || busy}>{busy ? "Working…" : "Create a link"}</Button>{demo ? <span className="mx-note">Demo data cannot be changed.</span> : null}
        </div>
      ) : <p className="mx-note" style={{ margin: 0 }} data-testid="share-readonly">Only owners and admins can create or revoke a link. You can see the links that exist.</p>}

      {fresh ? (
        <div className="mx-stack" role="status" data-testid="share-fresh" style={{ padding: "var(--mx-space-3)", border: "1px solid var(--mx-border-strong)", borderRadius: "var(--mx-radius)" }}>
          <strong>Your link</strong>
          <input readOnly aria-label="Shareable link" value={fresh.url} onFocus={(e) => e.currentTarget.select()} style={{ inlineSize: "100%" }} />
          <div className="mx-row"><Button onClick={() => void copy()}>Copy link</Button>{copied === "yes" ? <span className="mx-note" data-testid="share-copied">Copied.</span> : copied === "failed" ? <span className="mx-note" role="alert">Could not copy. Select the link above and copy it.</span> : null}</div>
          <p className="mx-note" style={{ margin: 0 }} data-testid="share-once">{COPY_ONCE}</p>
        </div>
      ) : null}
      {notice ? <p role={notice.tone === "danger" ? "alert" : "status"} data-tone={notice.tone} className="mx-note" style={{ margin: 0 }} data-testid="share-notice">{notice.text}</p> : null}

      {error ? <p role="alert" style={{ margin: 0 }}>{error} <Button variant="ghost" onClick={load}>Try again</Button></p> : !links ? <LoadingState lines={2} compact /> : links.length === 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="share-empty">This report has not been shared.</p> : (
        <ul className="mx-plain" data-testid="share-links">
          {links.map((l) => (
            <li key={l.id} data-link={l.id} data-status={l.status} className="mx-stack" style={{ gap: "var(--mx-space-1)" }}>
              <div className="mx-row"><Badge tone={LINK_STATUS[l.status].tone}>{LINK_STATUS[l.status].text}</Badge> <span>Made {formatStoreDate(l.createdAt, timeZone, { month: "short", day: "numeric", year: "numeric" })}</span> <span className="mx-note">{l.status === "REVOKED" && l.revokedAt ? `Revoked ${formatStoreDate(l.revokedAt, timeZone, { month: "short", day: "numeric" })}` : expiryText(l)}</span></div>
              <div className="mx-row"><span data-testid={`views-${l.id}`}>{viewsText(l)}</span>{l.lastViewedAt ? <span className="mx-note">last viewed {formatStoreDate(l.lastViewedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span> : <span className="mx-note">never viewed</span>}</div>
              {canManage ? (
                <div className="mx-row">
                  {l.status === "ACTIVE" ? <Button variant="ghost" disabled={demo || busy} onClick={() => void revoke(l)} aria-label={`Revoke the link made ${l.createdAt.slice(0, 10)}`}>Revoke</Button> : null}
                  <Button variant="ghost" onClick={() => void showAccess(l)} aria-expanded={access?.id === l.id}>{access?.id === l.id ? "Hide access log" : "Who opened it"}</Button>
                </div>
              ) : null}
              {access?.id === l.id ? (
                <div data-testid="access-log">
                  {access.error ? <p role="alert" style={{ margin: 0 }}>{access.error}</p> : !access.data ? <LoadingState lines={2} compact /> : access.data.accesses.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>Nobody has opened it yet.</p> : (
                    <>
                      <ul className="mx-plain">{access.data.accesses.map((a, i) => <li key={`${a.occurredAt}-${i}`} className="mx-note">{formatStoreDate(a.occurredAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · {a.event === "VIEWED" ? "Opened" : a.event === "EXPIRED" ? "Tried after it expired" : "Tried after it was revoked"}{a.country ? ` · ${a.country}` : ""}</li>)}</ul>
                      <p className="mx-note" style={{ margin: 0 }}>Only the time, what happened and the country are kept, for {access.data.retentionDays} days. No IP address.</p>
                    </>
                  )}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
