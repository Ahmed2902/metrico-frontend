"use client";

import type { ReactNode } from "react";
import { Badge, Pips } from "@/shared/design-system";
import { SeverityIcon } from "./SeverityIcon";

/* One finding, on sample and real data alike: what it is and what to check next on the left, how much it is worth and how sure we are on the right.
   On a narrow screen the numbers move under the title. */
export function FindingCard({ id, status, severity, icon, tone, statusBadge, title, why, visual, decision, impact, impactTestid, impactKnown, confidence, pips, asOf, extra, suggestion, nextCheck, after, actions }: {
  id: string; status: string; severity: string; icon: "high" | "medium" | "low"; tone: "danger" | "warning" | "neutral" | "info" | "success";
  statusBadge: { tone: "info" | "neutral"; text: string }; title: string; why: string; visual?: ReactNode; decision?: ReactNode;
  impact: ReactNode; impactTestid?: string; impactKnown?: boolean; confidence: string; pips: number; asOf: string; extra?: ReactNode; /** What to do, with its numbers. Without one the next check is the main line. */ suggestion?: string | null; nextCheck: string; after?: ReactNode; actions: ReactNode;
}) {
  return (
    <li id={id} data-testid={`finding-${id}`} data-status={status} data-severity={severity} className="mx-finding-row mx-fcard">
      <SeverityIcon severity={icon} />
      <div className="mx-finding-body">
        <div className="mx-finding-head"><strong>{title}</strong><Badge tone={tone}>{severity.toLowerCase()}</Badge><Badge tone={statusBadge.tone}>{statusBadge.text}</Badge></div>
        <p>{why}</p>
        {visual}
        {decision}
        {extra}
        {suggestion ? <p className="mx-finding-next" data-testid={`suggestion-${id}`}><strong>What to do:</strong> {suggestion}</p> : null}
        <p className={suggestion ? "mx-note mx-finding-check" : "mx-finding-next"}>{suggestion ? "Next check:" : <strong>Next check:</strong>} {nextCheck}</p>
        {after}
        <div className="mx-row">{actions}</div>
      </div>
      <dl className="mx-finding-meta mx-fcard-side">
        <div className="mx-fcard-impact"><dt>Estimated impact</dt><dd className="mx-finding-impact" data-testid={impactTestid} data-known={impactKnown}>{impact}</dd></div>
        <div><dt>Confidence</dt><dd>{confidence.toLowerCase()} <Pips value={pips} label="Confidence" /></dd></div>
        <div><dt>Data as of</dt><dd>{asOf}</dd></div>
      </dl>
    </li>
  );
}
