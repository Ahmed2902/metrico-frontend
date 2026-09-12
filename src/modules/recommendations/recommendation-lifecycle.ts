"use client";

import { useMemo, useState } from "react";
import { updateRecommendationLifecycle } from "@/modules/intelligence/intelligence.api";
import type {
  IntelligenceRecommendation,
  RecommendationLifecycleState,
} from "@/modules/intelligence/intelligence.types";

export type { RecommendationLifecycleState } from "@/modules/intelligence/intelligence.types";

export function recommendationOccurrenceKey(recommendation: IntelligenceRecommendation) {
  if (recommendation.occurrenceKey) return recommendation.occurrenceKey;
  const entity = recommendation.entityId ?? recommendation.externalEntityId ?? recommendation.title;
  return [
    recommendation.ruleId,
    recommendation.ruleVersion,
    recommendation.entityType,
    entity,
    recommendation.observationStart,
    recommendation.observationEnd,
  ].join(":");
}

export function useRecommendationLifecycle(storeId: string | null) {
  const [overrides, setOverrides] = useState<Record<string, RecommendationLifecycleState>>({});
  const [pending, setPending] = useState<Record<string, boolean>>({});

  return useMemo(() => ({
    getState(recommendation: IntelligenceRecommendation): RecommendationLifecycleState {
      const key = recommendationOccurrenceKey(recommendation);
      return overrides[key] ?? recommendation.lifecycleState ?? "OPEN";
    },
    isPending(recommendation: IntelligenceRecommendation) {
      return Boolean(pending[recommendationOccurrenceKey(recommendation)]);
    },
    async setState(recommendation: IntelligenceRecommendation, next: RecommendationLifecycleState) {
      if (!storeId) return;
      const key = recommendationOccurrenceKey(recommendation);
      const previous = overrides[key] ?? recommendation.lifecycleState ?? "OPEN";

      setOverrides((current) => ({ ...current, [key]: next }));
      setPending((current) => ({ ...current, [key]: true }));
      try {
        const saved = await updateRecommendationLifecycle(storeId, key, next);
        setOverrides((current) => ({ ...current, [key]: saved.state }));
      } catch (error) {
        setOverrides((current) => ({ ...current, [key]: previous }));
        throw error;
      } finally {
        setPending((current) => {
          const nextPending = { ...current };
          delete nextPending[key];
          return nextPending;
        });
      }
    },
  }), [overrides, pending, storeId]);
}
