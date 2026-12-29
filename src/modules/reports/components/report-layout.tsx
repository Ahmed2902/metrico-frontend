"use client";

import type { ReactNode } from "react";
import { Badge, figure } from "@/shared/design-system";
import { SOURCE_STATE, sourceLabel } from "../report-snapshots.model";
import type { Source } from "../report-snapshots.api";
import "./report-layout.css";

/* The pieces every report section is built from, in the app and on the public page: stat tiles in a grid, a two-column table for the rest, a callout, status chips and a score bar.
   A value the server did not know is passed in as an Unknown node, never as 0. */
export function Tiles({ children }: { children: ReactNode }) { return <div className="mx-rep-tiles">{children}</div>; }
export function Tile({ label, children, hint, testId }: { label: string; children: ReactNode; hint?: ReactNode; testId?: string }) {
  return <div className="mx-rep-tile" data-testid={testId}><span className="mx-rep-tile-label">{label}</span><strong className="mx-rep-tile-value">{children}</strong>{hint ? <span className="mx-note">{hint}</span> : null}</div>;
}
export function KvTable({ rows, caption }: { rows: { label: string; value: ReactNode }[]; caption?: string }) {
  if (rows.length === 0) return null;
  return (
    <dl className="mx-rep-kv" aria-label={caption}>
      {rows.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{figure(r.value)}</dd></div>)}
    </dl>
  );
}
/** A notice at the top of a report: what is missing or only partly there. */
export function Callout({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) {
  return <section className="mx-rep-callout" role="note" aria-label={title} data-testid={testId}><h2 className="mx-section-title" style={{ margin: 0 }}>{title}</h2>{children}</section>;
}
const CHIP_TONE = (s: Source["state"]): "success" | "warning" | "danger" | "neutral" => (s === "READY" ? "success" : s === "STALE" ? "warning" : s === "NEVER_SYNCED" ? "danger" : "neutral");
/** Where the numbers came from: one chip per source, green up to date, amber out of date, red never synced, grey not connected. */
export function SourceChips({ sources }: { sources: { source: Source["source"]; state: Source["state"] }[] }) {
  return (
    <ul className="mx-rep-chips" aria-label="Sources">
      {sources.map((s) => <li key={s.source} data-state={s.state}><Badge tone={CHIP_TONE(s.state)}>{sourceLabel(s.source)}: {SOURCE_STATE[s.state]?.text ?? s.state}</Badge></li>)}
    </ul>
  );
}
/** A score from 0 to 100 as a small bar with the number beside it. */
export function ScoreBar({ label, score }: { label: string; score: number }) {
  const v = Math.max(0, Math.min(100, Math.round(score)));
  return (
    <div className="mx-rep-score" data-testid="score-bar">
      <span>{label}</span>
      <span className="mx-rep-score-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}><span style={{ inlineSize: `${v}%` }} data-level={v >= 80 ? "good" : v >= 50 ? "ok" : "low"} /></span>
      <strong>{v}</strong>
    </div>
  );
}
