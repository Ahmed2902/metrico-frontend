"use client";

import { BarList, Card } from "@/shared/design-system";
import { GaugeCard } from "@/shared/design-system/kit";
import type { ImpactSummary, TrackRecord } from "./advisor-feed.api";
import { AREA_LABEL, impactRange, notCountedLines, trackRecordText } from "./advisor-feed.model";
import "./advisor.css";

/* The top of the Advisor: how many findings are high, medium and low, and what dealing with them is worth over the next 30 days. The server adds the amounts up, because one is for a week and another for a single loss; the page never does. */
const COLORS = ["var(--mx-chart-1)", "var(--mx-chart-2)", "var(--mx-chart-3)", "var(--mx-chart-4)", "var(--mx-chart-6)", "var(--mx-chart-5)"];

export function AdvisorSummary({ high, medium, low, impact, record, note }: { high: number; medium: number; low: number; /** Null for a role that may not see money, absent on a server that does not send it: then there is no such card. */ impact?: ImpactSummary | null; record?: TrackRecord | null; /** Said when the counts cover only part of the list. */ note?: string }) {
  const total = high + medium + low;
  if (total === 0) return null;
  const followed = trackRecordText(record);
  const said = followed ? <p className="mx-note" style={{ margin: "10px 0 0" }} data-testid="advisor-track-record">{followed}</p> : null;
  const left = impact ? notCountedLines(impact.notCounted) : [];
  const amount = impact ? impactRange(impact) : null;
  return (
    <section className="mx-adv-summary" data-single={!impact || undefined} aria-label="Advisor summary" data-testid="advisor-summary">
      <Card title="What needs attention">
        <GaugeCard keepOrder
          ariaLabel={`Findings: ${high} high, ${medium} medium, ${low} low`} centerValue={String(total)} centerLabel={total === 1 ? "finding" : "findings"} formatValue={String}
          items={[{ key: "high", label: "High", value: high, share: null, display: String(high), color: "var(--mx-danger)" }, { key: "medium", label: "Medium", value: medium, share: null, display: String(medium), color: "var(--mx-chart-2)" }, { key: "low", label: "Low", value: low, share: null, display: String(low), color: "var(--mx-chart-4)" }]}
        />
        {note ? <p className="mx-note" style={{ margin: "10px 0 0" }}>{note}</p> : null}
        {impact ? null : said}
      </Card>
      {impact ? (
        <Card title={`Estimated impact, next ${impact.days} days`} money>
          <strong className="mx-adv-money" data-testid="advisor-impact">{amount ?? <span className="mx-unknown" data-value-state="unknown">Unknown</span>}</strong>
          {impact.byArea.length ? <BarList ariaLabel="Estimated impact by area" items={impact.byArea.map((a, i) => ({ key: a.area, label: AREA_LABEL[a.area], value: Math.max(0, a.expected), display: `${impact.currency} ${Math.round(a.expected).toLocaleString("en-US")}`, color: COLORS[i % COLORS.length]! }))} /> : null}
          {said}
          <details className="mx-adv-how" data-testid="advisor-impact-how">
            <summary>How is this worked out?</summary>
            <p>{impact.basis}</p>
            {left.length ? <><p>Not in this amount:</p><ul>{left.map((l) => <li key={l}>{l}</li>)}</ul></> : null}
          </details>
        </Card>
      ) : null}
    </section>
  );
}
