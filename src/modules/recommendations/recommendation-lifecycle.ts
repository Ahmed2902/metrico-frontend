"use client";

import { useEffect, useMemo, useState } from "react";
import { updateRecommendationLifecycle } from "@/modules/intelligence/intelligence.api";
import type {
  IntelligenceRecommendation,
  RecommendationLifecycleState,
} from "@/modules/intelligence/intelligence.types";

export type { RecommendationLifecycleState } from "@/modules/intelligence/intelligence.types";

type LifecycleOverride = {
  state: RecommendationLifecycleState;
  baseUpdatedAt: string | null;
};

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

export function useRecommendationLifecycle(
  storeId: string | null,
  recommendations: IntelligenceRecommendation[],
) {
  const [overrides, setOverrides] = useState<Record<string, LifecycleOverride>>({});
  const [pending, setPending] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setOverrides((current) => {
      let next: Record<string, LifecycleOverride> | null = null;

      for (const recommendation of recommendations) {
        const key = recommendationOccurrenceKey(recommendation);
        const override = current[key];
        if (!override) continue;

        const authoritativeUpdatedAt = recommendation.lifecycleUpdatedAt ?? null;
        const authoritativeState = recommendation.lifecycleState ?? "OPEN";
        const authoritativeSnapshotAdvanced =
          authoritativeUpdatedAt !== override.baseUpdatedAt;
        const authoritativeSnapshotCaughtUp =
          authoritativeState === override.state;

        if (authoritativeSnapshotAdvanced || authoritativeSnapshotCaughtUp) {
          next ??= { ...current };
          delete next[key];
        }
      }

      return next ?? current;
    });
  }, [recommendations]);

  return useMemo(() => ({
    getState(recommendation: IntelligenceRecommendation): RecommendationLifecycleState {
      const key = recommendationOccurrenceKey(recommendation);
      return overrides[key]?.state ?? recommendation.lifecycleState ?? "OPEN";
    },
    isPending(recommendation: IntelligenceRecommendation) {
      return Boolean(pending[recommendationOccurrenceKey(recommendation)]);
    },
    async setState(recommendation: IntelligenceRecommendation, next: RecommendationLifecycleState) {
      if (!storeId) return;
      const key = recommendationOccurrenceKey(recommendation);
      const previousOverride = overrides[key];
      const previous = previousOverride?.state ?? recommendation.lifecycleState ?? "OPEN";
      const baseUpdatedAt =
        previousOverride?.baseUpdatedAt ?? recommendation.lifecycleUpdatedAt ?? null;

      setOverrides((current) => ({
        ...current,
        [key]: { state: next, baseUpdatedAt },
      }));
      setPending((current) => ({ ...current, [key]: true }));
      try {
        const saved = await updateRecommendationLifecycle(storeId, key, next);
        setOverrides((current) => ({
          ...current,
          [key]: { state: saved.state, baseUpdatedAt },
        }));
      } catch (error) {
        setOverrides((current) => ({
          ...current,
          [key]: { state: previous, baseUpdatedAt },
        }));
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
