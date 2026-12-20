"use client";

import Link from "next/link";
import { Card, ScoreRing } from "@/shared/design-system";
import type { BrainCoverage } from "@/modules/settings/business-brain.api";
import { COSTS_HREF, TOPIC_LABEL, sectionHref } from "./brain-topics";
import "./brain.css";

/** How much of the Brain is filled in: the score as a ring, and every topic with how complete it is. The numbers are the server's. */
export function CoveragePanel({ coverage }: { coverage: BrainCoverage }) {
  const tone = coverage.score >= 70 ? "success" : coverage.score >= 40 ? "warning" : "danger";
  return (
    <Card title="What your AI knows">
      <div className="mx-brain-cover" data-testid="brain-coverage-panel">
        <div className="mx-brain-ring">
          <ScoreRing value={coverage.score} label="complete" tone={tone} size={132} />
          <p className="mx-note" style={{ margin: 0 }} data-testid="brain-summary">{coverage.summary}</p>
          <p className="mx-note" style={{ margin: 0 }}>{coverage.filled} of {coverage.topics} topics filled in{coverage.costsNotJudged ? ". Product costs are not counted yet: there is no stock to judge." : ""}</p>
        </div>
        <ul className="mx-brain-topics" aria-label="Topics">
          {coverage.items.map((i) => {
            const done = i.filled >= 1;
            const pct = Math.round(i.filled * 100);
            return (
              <li key={i.topic} data-topic={i.topic} data-done={done || undefined}>
                <span className="mx-brain-topic-mark" aria-hidden="true">{done ? "✓" : ""}</span>
                <span className="mx-brain-topic-name">{TOPIC_LABEL[i.topic] ?? i.topic}</span>
                <span className="mx-brain-topic-state">{done ? "Done" : i.filled > 0 ? `${pct}%` : "Not yet"}</span>
                <span className="mx-brain-topic-track" aria-hidden="true"><span style={{ inlineSize: `${pct}%` }} /></span>
                {!done ? (i.topic === "PRODUCT_COSTS" ? <Link className="mx-card-link" href={COSTS_HREF}>Add costs</Link> : <a className="mx-card-link" href={sectionHref(i.topic)}>Fill in</a>) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}
