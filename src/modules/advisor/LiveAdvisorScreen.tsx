"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, DsPageHeader, Drawer, EmptyState, FilterBar, Pips } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { carryFilters } from "@/shared/filters/shared-filters";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import { useSearchParams } from "next/navigation";
import {
  FINDING_AREAS, changeFindingStatus, dismissCourierPrompt, getFindingDetail, getFindingsFeed, isFindingGone, isFindingResolved, isForbidden,
  type CourierPromptItem, type DismissReason, type FeedContext, type FeedResponse, type FindingArea, type FindingDetail, type FindingItem, type SettableStatus, type StatusFilter,
} from "./advisor-feed.api";
import {
  AREA_LABEL, CONFIDENCE_PIPS, DISMISS_REASONS, DISMISS_REASON_LABEL, SEVERITY_TONE, STATUS_FILTERS, STATUS_LABEL, buildStatusChange, describeEvent, evidenceHint, formatEvidence, findingLinks, formatImpact, iconSeverity, isReadOnly,
} from "./advisor-feed.model";
import { askAiPrompt } from "./advisor-status";
import { SeverityIcon } from "./SeverityIcon";

/* The real Advisor: the store's own Findings, ranked for this merchant, with a status the whole team shares.
   Impact is Unknown unless the rule could compute it. Evidence with no value reads Unknown, never 0. */

const PAGE_SIZE = 20;
type Props = { storeId: string; currency: string; role?: string | null };

