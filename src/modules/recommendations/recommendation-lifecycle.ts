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

function scopedLifecycleKey(storeId: string | null, occurrenceKey: string) {
  return `${storeId ?? "NO_STORE"}\u0000${occurrenceKey}`;
}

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

  // Never let optimistic state from one Store bleed into another Store that happens to produce the
  // same recommendation occurrence key. The scoped key already prevents a transient cross-store
  // render; pruning keeps the in-memory state bounded after Store switches.
  useEffect(() => {
    if (!storeId) {
      setOverrides({});
      setPending({});
      return;
    }

    const prefix = `${storeId}\u0000`;
    setOverrides((current) => {
      const entries = Object.entries(current).filter(([key]) => key.startsWith(prefix));
      if (entries.length === Object.keys(current).length) return current;
      return Object.fromEntries(entries);
    });
    setPending((current) => {
      const entries = Object.entries(current).filter(([key]) => key.startsWith(prefix));
      if (entries.length === Object.keys(current).length) return current;
      return Object.fromEntries(entries);
    });
  }, [storeId]);

  // An optimistic override is temporary. Once a fresh snapshot either advances the authoritative
  // lifecycle timestamp or catches up to the optimistic state, discard the override and trust the
  // server again. This also recovers correctly when a PATCH commits but its response is lost.
  useEffect(() => {
    if (!storeId) return;

    setOverrides((current) => {
      let next: Record<string, LifecycleOverride> | null = null;

      for (const recommendation of recommendations) {
        const occurrenceKey = recommendationOccurrenceKey(recommendation);
        const key = scopedLifecycleKey(storeId, occurrenceKey);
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
  }, [recommendations, storeId]);

  return useMemo(() => ({
    getState(recommendation: IntelligenceRecommendation): RecommendationLifecycleState {
      const occurrenceKey = recommendationOccurrenceKey(recommendation);
      const key = scopedLifecycleKey(storeId, occurrenceKey);
      return overrides[key]?.state ?? recommendation.lifecycleState ?? "OPEN";
    },
    isPending(recommendation: IntelligenceRecommendation) {
      const occurrenceKey = recommendationOccurrenceKey(recommendation);
      return Boolean(pending[scopedLifecycleKey(storeId, occurrenceKey)]);
    },
    async setState(recommendation: IntelligenceRecommendation, next: RecommendationLifecycleState) {
      if (!storeId) return;

      const occurrenceKey = recommendationOccurrenceKey(recommendation);
      const key = scopedLifecycleKey(storeId, occurrenceKey);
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
        const saved = await updateRecommendationLifecycle(storeId, occurrenceKey, next);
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
