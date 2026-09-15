"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { IntelligenceNav } from "@/modules/intelligence/components/IntelligenceNav";
import { RecommendationCard } from "@/modules/intelligence/components/RecommendationCard";
import { getIntelligenceSnapshot } from "@/modules/intelligence/intelligence.api";
import type { IntelligenceRecommendation } from "@/modules/intelligence/intelligence.types";
import type { RecommendationLifecycleState } from "@/modules/recommendations/recommendation-lifecycle";
import { useRecommendationLifecycle } from "@/modules/recommendations/recommendation-lifecycle";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { formatNumber, relativeTime } from "@/shared/lib/format";

type LifecycleFilter = "ACTIVE" | RecommendationLifecycleState | "ALL";

const filters: Array<{ value: LifecycleFilter; label: string }> = [
  { value: "ACTIVE", label: "Active" },
  { value: "OPEN", label: "Open" },
  { value: "REVIEWED", label: "Reviewed" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "DISMISSED", label: "Dismissed" },
  { value: "ALL", label: "All" },
];

export function RecommendationsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const activeStoreIdRef = useRef(storeId);
  activeStoreIdRef.current = storeId;
  const [filter, setFilter] = useState<LifecycleFilter>("ACTIVE");
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);
  const snapshot = useApiResource(
    storeId ? `recommendations:${storeId}` : null,
    ({ fresh }) => getIntelligenceSnapshot(storeId!, { fresh }),
  );
  const recommendations = useMemo(
    () => snapshot.data?.recommendations ?? [],
    [snapshot.data?.recommendations],
  );
  const lifecycle = useRecommendationLifecycle(storeId, recommendations);

  useEffect(() => {
    setLifecycleError(null);
  }, [storeId]);

  const counts = useMemo(() => {
    const next: Record<RecommendationLifecycleState, number> = { OPEN: 0, REVIEWED: 0, RESOLVED: 0, DISMISSED: 0 };
    for (const recommendation of recommendations) next[lifecycle.getState(recommendation)] += 1;
    return next;
  }, [lifecycle, recommendations]);

  const visibleRecommendations = useMemo(() => recommendations.filter((recommendation) => {
    const state = lifecycle.getState(recommendation);
    if (filter === "ALL") return true;
    if (filter === "ACTIVE") return state === "OPEN" || state === "REVIEWED";
    return state === filter;
  }), [filter, lifecycle, recommendations]);

  if (!store) return null;

  const access = snapshot.data?.recommendationAccess;
  const limited = Boolean(access && access.totalComputed > access.returned);
  const activeCount = counts.OPEN + counts.REVIEWED;
  const highPriority = recommendations.filter((item) => item.severity === "HIGH" || item.severity === "CRITICAL").length;

  async function changeLifecycle(
    recommendation: IntelligenceRecommendation,
    next: RecommendationLifecycleState,
  ) {
    const mutationStoreId = storeId;
    if (!mutationStoreId) return;

    setLifecycleError(null);
    try {
      await lifecycle.setState(recommendation, next);
    } catch (error) {
      if (activeStoreIdRef.current !== mutationStoreId) return;
      setLifecycleError(errorMessage(error, "Decision workflow state could not be saved."));
      await snapshot.reload();
    }
  }

  return (
    <div className="feature-page v1-recommendations-page">
      <PageHeader
        eyebrow="Intelligence"
        title="Decisions"
        description="A merchant-controlled inbox of deterministic findings: what changed, why it matters, how confident Stride is, and what to do next."
        actions={<>
          <Link className="secondary-button" href="/app/settings/data-quality">Data quality</Link>
          <button className="secondary-button" type="button" onClick={() => void snapshot.reload()}>Refresh evidence</button>
        </>}
      />

      <IntelligenceNav />

      {snapshot.loading && !snapshot.data ? <StatePanel eyebrow="DECISIONS" title="Evaluating current evidence…" /> : null}
      {snapshot.error ? <StatePanel tone="error" title="Decisions could not be loaded." description={snapshot.error} action={<button className="secondary-button" onClick={() => void snapshot.reload()}>Retry</button>} /> : null}
      {lifecycleError ? <StatePanel tone="error" title="Workflow state could not be saved." description={lifecycleError} action={<button className="secondary-button" type="button" onClick={() => setLifecycleError(null)}>Dismiss</button>} /> : null}
      {limited && access ? <StatePanel eyebrow="ESSENTIALS" title={`Showing the top ${access.returned} of ${access.totalComputed} current findings.`} description="The feed remains prioritized by impact, confidence and urgency. Upgrade limits change depth, not the meaning of a decision." /> : null}

      {snapshot.data ? (
        <>
          <section className="stride-v2-decision-summary">
            <div><span>Active findings</span><strong>{formatNumber(activeCount)}</strong><small>{formatNumber(counts.OPEN)} open · {formatNumber(counts.REVIEWED)} reviewed</small></div>
            <div><span>High priority</span><strong>{formatNumber(highPriority)}</strong><small>High / critical current findings</small></div>
            <div><span>Mapping coverage</span><strong>{percent(snapshot.data.evidence.mappingCoverage)}</strong><small>Exact Product × Ads evidence</small></div>
            <div><span>Cost coverage</span><strong>{percent(snapshot.data.evidence.costCoverage)}</strong><small>Available unit-cost coverage</small></div>
          </section>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div>
                <span>Evaluated {relativeTime(snapshot.data.evaluatedAt)} · {snapshot.data.windows.decision.from} → {snapshot.data.windows.decision.to}</span>
                <h2>{formatNumber(recommendations.length)} current findings</h2>
              </div>
              <StatusBadge status={`${activeCount} ACTIVE`} tone={activeCount ? "info" : "good"} />
            </div>

            {recommendations.length ? (
              <>
                <div className="inventory-filter-row" aria-label="Decision status filters">
                  {filters.map((item) => {
                    const count = item.value === "ALL"
                      ? recommendations.length
                      : item.value === "ACTIVE"
                        ? activeCount
                        : counts[item.value];
                    return (
                      <button
                        key={item.value}
                        className={filter === item.value ? "filter-chip active" : "filter-chip"}
                        type="button"
                        onClick={() => setFilter(item.value)}
                      >
                        {item.label} · {count}
                      </button>
                    );
                  })}
                </div>

                {visibleRecommendations.length ? (
                  <div className="stride-v2-decision-list p-3">
                    {visibleRecommendations.map((recommendation) => (
                      <RecommendationCard
                        key={recommendation.occurrenceKey ?? `${recommendation.ruleId}:${recommendation.entityId ?? recommendation.externalEntityId ?? recommendation.title}:${recommendation.observationStart}:${recommendation.observationEnd}`}
                        recommendation={recommendation}
                        lifecycleState={lifecycle.getState(recommendation)}
                        lifecyclePending={lifecycle.isPending(recommendation)}
                        onLifecycleChange={(next) => changeLifecycle(recommendation, next)}
                      />
                    ))}
                  </div>
                ) : <StatePanel title={`No ${filter.toLowerCase()} decisions.`} description="Change the workflow filter to review another state." />}
              </>
            ) : (
              <StatePanel title="Nothing needs action in the current evidence window." description="No deterministic rule crossed its current threshold. Data Quality remains the place to inspect missing or weak evidence." action={<Link className="secondary-button" href="/app/settings/data-quality">Open Data Quality</Link>} />
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

function percent(value: number) {
  return `${(value * 100).toFixed(0)}%`;
}