export function LiveAdvisorScreen({ storeId, currency, role }: Props) {
  const { timeZone } = useSharedFilters();
  const params = useSearchParams();
  const today = useMemo(() => storeToday(timeZone), [timeZone]);
  const [area, setArea] = useState<FindingArea | "">("");
  const [status, setStatus] = useState<StatusFilter>("OPEN");
  const [page, setPage] = useState(1);
  const [feed, setFeed] = useState<FeedResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<FindingItem | null>(null);
  const [detail, setDetail] = useState<FindingDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const canClosePrompt = role == null || role === "OWNER" || role === "ADMIN";

  const load = useCallback(() => {
    setError(null);
    getFindingsFeed(storeId, { ...(area ? { area } : {}), status, page, pageSize: PAGE_SIZE }).then(setFeed).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load the Advisor."));
  }, [storeId, area, status, page]);
  useEffect(() => { load(); }, [load]);

  async function openFinding(item: FindingItem) {
    setOpen(item); setDetail(null); setDetailError(null); setNotice(null);
    try {
      let d = await getFindingDetail(storeId, item.id);
      // Opening a New finding marks it Seen. It never touches a status the team chose.
      if (d.status === "NEW") {
        try { d = await changeFindingStatus(storeId, item.id, { status: "SEEN" }); load(); } catch { /* still readable as New */ }
      }
      setDetail(d);
    } catch (e) {
      setDetailError(isFindingGone(e) ? "This finding is no longer available." : e instanceof Error ? e.message : "Could not load the evidence.");
    }
  }

  async function apply(next: SettableStatus, input: { reason?: DismissReason | ""; note?: string; snoozeUntil?: string }): Promise<string | null> {
    if (!open) return null;
    const built = buildStatusChange(next, input, today);
    if ("error" in built) return built.error;
    try {
      setDetail(await changeFindingStatus(storeId, open.id, built.change));
      setNotice(`Marked as ${STATUS_LABEL[next].toLowerCase()}.`);
      load();
      return null;
    } catch (e) {
      if (isFindingResolved(e)) { load(); return "This finding cleared by itself, so it can no longer be changed."; }
      if (isForbidden(e)) return "You do not have permission to change this.";
      return e instanceof Error && e.message ? e.message : "Could not change the status. Try again.";
    }
  }

  async function copyPrompt(f: { id: string; title: string }) {
    const text = askAiPrompt(f);
    try { await navigator.clipboard.writeText(text); } catch { /* shown below as text */ }
    setCopied(text);
  }
  async function closePrompt() {
    try { await dismissCourierPrompt(storeId); load(); } catch (e) { setError(isForbidden(e) ? "Only owners and admins can close this." : e instanceof Error ? e.message : "Could not close this."); }
  }

  const link = (href: string) => carryFilters(href, params);
  const findings = feed?.items.filter((i): i is FindingItem => i.kind === "FINDING") ?? [];
  const prompt = feed?.items.find((i): i is CourierPromptItem => i.kind === "COURIER_PROMPT");
  const count = (s: StatusFilter) => (!feed ? null : s === "OPEN" ? feed.counts.NEW + feed.counts.SEEN : s === "ALL" ? Object.values(feed.counts).reduce((a, b) => a + b, 0) : feed.counts[s]);
  // The courier prompt is a note, not a finding. A newer backend leaves it out of the total; an older one counts it.
  const total = feed ? feed.total - (prompt && !feed.generation ? 1 : 0) : 0;
  const firstRunPending = Boolean(feed?.generation && feed.generation.lastSucceededAt === null);
  const pages = feed ? Math.max(1, Math.ceil(total / PAGE_SIZE)) : 1;

  return (
    <div className="mx-page" data-testid="advisor-screen">
      <DsPageHeader title="Advisor" description="What needs attention, why it matters and what to check next. Advice only: Metrico never changes your ads, orders or shipments." actions={<ScenarioSwitch live />} />
      <div className="mx-stack" data-testid="advisor-live">
        <FilterBar label="Advisor view">
          <label className="mx-filter-field"><span>Area</span>
            <select aria-label="Area" value={area} onChange={(e) => { setArea(e.target.value as FindingArea | ""); setPage(1); }}>
              <option value="">All areas</option>
              {FINDING_AREAS.map((a) => <option key={a} value={a}>{AREA_LABEL[a]}</option>)}
            </select>
          </label>
          <label className="mx-filter-field"><span>Show</span>
            <select aria-label="Show findings" value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1); }}>
              {STATUS_FILTERS.map((s) => <option key={s.id} value={s.id}>{s.label}{count(s.id) === null ? "" : ` (${count(s.id)})`}</option>)}
            </select>
          </label>
          {feed ? <span className="mx-filter-meta">{total} {total === 1 ? "item" : "items"}</span> : null}
        </FilterBar>

        {error ? <EmptyState title="Could not load the Advisor" description={error} action={<Button onClick={load}>Try again</Button>} /> : !feed ? <EmptyState title="Loading…" /> : (
          <>
            {feed.context.goals === null ? <p className="mx-note" data-testid="advisor-no-goals">No goals are set, so findings are ordered by impact and confidence. <Link className="mx-card-link" href={link("/app/settings?tab=brain")}>Set your goals</Link></p> : null}
            {findings.length === 0 ? (firstRunPending
              ? <EmptyState title="Checking your store" description="Metrico is reading your store for the first time. Findings appear here as soon as this finishes, usually within a few minutes." />
              : <EmptyState title="Nothing needs attention" description={status === "OPEN" ? "Findings you finished, dismissed or snoozed are hidden. Change Show to see them again." : "There are no findings with this status."} />) : null}
            {findings.length > 0 ? (
              <Card title={area ? AREA_LABEL[area] : "Findings"} padded={false}>
                <ul className="mx-finding-list">
                  {findings.map((f) => <FindingRow key={f.id} f={f} currency={currency} timeZone={timeZone} context={feed.context} onOpen={() => void openFinding(f)} onAsk={() => void copyPrompt(f)} />)}
                </ul>
              </Card>
            ) : null}
            {prompt ? (
              <Card title={prompt.title}>
                <div className="mx-stack" data-testid="courier-prompt">
                  <p className="mx-note" style={{ margin: 0 }}>Everything above works without a courier. This only adds delivery findings.</p>
                  <p style={{ margin: 0 }}>{prompt.why}</p>
                  <div className="mx-row">
                    <Link className="mx-button mx-button-primary" href={link("/app/integrations")}>Connect a courier</Link>
                    {prompt.dismissible && canClosePrompt ? <Button variant="ghost" onClick={() => void closePrompt()}>Do not show this again</Button> : null}
                  </div>
                </div>
              </Card>
            ) : null}
            {pages > 1 ? (
              <div className="mx-row" role="navigation" aria-label="Advisor pages">
                <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <span className="mx-note">Page {page} of {pages}</span>
                <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            ) : null}
            {copied ? <Card title="Prompt copied for your AI"><p data-testid="ai-prompt" style={{ margin: 0 }}>{copied}</p></Card> : null}
          </>
        )}
      </div>

      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open?.title ?? "Evidence"}>
        {detailError ? <EmptyState title="Could not load the evidence" description={detailError} /> : !detail ? <EmptyState title="Loading…" /> : (
          <EvidenceBody key={`${detail.id}:${detail.status}`} d={detail} currency={currency} timeZone={timeZone} today={today} notice={notice} onApply={apply} />
        )}
      </Drawer>
    </div>
  );
}

