"use client";

import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { PROFIT_AND_LOSS_FLAG } from "@/modules/shell/route-map";
import { addMonths, isMonth, lastDay, monthOf } from "@/modules/expenses/expenses.model";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge, Button, Card, Drawer, EmptyState, LoadingState } from "@/shared/design-system";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import { alreadyExistsId, blockedMissing, createReport, errorCode, getReadiness, listReports, type Missing, type Readiness, type ReportItem } from "../report-snapshots.api";
import { COMPLETENESS, MONTH_REPORT, REASONS_BY_CODE, SEVERITY_TEXT, SOURCE_STATE, TYPE_HELP, TYPE_LABEL, defaultPeriod, periodText, readinessNote, sectionLabel, sourceLabel, typeLabel, validatePeriod, versionText } from "../report-snapshots.model";
import { ReportDetailPanel } from "./ReportDetailPanel";

/* Stored reports: each is the finished numbers of one period and never changes. Making one first shows what it would hold and what is missing, so nothing
   is a surprise. */
export function LiveReportLibrary({ storeId, canCreate, canShare, timeZone, demo = false }: { /** The server's demo store: everything can be read, nothing changed. */ demo?: boolean; storeId: string; canCreate: boolean; canShare: boolean; timeZone: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const reportId = params.get("reportId");
  const open = (id: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (id) next.set("reportId", id); else next.delete("reportId");
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  const [type, setType] = useState("");
  const [superseded, setSuperseded] = useState(false);
  const [items, setItems] = useState<ReportItem[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setItems(null); setError(null); setCursor(null);
    listReports(storeId, { type: type || undefined, includeSuperseded: superseded })
      .then((r) => { if (!cancelled) { setItems(r.items); setCursor(r.nextCursor); } })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load reports."); });
    return () => { cancelled = true; };
  }, [storeId, type, superseded, attempt]);
  const more = async () => {
    if (!cursor) return;
    setLoadingMore(true);
    try { const r = await listReports(storeId, { type: type || undefined, includeSuperseded: superseded, cursor }); setItems((cur) => [...(cur ?? []), ...r.items]); setCursor(r.nextCursor); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load more reports."); }
    finally { setLoadingMore(false); }
  };

  return (
    <div className="mx-stack" data-testid="report-library-live">
      <p className="mx-note" style={{ margin: 0 }}>{demo ? "Example reports of the demo store." : "Real reports from your store."} A report never changes after it is made; a correction is a new version and the old one stays readable.</p>
      <CreateReport storeId={storeId} canManage={canCreate} demo={demo} timeZone={timeZone} onOpen={(id) => { open(id); setAttempt((a) => a + 1); }} />
      <Card
        title="Your reports"
        actions={
          <div className="mx-row">
            <label className="mx-filter-field"><span>Type</span>
              <select aria-label="Report type" value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label className="mx-row" style={{ gap: "var(--mx-space-2)" }}><input type="checkbox" checked={superseded} onChange={(e) => setSuperseded(e.target.checked)} /> Show older versions</label>
          </div>
        }
        padded={false}
      >
        {error ? <EmptyState title="Could not load reports" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !items ? <LoadingState /> : items.length === 0 ? <EmptyState title="No reports yet" description={canCreate ? "Make your first one above. It keeps the numbers of a finished period." : "An owner or admin can make the first one."} /> : (
          <ul className="mx-report-grid" data-testid="report-list">
            {items.map((r) => (
              <li key={r.id} data-testid={`report-${r.id}`} data-completeness={r.completeness} className="mx-report-card"><div className="mx-report-card-body">
                <div className="mx-finding-head"><strong className="mx-report-name"><button type="button" className="mx-link-button" onClick={() => open(r.id)}>{typeLabel(r.type)}</button></strong><Badge tone={COMPLETENESS[r.completeness].tone}>{COMPLETENESS[r.completeness].text}</Badge>{r.version > 1 ? <Badge tone="info">Version {r.version}</Badge> : null}</div>
                <p>{periodText(r.period)}</p>
                <p className="mx-note">Made {formatStoreDate(r.createdAt, timeZone, { month: "short", day: "numeric", year: "numeric" })}{r.correctionReason ? ` · ${versionText(r)}` : ""}</p>
              </div></li>
            ))}
          </ul>
        )}
        {cursor ? <div style={{ padding: "var(--mx-space-3)" }}><Button onClick={() => void more()} disabled={loadingMore}>{loadingMore ? "Loading…" : "Show more"}</Button></div> : null}
      </Card>
      <Drawer open={reportId !== null} onClose={() => open(null)} title="Report">
        {reportId ? <ReportDetailPanel key={`${storeId}:${reportId}`} storeId={storeId} reportId={reportId} canCreate={canCreate} canShare={canShare} demo={demo} timeZone={timeZone} onOpen={open} /> : null}
      </Drawer>
    </div>
  );
}

function CreateReport({ storeId, canManage, timeZone, onOpen, demo }: { demo: boolean; storeId: string; canManage: boolean; timeZone: string; onOpen: (id: string) => void }) {
  const today = storeToday(timeZone);
  const initial = defaultPeriod(today);
  const [type, setType] = useState("WEEKLY_BUSINESS_REVIEW");
  const [days, setDays] = useState(initial);
  const lastMonth = addMonths(monthOf(today), -1);
  const [month, setMonth] = useState(lastMonth);
  const byMonth = type === MONTH_REPORT, withPnl = useStoreFlag(PROFIT_AND_LOSS_FLAG);
  const { from, to } = byMonth ? (isMonth(month) ? { from: `${month}-01`, to: lastDay(month) } : { from: "", to: "" }) : days;
  const setFrom = (v: string) => setDays((d) => ({ ...d, from: v })), setTo = (v: string) => setDays((d) => ({ ...d, to: v }));
  const [ready, setReady] = useState<Readiness | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [exists, setExists] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<Missing[]>([]);

  const invalid = byMonth && (!isMonth(month) || month > lastMonth) ? "Choose a month that is over." : validatePeriod(from, to, today);
  useEffect(() => {
    if (invalid) { setReady(null); return; }
    let cancelled = false;
    setProblem(null); setReady(null);
    getReadiness(storeId, type, from, to)
      .then((r) => { if (!cancelled) setReady(r); })
      .catch((e: unknown) => { if (!cancelled) setProblem(REASONS_BY_CODE[errorCode(e) ?? ""] ?? (e instanceof Error ? e.message : "Could not check what this report would hold.")); });
    return () => { cancelled = true; };
  }, [storeId, type, from, to, invalid]);

  const create = async () => {
    setBusy(true); setProblem(null); setExists(null); setBlocked([]);
    try { const made = await createReport(storeId, { type, from, to }); onOpen(made.id); }
    catch (e) {
      const id = alreadyExistsId(e);
      if (id) setExists(id);
      setBlocked(blockedMissing(e));
      setProblem(id ? "A report for this period already exists." : REASONS_BY_CODE[errorCode(e) ?? ""] ?? (e instanceof Error ? e.message : "Could not make the report."));
    } finally { setBusy(false); }
  };
  const status = ready ? COMPLETENESS[ready.completeness] : null;

  return (
    <Card title="Make a report">
      <div className="mx-stack" data-testid="report-create">
        <div className="mx-row">
          <label className="mx-filter-field"><span>Report</span>
            <select aria-label="New report type" value={type} onChange={(e) => setType(e.target.value)}>{Object.entries(TYPE_LABEL).filter(([k]) => k !== MONTH_REPORT || withPnl).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          {byMonth ? <label className="mx-filter-field"><span>Month (a finished one)</span><input type="month" aria-label="Report month" value={month} max={lastMonth} onChange={(e) => setMonth(e.target.value)} /></label> : <>
          <label className="mx-filter-field"><span>From</span><input type="date" aria-label="Report from" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="mx-filter-field"><span>To (a finished day)</span><input type="date" aria-label="Report to" value={to} min={from} max={defaultPeriod(today).to} onChange={(e) => setTo(e.target.value)} /></label>
          </>}
        </div>
        <p className="mx-note" style={{ margin: 0 }}>{TYPE_HELP[type]} Store time, {timeZone}.</p>
        {invalid ? <p role="alert" style={{ margin: 0 }} data-testid="report-period-error">{invalid}</p> : null}
        {ready && status ? (
          <div className="mx-stack" data-testid="report-readiness" data-completeness={ready.completeness}>
            <p style={{ margin: 0 }}><Badge tone={status.tone}>{status.text}</Badge> {readinessNote(ready.completeness)}</p>
            {ready.produce.length ? <p style={{ margin: 0 }}>It will hold: {ready.produce.map(sectionLabel).join(", ")}.</p> : null}
            {ready.withheld.length ? <p style={{ margin: 0 }}>Left out: {ready.withheld.map(sectionLabel).join(", ")}.</p> : null}
            {ready.missing.length ? <ul className="mx-plain" aria-label="What is missing">{ready.missing.map((m, i) => <li key={`${m.section}-${i}`} data-severity={m.severity}><Badge tone={m.severity === "WITHHELD" ? "warning" : "info"}>{SEVERITY_TEXT[m.severity]}</Badge> <strong>{sectionLabel(m.section)}</strong>: {m.reason}</li>)}</ul> : null}
            <ul className="mx-plain" aria-label="Sources">{ready.sources.map((s) => <li key={s.source} className="mx-note">{sourceLabel(s.source)}: {SOURCE_STATE[s.state].text}</li>)}</ul>
          </div>
        ) : null}
        {problem ? <p role="alert" style={{ margin: 0 }} data-testid="report-create-problem">{problem}{exists ? <> <button type="button" className="mx-link-button" onClick={() => onOpen(exists)}>Open it</button> to read it or make a correction.</> : null}</p> : null}
        {blocked.length ? <ul className="mx-plain" aria-label="Why it cannot be made">{blocked.map((m, i) => <li key={`${m.section}-${i}`} className="mx-note"><strong>{sectionLabel(m.section)}</strong>: {m.reason}</li>)}</ul> : null}
        {canManage ? <div className="mx-row"><Button variant="primary" onClick={() => void create()} disabled={demo || busy || !!invalid || !ready || ready.completeness === "BLOCKED"}>{busy ? "Making it…" : "Make the report"}</Button>{demo ? <span className="mx-note">Demo data cannot be changed.</span> : null}</div> : <p className="mx-note" style={{ margin: 0 }} data-testid="report-create-readonly">Your role cannot make a report. Owners, admins and analysts can.</p>}
      </div>
    </Card>
  );
}
