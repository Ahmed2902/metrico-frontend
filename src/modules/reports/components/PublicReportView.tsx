"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/shared/design-system";
import "@/shared/design-system/tokens.css";
import "@/shared/design-system/design-system.css";
import { getPublicReport, type PublicReport } from "../report-snapshots.api";
import { COMPLETENESS, SEVERITY_TEXT, SOURCE_STATE, periodText, sectionLabel, sourceLabel } from "../report-snapshots.model";
import { ReportSections } from "./ReportSections";

/* A report shared by link. Numbers only: no order, customer or shipment. Whatever the reason a link does not work (wrong, expired, revoked), the answer is
   the same neutral page, so nothing can be learned by trying. A missing number is Unknown, never 0. */
export function PublicReportView({ token }: { token: string }) {
  const [data, setData] = useState<PublicReport | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unavailable" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setState("loading");
    getPublicReport(token)
      .then((d) => { if (!cancelled) { setData(d); setState("ready"); } })
      // The server answers 404 for every reason. Anything else (a network problem) is not the link's fault, so it can be tried again.
      .catch((e: unknown) => { if (!cancelled) setState((e as { status?: number })?.status === 404 ? "unavailable" : "failed"); });
    return () => { cancelled = true; };
  }, [token, attempt]);

  return (
    <main className="mx-page" data-testid="public-report" style={{ maxInlineSize: 960, marginInline: "auto", paddingBlock: "var(--mx-space-6)" }}>
      <p className="mx-note" style={{ margin: 0 }}>Metrico · shared report</p>
      {state === "loading" ? <p role="status" data-testid="public-loading">Loading…</p> : state === "unavailable" ? (
        <div role="alert" data-testid="public-unavailable" className="mx-stack"><h1 style={{ margin: 0 }}>This link is not available</h1><p style={{ margin: 0 }}>Ask the person who sent it for a new one.</p></div>
      ) : state === "failed" || !data ? (
        <div role="alert" data-testid="public-failed" className="mx-stack"><h1 style={{ margin: 0 }}>This report could not be loaded</h1><p style={{ margin: 0 }}>Check your connection. <button type="button" className="mx-link-button" onClick={() => setAttempt(attempt + 1)}>Try again</button></p></div>
      ) : <Loaded data={data} />}
    </main>
  );
}

function Loaded({ data }: { data: PublicReport }) {
  const r = data.report;
  const c = COMPLETENESS[r.completeness];
  const flagged = data.missing.filter((m) => m.severity === "WITHHELD" || m.severity === "DISCLOSED");
  return (
    <div className="mx-stack">
      <header className="mx-stack">
        <h1 style={{ margin: 0 }} data-testid="public-title">{r.title}</h1>
        <p style={{ margin: 0 }}>{periodText(r.period)}{r.period.timezone ? <span className="mx-note"> · {r.period.timezone}</span> : null} · Version {r.version} <Badge tone={c.tone}>{c.text}</Badge></p>
        <p className="mx-note" style={{ margin: 0 }}>Made {r.createdAt.slice(0, 10)}. {data.link.expiresAt ? `This link works until ${data.link.expiresAt.slice(0, 10)}.` : "This link does not expire."}</p>
      </header>
      {!r.isLatest ? <p role="status" data-testid="public-superseded" style={{ margin: 0 }}><Badge tone="warning">Older version</Badge> A newer version of this report exists. Ask the sender for its link.</p> : null}
      {r.completeness === "PARTIAL" && flagged.length ? (
        <section aria-label="What is missing" data-testid="public-missing">
          <h2 className="mx-section-title">What is missing from this report</h2>
          <ul className="mx-plain">{flagged.map((m, i) => <li key={`${m.section}-${i}`}><Badge tone={m.severity === "WITHHELD" ? "warning" : "info"}>{SEVERITY_TEXT[m.severity]}</Badge> <strong>{sectionLabel(m.section)}</strong>: {m.reason}</li>)}</ul>
        </section>
      ) : null}
      <ReportSections content={data.content} missing={data.missing} />
      <section aria-label="Sources" data-testid="public-sources">
        <h2 className="mx-section-title">Where the numbers came from</h2>
        <ul className="mx-plain">{data.sources.map((s) => <li key={s.source} className="mx-note">{sourceLabel(s.source)}: {SOURCE_STATE[s.state].text}</li>)}</ul>
      </section>
      <p className="mx-note" style={{ margin: 0 }} data-testid="public-notice">{data.notice ?? "These are totals only. No order, customer or shipment is shown."}</p>
    </div>
  );
}