function FindingLinks({ f }: { f: { ruleId: string; subject: { type: string; id: string | null }; confidence: { limitations: { code: string }[] } } }) {
  const params = useSearchParams();
  const links = findingLinks(f);
  if (links.length === 0) return null;
  return <>{links.map((l) => <Link key={l.href} className="mx-card-link" href={carryFilters(l.href, params)}>{l.label}</Link>)}</>;
}

function FindingRow({ f, currency, timeZone, context, onOpen, onAsk }: { f: FindingItem; currency: string; timeZone: string; context: FeedContext; onOpen(): void; onAsk(): void }) {
  const impact = formatImpact(f.impact, currency);
  const seasons = f.seasonIds.map((id) => context.seasons.find((s) => s.id === id)?.name).filter(Boolean) as string[];
  return (
    <li id={f.id} data-testid={`finding-${f.id}`} data-status={f.status} data-severity={f.severity} className="mx-finding-row">
      <SeverityIcon severity={iconSeverity(f.severity)} />
      <div className="mx-finding-body">
        <div className="mx-finding-head">
          <Badge tone={SEVERITY_TONE[f.severity]}>{f.severity.toLowerCase()}</Badge>
          <strong>{f.title}</strong>
          <Badge tone={f.status === "NEW" ? "info" : "neutral"}>{STATUS_LABEL[f.status]}{f.status === "SNOOZED" && f.snoozedUntil ? ` until ${formatStoreDate(f.snoozedUntil, timeZone)}` : ""}</Badge>
        </div>
        <p>{f.why}</p>
        <dl className="mx-finding-meta">
          <div><dt>Estimated impact</dt><dd className="mx-finding-impact" data-testid={`impact-${f.id}`} data-known={impact.known}>{impact.known ? impact.text : <span className="mx-unknown" data-value-state="unknown" title="Metrico cannot work out the money at stake from the data it has">Unknown</span>}</dd></div>
          <div><dt>Confidence</dt><dd>{f.confidence.level.toLowerCase()} <Pips value={CONFIDENCE_PIPS[f.confidence.level]} label="Confidence" /></dd></div>
          <div><dt>Data as of</dt><dd>{formatStoreDate(f.freshness.evaluatedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</dd></div>
        </dl>
        {f.rank.reasons.length ? <ul className="mx-plain" data-testid={`rank-reasons-${f.id}`} aria-label="Why this ranks high for you">{f.rank.reasons.map((r) => <li key={r.code}><Badge tone="info">Your goals</Badge> {r.message}</li>)}</ul> : null}
        {seasons.length ? <p className="mx-note" style={{ margin: 0 }}>Falls in your season: {seasons.join(", ")}.</p> : null}
        <p className="mx-finding-next"><strong>Next check:</strong> {f.nextCheck}</p>
        {f.status === "DISMISSED" && f.dismissReason ? <p className="mx-finding-reason">Dismissed: {DISMISS_REASON_LABEL[f.dismissReason]}</p> : null}
        {f.status === "RESOLVED" ? <p className="mx-finding-reason">This cleared by itself{f.resolvedAt ? ` on ${formatStoreDate(f.resolvedAt, timeZone)}` : ""}.</p> : null}
        <div className="mx-row">
          <Button onClick={onOpen}>View evidence</Button>
          <Button variant="ghost" onClick={onAsk}>Ask your AI about this</Button>
          <FindingLinks f={f} data-testid={`links-${f.id}`} />
        </div>
      </div>
    </li>
  );
}

function EvidenceBody({ d, currency, timeZone, today, notice, onApply }: { d: FindingDetail; currency: string; timeZone: string; today: string; notice: string | null; onApply(status: SettableStatus, input: { reason?: DismissReason | ""; note?: string; snoozeUntil?: string }): Promise<string | null> }) {
  const impact = formatImpact(d.impact, currency);
  const [reason, setReason] = useState<DismissReason | "">("NOT_RELEVANT");
  const [note, setNote] = useState("");
  const [until, setUntil] = useState(() => new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10));
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (status: SettableStatus) => { setBusy(true); setProblem(null); setProblem(await onApply(status, { reason, note, snoozeUntil: until })); setBusy(false); };
  const readOnly = isReadOnly(d.status);
  return (
    <div className="mx-stack" data-testid="evidence-drawer" data-status={d.status}>
      <div className="mx-evidence-summary" data-severity={iconSeverity(d.severity)}>
        <SeverityIcon severity={iconSeverity(d.severity)} />
        <div>
          <span className="mx-evidence-summary-label">Estimated impact</span>
          <strong className="mx-evidence-summary-value">{impact.known ? impact.text : <span className="mx-unknown" data-value-state="unknown">Unknown</span>}</strong>
        </div>
        <div className="mx-evidence-summary-side"><span className="mx-evidence-summary-label">Confidence: {d.confidence.level.toLowerCase()}</span><Pips value={CONFIDENCE_PIPS[d.confidence.level]} label="Confidence" /></div>
      </div>
      <p style={{ margin: 0 }}>{d.why}</p>
      {d.confidence.limitations.length ? <ul className="mx-plain" aria-label="What limits our confidence" data-testid="limitations" style={{ display: "flex", flexWrap: "wrap", gap: "var(--mx-space-2)" }}>{d.confidence.limitations.map((l) => <li key={l.code} data-code={l.code}><Badge tone="neutral">{l.message}</Badge></li>)}</ul> : null}
      <FindingLinks f={d} />
      <ul className="mx-evidence mx-evidence-tiles" aria-label="Numbers behind this finding">
        {d.evidence.map((e) => (
          <li key={e.key} data-state={e.state}>
            <span className="mx-evidence-label">{e.label}</span>
            <span className="mx-evidence-value">
              <span className={e.value === null || e.state === "UNKNOWN" ? "mx-unknown" : undefined} data-value-state={e.value === null || e.state === "UNKNOWN" ? "unknown" : e.state.toLowerCase()}>{formatEvidence(e, currency, d.impact.currency)}</span>
              {e.state === "PARTIAL" ? <span className="mx-source">Partly known</span> : null}
              <span className="mx-source">{e.source}</span>
              {evidenceHint(e, d.evidence) ? <small className="mx-note" data-testid={`evidence-hint-${e.key}`}>{evidenceHint(e, d.evidence)}</small> : null}
            </span>
          </li>
        ))}
      </ul>
      <p style={{ margin: 0 }}><strong>Next check:</strong> {d.nextCheck}</p>
      {d.rank.reasons.length ? <ul className="mx-plain" aria-label="Why this ranks high for you">{d.rank.reasons.map((r) => <li key={r.code}>{r.message}</li>)}</ul> : null}
      {readOnly ? <p className="mx-note" role="status" data-testid="finding-resolved">This finding cleared by itself{d.resolvedAt ? ` on ${formatStoreDate(d.resolvedAt, timeZone)}` : ""}. It is kept for your history and can no longer be changed.</p> : (
        <fieldset className="mx-status-box" disabled={busy}>
          <legend>Status: {STATUS_LABEL[d.status]}{d.status === "SNOOZED" && d.snoozedUntil ? ` until ${formatStoreDate(d.snoozedUntil, timeZone)}` : ""}</legend>
          <div className="mx-row">
            <Button onClick={() => void run("DONE")}>Mark done</Button>
            <Button onClick={() => void run("NEW")}>Mark as new</Button>
          </div>
          <div className="mx-row">
            <label className="mx-filter-field"><span>Reason</span>
              <select aria-label="Dismiss reason" value={reason} onChange={(e) => setReason(e.target.value as DismissReason)}>{DISMISS_REASONS.map((r) => <option key={r} value={r}>{DISMISS_REASON_LABEL[r]}</option>)}</select>
            </label>
            <label className="mx-filter-field"><span>Note (optional)</span><input aria-label="Dismiss note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></label>
            <Button onClick={() => void run("DISMISSED")}>Dismiss</Button>
          </div>
          <div className="mx-row">
            <label className="mx-filter-field"><span>Snooze until</span><input type="date" aria-label="Snooze until" value={until} min={today} onChange={(e) => setUntil(e.target.value)} /></label>
            <Button onClick={() => void run("SNOOZED")}>Snooze</Button>
          </div>
          {problem ? <p role="alert" className="mx-form-errors" style={{ margin: 0 }}>{problem}</p> : null}
          {notice && !problem ? <p role="status" className="mx-note" style={{ margin: 0 }}>{notice}</p> : null}
        </fieldset>
      )}
      <section aria-label="Status history">
        <h3 style={{ margin: "0 0 var(--mx-space-2, 8px)", fontSize: "var(--mx-text-sm, 14px)" }}>History</h3>
        {d.history.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No one has changed this yet.</p> : (
          <ul className="mx-plain" data-testid="finding-history">
            {d.history.map((h) => <li key={h.id}>{describeEvent(h)} <span className="mx-note">{formatStoreDate(h.createdAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}{h.note ? ` · “${h.note}”` : ""}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
