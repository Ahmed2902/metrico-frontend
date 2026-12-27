"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AdvisorSummary } from "./AdvisorSummary";
import { FindingCard } from "./FindingCard";
import { advisorAreas } from "./advisor-areas.model";
import { Badge, Button, Card, DsPageHeader, Drawer, EmptyState, FilterBar, Pips, LoadingState } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useDemoScenario } from "@/modules/demo-data/scenario";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { carryFilters } from "@/shared/filters/shared-filters";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  FINDING_AREAS, changeFindingStatus, dismissCourierPrompt, getFindingDetail, getFindingsFeed, isFindingGone, isFindingResolved, isForbidden,
  type CourierPromptItem, type DismissReason, type FeedContext, type FeedResponse, type FindingArea, type FindingDetail, type FindingItem, type SettableStatus, type StatusFilter,
} from "./advisor-feed.api";
import {
  AREA_LABEL, CONFIDENCE_PIPS, DISMISS_REASONS, DISMISS_REASON_LABEL, SEVERITY_TONE, STATUS_FILTERS, STATUS_LABEL, buildStatusChange, describeEvent, evidenceHint, evidenceMove, formatEvidence, findingLinks, formatImpact, howWorkedOut, iconSeverity, isReadOnly, periodLines, sourceList,
} from "./advisor-feed.model";
import { askAiPrompt } from "./advisor-status";
import { SeverityIcon } from "./SeverityIcon";
import { DecisionBlock } from "./DecisionBlock";
import { stockLines } from "@/modules/products/stock-ads.model";

/* The real Advisor: the store's own Findings, ranked for this merchant, with a status the whole team shares.
   Impact is Unknown unless the rule could compute it. Evidence with no value reads Unknown, never 0. */

const PAGE_SIZE = 20;
type Props = { storeId: string; currency: string; role?: string | null; /** The server's demo findings: read only, labelled as preview data. */ demo?: boolean };

