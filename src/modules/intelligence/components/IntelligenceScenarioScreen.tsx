import Link from "next/link";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatNumber } from "@/shared/lib/format";
import { intelligenceScenarioRecommendations } from "../intelligence.scenarios";
import type { DecisionAction } from "../intelligence.types";
import { RecommendationCard } from "./RecommendationCard";

const actions: DecisionAction[] = ["REDUCE", "HOLD", "TEST", "INVESTIGATE", "SCALE", "PAUSE"];

export function IntelligenceScenarioScreen() {
  const recommendations = [...intelligenceScenarioRecommendations].sort(
    (a, b) => b.priority - a.priority,
  );

  return (
    <div className="feature-page v1-recommendations-page">
      <PageHeader
        eyebrow="Internal test surface"
        title="Decision Engine Scenario Lab"
        description="Visual verification of deterministic Stride recommendations. Every card below uses synthetic scenario evidence and is never merchant data."
        actions={
          <Link className="secondary-button" href="/app/intelligence">
            Back to live Decision Feed
          </Link>
        }
      />

      <section className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status="SYNTHETIC TEST DATA" tone="warn" />
          <strong>Do not interpret this page as a live merchant recommendation feed.</strong>
        </div>
        <p className="mt-2 max-w-4xl opacity-80">
          The scenarios mirror the backend rule matrix: campaign deterioration, creative fatigue,
          underexposed products, paid-commerce mismatch, margin traps and inventory conflicts.
          They exist so we can inspect action copy, severity, values, thresholds and limitations in
          the same recommendation cards customers see.
        </p>
      </section>

      <section className="v1-recommendation-principles">
        <div>
          <span>Scenario findings</span>
          <strong>{formatNumber(recommendations.length)}</strong>
          <small>Every current V1 rule represented</small>
        </div>
        <div>
          <span>Decision basis</span>
          <strong>Deterministic rules</strong>
          <small>No AI or ML in V1</small>
        </div>
        <div>
          <span>Actionable scenarios</span>
          <strong>
            {formatNumber(recommendations.filter((item) => item.decisionAction !== "INVESTIGATE").length)}
          </strong>
          <small>Based on constructed threshold inputs</small>
        </div>
        <div>
          <span>Production behavior</span>
          <strong>Read only</strong>
          <small>No ad account mutation or lifecycle writes</small>
        </div>
      </section>

      <section className="v1-data-surface">
        <div className="v1-data-toolbar">
          <div>
            <span>Expected actions</span>
            <h2>What the current rules can emit</h2>
          </div>
          <span className="text-xs opacity-70">SCALE and PAUSE intentionally remain at zero in V1.</span>
        </div>
        <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-6">
          {actions.map((action) => {
            const count = recommendations.filter((item) => item.decisionAction === action).length;
            return (
              <div key={action} className="rounded-xl border border-[var(--ws-border)] p-4">
                <StatusBadge status={action} tone={decisionTone(action)} />
                <strong className="mt-3 block text-2xl">{count}</strong>
                <span className="text-xs opacity-65">scenario{count === 1 ? "" : "s"}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="v1-data-surface">
        <div className="v1-data-toolbar">
          <div>
            <span>Recommendation cards</span>
            <h2>Visual output</h2>
          </div>
          <span className="text-xs opacity-70">
            Sorted by the backend scenario priority used by these fixtures.
          </span>
        </div>

        <div className="grid gap-3 p-3">
          {recommendations.map((item) => (
            <RecommendationCard
              key={item.occurrenceKey}
              recommendation={item}
              scenarioMode
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function decisionTone(action: DecisionAction) {
  if (action === "SCALE") return "good" as const;
  if (action === "PAUSE" || action === "REDUCE") return "danger" as const;
  if (action === "HOLD") return "warn" as const;
  if (action === "TEST") return "info" as const;
  return "neutral" as const;
}
