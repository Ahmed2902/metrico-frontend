"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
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
      // A Store switch invalidates this mutation's UI side effects. In particular, never let a
      // failed request from Store A trigger Store A's captured reload after Store B is active;
      // that stale reload would compete with B's in-flight snapshot request.
      if (activeStoreIdRef.current !== mutationStoreId) return;

      setLifecycleError(errorMessage(error, "Recommendation workflow state could not be saved."));
      // The write may have committed even if its response was lost. Refreshing makes the backend
      // authoritative again, and the lifecycle hook clears any stale optimistic override.
      await snapshot.reload();
    }
  }

  return (
    <div className="feature-page v1-recommendations-page">
      <PageHeader
        eyebrow="Intelligence · recommendations"
        title="Recommendations"
        description="Recommendations are calculated from deterministic rules and historical evidence. Workflow state is saved to the store and Stride never changes ad budgets or delivery automatically."
        actions={<><Link className="secondary-button" href="/app/intelligence">Decision feed</Link><button className="secondary-button" type="button" onClick={() => void snapshot.reload()}>Refresh evidence</button></>}
      />

      <section className="v1-recommendation-principles">
        <div><span>Source</span><strong>Versioned deterministic rules</strong><small>No AI or ML model is used for V1 recommendations.</small></div>
        <div><span>Evidence</span><strong>Current + comparison periods</strong><small>Observed deltas, mapping, economics and quality determine confidence.</small></div>
        <div><span>Workflow</span><strong>Review · resolve · dismiss</strong><small>Persisted per store and recommendation occurrence across sessions.</small></div>
        <div><span>Ad changes</span><strong>No automatic budget changes</strong><small>Recommendations remain merchant-controlled and advisory.</small></div>
      </section>

      {snapshot.loading ? <StatePanel eyebrow="RECOMMENDATIONS" title="Evaluating current evidence…" /> : null}
      {snapshot.error ? <StatePanel tone="error" title="Recommendations could not be loaded." description={snapshot.error} action={<button className="secondary-button" onClick={() => void snapshot.reload()}>Retry</button>} /> : null}
      {lifecycleError ? <StatePanel tone="error" title="Workflow state could not be saved." description={lifecycleError} action={<button className="secondary-button" type="button" onClick={() => setLifecycleError(null)}>Dismiss</button>} /> : null}
      {limited && access ? <StatePanel eyebrow="ESSENTIALS" title={`Showing the top ${access.returned} of ${access.totalComputed} current recommendations.`} description="Essentials prioritizes the 10 highest-value findings. Pro expands the current recommendation feed to 50 findings and adds deeper journey and attribution investigation." /> : null}

      {snapshot.data ? (
        <section className="v1-data-surface">
          <div className="v1-data-toolbar">
            <div>
              <span>Computed {relativeTime(snapshot.data.evaluatedAt)}</span>
              <h2>{formatNumber(recommendations.length)} current recommendations</h2>
            </div>
            <StatusBadge status={`${counts.OPEN + counts.REVIEWED} ACTIVE`} tone="info" />
          </div>

          {recommendations.length ? (
            <>
              <div className="flex flex-wrap gap-2 border-b border-[var(--ws-border)] p-4" aria-label="Recommendation status filters">
                {filters.map((item) => {
                  const count = item.value === "ALL" ? recommendations.length : item.value === "ACTIVE" ? counts.OPEN + counts.REVIEWED : counts[item.value];
                  return <button key={item.value} className={filter === item.value ? "primary-button" : "secondary-button"} type="button" onClick={() => setFilter(item.value)}>{item.label} · {count}</button>;
                })}
              </div>
              {visibleRecommendations.length ? (
                <div className="grid gap-4 p-4">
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
              ) : <StatePanel title={`No ${filter.toLowerCase()} recommendations.`} description="Change the status filter to review other recommendation states." />}
            </>
          ) : (
            <StatePanel title="No recommendation rules fired in the current evidence window." description="Check Data Quality if you expected findings but the available evidence is limited." action={<Link className="secondary-button" href="/app/settings/data-quality">Open Data Quality</Link>} />
          )}
        </section>
      ) : null}
    </div>
  );
}