export function LiveAdvisorScreen({ storeId, currency, role, demo = false }: Props) {
  const { timeZone } = useSharedFilters();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const today = useMemo(() => storeToday(timeZone), [timeZone]);
  const [area, setArea] = useState<FindingArea | "">(() => { const a = params.get("area"); return (FINDING_AREAS as string[]).includes(a ?? "") ? (a as FindingArea) : ""; });
  const [status, setStatus] = useState<StatusFilter>("OPEN");
  const [page, setPage] = useState(1);
  const [feed, setFeed] = useState<FeedResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<FindingItem | null>(null);
  const [detail, setDetail] = useState<FindingDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [demoScenario] = useDemoScenario(storeId);
  const canClosePrompt = !demo && (role == null || role === "OWNER" || role === "ADMIN");

  const load = useCallback(() => {
    setError(null);
    getFindingsFeed(storeId, { ...(area ? { area } : {}), status, page, pageSize: PAGE_SIZE }).then(setFeed).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load the Advisor."));
  }, [storeId, area, status, page, demo, demoScenario]); // eslint-disable-line react-hooks/exhaustive-deps -- demo data reloads when the demo store changes
  useEffect(() => { load(); }, [load]);
  // A link from another screen (Products > Recommendations) opens that finding: /app/advisor?finding=<id>.
  const deepLink = params.get("finding");
  useEffect(() => { if (deepLink) void openFinding({ id: deepLink } as FindingItem); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepLink, storeId]);
  const closeFinding = () => {
    setOpen(null);
    if (params.get("finding")) { const next = new URLSearchParams(params.toString()); next.delete("finding"); router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }); }
  };

  async function openFinding(item: FindingItem) {
    setOpen(item); setDetail(null); setDetailError(null); setNotice(null);
    try {
      let d = await getFindingDetail(storeId, item.id);
      // Opening a New finding marks it Seen. It never touches a status the team chose.
      if (d.status === "NEW" && !demo) {
        try { d = await changeFindingStatus(storeId, item.id, { status: "SEEN" }); load(); } catch { /* still readable as New */ }
      }
      setDetail(d);
      // Opened from a link (only the id is known): take the title from what was read.
      setOpen((cur) => (cur && cur.title ? cur : ({ ...(cur ?? {}), ...d } as unknown as FindingItem)));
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
  const pages = feed ? Math.max(1, Math.ceil(feed.total / PAGE_SIZE)) : 1;
  // The first generation has not finished: say so instead of "all clear". Only when nothing is listed, and only on the open view.
  const checking = !!feed && feed.generation !== undefined && feed.generation.lastSucceededAt === null && findings.length === 0;

  return (
    <div className="mx-page" data-testid="advisor-screen">
      <DsPageHeader title="Advisor" description="What needs attention, why it matters and what to check next. Advice only: Metrico never changes your ads, orders or shipments." preview={demo} actions={<ScenarioSwitch live />} />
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
          {feed ? <span className="mx-filter-meta">{feed.total === 0 ? "No findings" : `${feed.total} ${feed.total === 1 ? "finding" : "findings"}`}</span> : null}
        </FilterBar>

        {error ? <EmptyState title="Could not load the Advisor" description={error} action={<Button onClick={load}>Try again</Button>} /> : !feed ? <LoadingState /> : (
          <>
            {feed.context.goals === null ? <p className="mx-note" data-testid="advisor-no-goals">No goals are set, so findings are ordered by impact and confidence. <Link className="mx-card-link" href={link("/app/brain")}>Set your goals</Link></p> : null}
            {findings.length === 0 && checking ? <EmptyState title="Checking your store" description="Metrico is reading your store for the first time. This takes a moment, so nothing is shown as all clear yet." action={<Button onClick={load}>Check again</Button>} /> : null}
            {findings.length === 0 && !checking ? <EmptyState title="Nothing needs attention" description={status === "OPEN" ? "Findings you finished, dismissed or snoozed are hidden. Change Show to see them again." : "There are no findings with this status."} /> : null}
            {findings.length > 0 ? (() => {
              const n = (sev: string) => findings.filter((f) => f.severity === sev).length;
              const cur = findings.find((f) => f.impact.currency)?.impact.currency ?? currency;
              // Amounts in another currency are never added to these: they count as having no known amount here.
              const impactOf = (f: (typeof findings)[number]) => (f.impact.currency && f.impact.currency !== cur ? null : f.impact.amount);
              const text = (amount: number) => formatImpact({ amount, currency: cur, state: "KNOWN", score: 0 } as FindingItem["impact"], cur).text;
              return <AdvisorSummary high={n("CRITICAL") + n("HIGH")} medium={n("MEDIUM")} low={n("LOW")} format={text} areas={advisorAreas(findings.map((f) => ({ area: AREA_LABEL[f.area], amount: impactOf(f) })))} unknownImpact={findings.filter((f) => impactOf(f) === null).length} note={pages > 1 ? `These numbers cover the ${findings.length} findings on this page, of ${feed.total}.` : undefined} />;
            })() : null}
            {findings.length > 0 ? (
              <Card title={area ? AREA_LABEL[area] : "Findings"} padded={false}>
                <ul className="mx-finding-list">
                  {findings.map((f) => <FindingRow key={f.id} f={f} currency={currency} timeZone={timeZone} context={feed.context} onOpen={() => void openFinding(f)} onAsk={() => void copyPrompt(f)} />)}
                </ul>
              </Card>
            ) : null}
            {prompt ? (
              <div className="mx-note" data-testid="courier-prompt" style={{ display: "flex", flexWrap: "wrap", gap: "var(--mx-space-2)", alignItems: "center" }}>
                <span>{prompt.title}. {prompt.why}</span>
                <Link className="mx-card-link" href={link("/app/integrations")}>Connect a courier</Link>
                {prompt.dismissible && canClosePrompt ? <Button variant="ghost" onClick={() => void closePrompt()}>Do not show this again</Button> : null}
              </div>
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

      <Drawer open={open !== null} onClose={closeFinding} title={open?.title ?? "Evidence"}>
        {detailError ? <EmptyState title="Could not load the evidence" description={detailError} /> : !detail ? <LoadingState /> : (
          <EvidenceBody key={`${detail.id}:${detail.status}`} d={detail} currency={currency} timeZone={timeZone} today={today} notice={notice} onApply={apply} demo={demo} />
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
    <FindingCard
      id={f.id} status={f.status} severity={f.severity} icon={iconSeverity(f.severity)} tone={SEVERITY_TONE[f.severity]} title={f.title} why={f.why} suggestion={f.suggestion} nextCheck={f.nextCheck}
      statusBadge={{ tone: f.status === "NEW" ? "info" : "neutral", text: `${STATUS_LABEL[f.status]}${f.status === "SNOOZED" && f.snoozedUntil ? ` until ${formatStoreDate(f.snoozedUntil, timeZone)}` : ""}` }}
      decision={f.decision ? <DecisionBlock decision={f.decision} currency={currency} testid={`decision-${f.id}`} outcome={f.outcome} /> : null}
      impactTestid={`impact-${f.id}`} impactKnown={impact.known}
      impact={impact.known ? impact.text : <span className="mx-unknown" data-value-state="unknown" title="Metrico cannot work out the money at stake from the data it has">Unknown</span>}
      confidence={f.confidence.level} pips={CONFIDENCE_PIPS[f.confidence.level]}
      asOf={formatStoreDate(f.freshness.evaluatedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
      extra={<>
        {f.rank.reasons.length ? <ul className="mx-plain" data-testid={`rank-reasons-${f.id}`} aria-label="Why this ranks high for you">{f.rank.reasons.map((r) => <li key={r.code}><Badge tone="info">Your goals</Badge> {r.message}</li>)}</ul> : null}
        {seasons.length ? <p className="mx-note" style={{ margin: 0 }}>Falls in your season: {seasons.join(", ")}.</p> : null}
      </>}
      after={<>
        {f.status === "DISMISSED" && f.dismissReason ? <p className="mx-finding-reason">Dismissed: {DISMISS_REASON_LABEL[f.dismissReason]}</p> : null}
        {f.status === "RESOLVED" ? <p className="mx-finding-reason">This cleared by itself{f.resolvedAt ? ` on ${formatStoreDate(f.resolvedAt, timeZone)}` : ""}.</p> : null}
      </>}
      actions={<><Button onClick={onOpen}>View evidence</Button><Button variant="ghost" onClick={onAsk}>Ask your AI about this</Button><FindingLinks f={f} data-testid={`links-${f.id}`} /></>}
    />
  );
}

function EvidenceBody({ d, currency, timeZone, today, notice, onApply, demo = false }: { demo?: boolean; d: FindingDetail; currency: string; timeZone: string; today: string; notice: string | null; onApply(status: SettableStatus, input: { reason?: DismissReason | ""; note?: string; snoozeUntil?: string }): Promise<string | null> }) {
  const impact = formatImpact(d.impact, currency);
  const [reason, setReason] = useState<DismissReason | "">("NOT_RELEVANT");
  const [note, setNote] = useState("");
  const [until, setUntil] = useState(() => new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10));
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (status: SettableStatus) => { setBusy(true); setProblem(null); setProblem(await onApply(status, { reason, note, snoozeUntil: until })); setBusy(false); };
  const readOnly = isReadOnly(d.status) || demo;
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
      {d.decision ? <DecisionBlock decision={d.decision} currency={currency} full testid="evidence-decision" outcome={d.outcome} evidence={d.evidence} stock={stockLines(d.decision, d.evidence, (e) => formatEvidence(e, currency, d.impact.currency))} /> : null}
      {d.confidence.limitations.length ? <ul className="mx-plain" aria-label="What limits our confidence" data-testid="limitations" style={{ display: "flex", flexWrap: "wrap", gap: "var(--mx-space-2)" }}>{d.confidence.limitations.map((l) => <li key={l.code} data-code={l.code}><Badge tone="neutral">{l.message}</Badge></li>)}</ul> : null}
      <FindingLinks f={d} />
      <section aria-label="What was looked at" data-testid="finding-period">
        <dl className="mx-kv-grid">
          {periodLines(d).map((p) => <div key={p.label}><dt>{p.label}</dt><dd>{p.text}</dd></div>)}
          <div><dt>Checked</dt><dd>{formatStoreDate(d.freshness.evaluatedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</dd></div>
          <div><dt>Numbers behind it</dt><dd>{d.evidence.length}</dd></div>
        </dl>
        {sourceList(d.evidence).length ? <ul className="mx-plain" aria-label="Where the numbers come from" data-testid="finding-sources" style={{ display: "flex", flexWrap: "wrap", gap: "var(--mx-space-2)" }}>{sourceList(d.evidence).map((x) => <li key={x}><Badge tone="neutral">{x}</Badge></li>)}</ul> : null}
      </section>
      <ul className="mx-evidence mx-evidence-tiles" aria-label="Numbers behind this finding">
        {d.evidence.map((e) => (
          <li key={e.key} data-state={e.state}>
            <span className="mx-evidence-label">{e.label}</span>
            <span className="mx-evidence-value">
              <span className={e.value === null || e.state === "UNKNOWN" ? "mx-unknown" : undefined} data-value-state={e.value === null || e.state === "UNKNOWN" ? "unknown" : e.state.toLowerCase()}>{formatEvidence(e, currency, d.impact.currency)}</span>
              {e.state === "PARTIAL" ? <span className="mx-source">Partly known</span> : null}
              <span className="mx-source">{e.source}</span>
              {e.previous ? <small className="mx-note" data-testid={`evidence-previous-${e.key}`}>Before: {formatEvidence({ ...e, value: e.previous.value, state: e.previous.state }, currency, d.impact.currency)}{evidenceMove(e) ? <> <span className="mx-evidence-move" data-direction={evidenceMove(e)!.direction} data-testid={`evidence-move-${e.key}`}>{evidenceMove(e)!.direction === "up" ? "▲" : evidenceMove(e)!.direction === "down" ? "▼" : "–"} {evidenceMove(e)!.text}</span></> : null}</small> : null}
              {evidenceHint(e, d.evidence) ? <small className="mx-note" data-testid={`evidence-hint-${e.key}`}>{evidenceHint(e, d.evidence)}</small> : null}
            </span>
          </li>
        ))}
      </ul>
      {d.suggestion ? <p style={{ margin: 0 }} data-testid="finding-suggestion"><strong>Suggestion:</strong> {d.suggestion}</p> : null}
      <p style={{ margin: 0 }}><strong>Next check:</strong> {d.nextCheck}</p>
      {(() => {
        const how = howWorkedOut(d);
        return (
          <section aria-label="How this was worked out" data-testid="finding-how">
            <h3 className="mx-section-title">How this was worked out</h3>
            <p style={{ margin: 0 }}>{how.summary}</p>
            {how.steps.length ? <ol className="mx-plain" data-from-server={how.fromServer}>{how.steps.map((x, i) => <li key={i}>{x}</li>)}</ol> : null}
          </section>
        );
      })()}
      {d.rank.reasons.length ? <ul className="mx-plain" aria-label="Why this ranks high for you">{d.rank.reasons.map((r) => <li key={r.code}>{r.message}</li>)}</ul> : null}
      {readOnly ? <p className="mx-note" role="status" data-testid="finding-resolved">{demo ? "Demo data is read only: a finding cannot be marked done, dismissed or snoozed here." : `This finding cleared by itself${d.resolvedAt ? ` on ${formatStoreDate(d.resolvedAt, timeZone)}` : ""}. It is kept for your history and can no longer be changed.`}</p> : (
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
