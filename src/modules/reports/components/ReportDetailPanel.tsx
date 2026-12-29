"use client";

import { useEffect, useState } from "react";
import { Badge, Button, DataTable, EmptyState, LoadingState } from "@/shared/design-system";
import { exportReportPdf, saveFile } from "@/modules/exports/exports.api";
import { formatStoreDate } from "@/shared/lib/store-time";
import { correctReport, getReport, latestIdOf, type Snapshot } from "../report-snapshots.api";
import { COMPLETENESS, SEVERITY_TEXT, SOURCE_STATE, periodText, sectionLabel, sourceLabel, typeLabel, versionText } from "../report-snapshots.model";
import { ReportSections } from "./ReportSections";
import { Callout, SourceChips } from "./report-layout";
import { ReportSharePanel } from "./ReportSharePanel";

/* One stored report. It never changes: a correction is a new version, and every version stays readable. Anything that was left out says why. */
export function ReportDetailPanel({ storeId, reportId, canCreate, canShare, timeZone, onOpen, demo = false }: { demo?: boolean; storeId: string; reportId: string; canCreate: boolean; canShare: boolean; timeZone: string; onOpen: (id: string) => void }) {
  const [d, setD] = useState<Snapshot | null>(null);
  const [error, setError] = useState<{ message: string; missing: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"pdf" | "correct" | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [latest, setLatest] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setD(null); setError(null); setNotice(null); setLatest(null);
    getReport(storeId, reportId)
      .then((r) => { if (!cancelled) setD(r); })
      .catch((e: unknown) => { if (!cancelled) setError({ message: e instanceof Error ? e.message : "Could not load this report.", missing: typeof e === "object" && e !== null && (e as { status?: number }).status === 404 }); });
    return () => { cancelled = true; };
  }, [storeId, reportId, attempt]);

  if (error) return error.missing ? <EmptyState title="This report was not found" description="It may belong to another store." /> : <EmptyState title="Could not load this report" description={error.message} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!d) return <LoadingState />;

  const pdf = async () => {
    setBusy("pdf"); setNotice(null);
    try { saveFile(await exportReportPdf(storeId, d.id), `${d.type.toLowerCase()}-${d.period.to}-v${d.version}.pdf`); setNotice({ tone: "success", text: "The PDF is downloading. It matches what is shown here." }); }
    catch (e) { setNotice({ tone: "danger", text: (e as { status?: number }).status === 429 ? "You can export 30 times an hour. Please try again a little later." : e instanceof Error ? e.message : "Could not make the PDF." }); }
    finally { setBusy(null); }
  };
  const correct = async () => {
    if (reason.trim().length < 3) { setNotice({ tone: "danger", text: "Say why you are correcting it, in a few words." }); return; }
    setBusy("correct"); setNotice(null); setLatest(null);
    try { const next = await correctReport(storeId, d.id, reason.trim()); setReason(""); onOpen(next.id); }
    catch (e) { const id = latestIdOf(e); if (id) setLatest(id); setNotice({ tone: "danger", text: id ? "This version has already been corrected. Correct the latest version." : e instanceof Error ? e.message : "Could not make the correction." }); }
    finally { setBusy(null); }
  };
  const completeness = COMPLETENESS[d.completeness];
  const withheld = d.missing.filter((m) => m.severity === "WITHHELD" || m.severity === "DISCLOSED");

  return (
    <div className="mx-stack mx-rep-panel" data-testid="report-panel">
      <section aria-label="Report">
        <h3 className="mx-section-title">{typeLabel(d.type)} <Badge tone={completeness.tone}>{completeness.text}</Badge></h3>
        <dl className="mx-finding-meta mx-rep-meta">
          <Row label="Period">{periodText(d.period)} <span className="mx-note">({d.period.timezone})</span></Row>
          <Row label="Version">{versionText(d)}</Row>
          <Row label="Made">{formatStoreDate(d.createdAt, timeZone, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</Row>
          <Row label="Courier">{d.courierMode === "bosta" ? "Connected" : "Not connected"}</Row>
        </dl>
        {!d.isLatest ? <p role="status" data-testid="report-superseded" style={{ margin: 0 }}><Badge tone="warning">Older version</Badge> A newer version of this report exists. <button type="button" className="mx-link-button" onClick={() => onOpen(d.versions[d.versions.length - 1]!.id)}>Open the latest</button></p> : null}
        <p className="mx-note" style={{ margin: 0 }}>A report never changes after it is made, so what you see is what was true on the day it was made.</p>
        <div className="mx-row">
          <Button onClick={() => void pdf()} disabled={busy !== null}>{busy === "pdf" ? "Making the PDF…" : "Download PDF"}</Button>
        </div>
      </section>

      {d.completeness === "PARTIAL" && withheld.length ? (
        <Callout title="What is missing" testId="report-missing">
          <ul className="mx-plain">{withheld.map((m, i) => <li key={`${m.section}-${i}`} data-severity={m.severity}><Badge tone={m.severity === "WITHHELD" ? "warning" : "info"}>{SEVERITY_TEXT[m.severity]}</Badge> <strong>{sectionLabel(m.section)}</strong>: {m.reason} <span className="mx-note">({sourceLabel(m.source)})</span></li>)}</ul>
        </Callout>
      ) : null}

      <ReportSections content={d.content} missing={d.missing} />

      <section aria-label="Where the numbers came from" data-testid="report-sources">
        <h3 className="mx-section-title">Where the numbers came from</h3>
        <SourceChips sources={d.sources} />
        <DataTable caption="Report sources" rows={d.sources} rowKey={(s) => s.source} columns={[
          { key: "s", header: "Source", render: (s) => sourceLabel(s.source) },
          { key: "t", header: "State when it was made", render: (s) => <Badge tone={SOURCE_STATE[s.state].tone}>{SOURCE_STATE[s.state].text}</Badge> },
          { key: "l", header: "Last good sync", render: (s) => (s.lastSuccessAt ? formatStoreDate(s.lastSuccessAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : <span className="mx-note">Never</span>) },
        ]} />
      </section>

      <section aria-label="Versions" data-testid="report-versions">
        <h3 className="mx-section-title">Versions</h3>
        <ul className="mx-plain">{[...d.versions].reverse().map((v) => (
          <li key={v.id} data-version={v.version}>{v.id === d.id ? <strong>{versionText(v)}</strong> : <button type="button" className="mx-link-button" onClick={() => onOpen(v.id)}>{versionText(v)}</button>} <span className="mx-note">made {formatStoreDate(v.createdAt, timeZone, { month: "short", day: "numeric", year: "numeric" })}{v.id === d.versions[d.versions.length - 1]!.id ? " · latest" : ""}</span></li>
        ))}</ul>
        {canCreate && d.isLatest ? (
          <div className="mx-stack" data-testid="report-correct">
            <label className="mx-filter-field"><span>Make a corrected version, because…</span><input aria-label="Correction reason" disabled={demo} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="For example: product costs were added" /></label>
            <div><Button onClick={() => void correct()} disabled={demo || busy !== null}>{busy === "correct" ? "Making it…" : "Create correction"}</Button></div>
            <p className="mx-note" style={{ margin: 0 }}>{demo ? "Demo data cannot be changed." : "The old version is kept and stays readable."}</p>
          </div>
        ) : null}
        {latest ? <p style={{ margin: 0 }}><button type="button" className="mx-link-button" onClick={() => onOpen(latest)}>Open the latest version</button></p> : null}
      </section>

      <ReportSharePanel key={d.id} storeId={storeId} reportId={d.id} canManage={canShare} demo={demo} timeZone={timeZone} />
      {notice ? <p role={notice.tone === "danger" ? "alert" : "status"} data-tone={notice.tone} className="mx-note" style={{ margin: 0 }} data-testid="report-notice">{notice.text}</p> : null}
    </div>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div><dt>{label}</dt><dd>{children}</dd></div>;
