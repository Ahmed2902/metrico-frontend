"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { updateRecommendationLifecycle } from "@/modules/intelligence/intelligence.api";
import type {
  IntelligenceRecommendation,
  RecommendationLifecycleState,
} from "@/modules/intelligence/intelligence.types";
import { clearApiResourceCache } from "@/shared/lib/api-resource-cache";

export type { RecommendationLifecycleState } from "@/modules/intelligence/intelligence.types";

type LifecycleOverride = {
  state: RecommendationLifecycleState;
  baseUpdatedAt: string | null;
  confirmedUpdatedAt: string | null;
};

function scopedLifecycleKey(storeId: string | null, occurrenceKey: string) {
  return `${storeId ?? "NO_STORE"}\u0000${occurrenceKey}`;
}

function timestampMillis(value: string | null) {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function timestampAtLeast(value: string | null, floor: string | null) {
  if (!value || !floor) return false;
  const valueMillis = timestampMillis(value);
  const floorMillis = timestampMillis(floor);
  if (valueMillis !== null && floorMillis !== null) return valueMillis >= floorMillis;
  return value === floor;
}

function timestampAdvanced(value: string | null, baseline: string | null) {
  if (!value) return false;
  if (!baseline) return true;
  const valueMillis = timestampMillis(value);
  const baselineMillis = timestampMillis(baseline);
  if (valueMillis !== null && baselineMillis !== null) return valueMillis > baselineMillis;
  return value !== baseline;
}

// Backend-issued unified occurrence keys are public scoped mutation handles. They intentionally
// encode backend-owned scope/version details and must stay completely opaque to the client.
export function recommendationOccurrenceKey(recommendation: IntelligenceRecommendation) {
  return recommendation.occurrenceKey;
}

export function useRecommendationLifecycle(
  storeId: string | null,
  recommendations: IntelligenceRecommendation[],
) {
  const [overrides, setOverrides] = useState<Record<string, LifecycleOverride>>({});
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const activeStoreIdRef = useRef(storeId);
  const mutationSequenceRef = useRef(0);
  const latestMutationByKeyRef = useRef<Record<string, number>>({});
  activeStoreIdRef.current = storeId;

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

  // An optimistic override is temporary, but only an authoritative snapshot that is known to be
  // current enough may replace it. A successful PATCH response establishes a timestamp floor:
  // even a snapshot with the same lifecycle state must reach that exact write (or a newer one)
  // before the override is removed. This prevents an older same-state snapshot from exposing an
  // intermediate stale snapshot afterwards. For an unconfirmed write, a matching state or a
  // timestamp that advanced beyond the baseline is sufficient because the response may have been
  // lost after the backend committed it. While a mutation is in flight, snapshots never reconcile
  // that occurrence at all.
  useEffect(() => {
    if (!storeId) return;

    setOverrides((current) => {
      let next: Record<string, LifecycleOverride> | null = null;

      for (const recommendation of recommendations) {
        const occurrenceKey = recommendationOccurrenceKey(recommendation);
        const key = scopedLifecycleKey(storeId, occurrenceKey);
        const override = current[key];
        if (!override || pending[key]) continue;

        const authoritativeUpdatedAt = recommendation.lifecycleUpdatedAt ?? null;
        const authoritativeState = recommendation.lifecycleState ?? "OPEN";
        const mayReconcile = override.confirmedUpdatedAt
          ? timestampAtLeast(authoritativeUpdatedAt, override.confirmedUpdatedAt)
          : (
              authoritativeState === override.state
              || timestampAdvanced(authoritativeUpdatedAt, override.baseUpdatedAt)
            );

        if (mayReconcile) {
          next ??= { ...current };
          delete next[key];
        }
      }

      return next ?? current;
    });
  }, [pending, recommendations, storeId]);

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

      const mutationStoreId = storeId;
      const occurrenceKey = recommendationOccurrenceKey(recommendation);
      const key = scopedLifecycleKey(mutationStoreId, occurrenceKey);
      const mutationToken = ++mutationSequenceRef.current;
      latestMutationByKeyRef.current[key] = mutationToken;
      const isCurrentMutation = () => (
        activeStoreIdRef.current === mutationStoreId
        && latestMutationByKeyRef.current[key] === mutationToken
      );
      const previousOverride = overrides[key];
      const previous = previousOverride?.state ?? recommendation.lifecycleState ?? "OPEN";
      const previousConfirmedUpdatedAt = previousOverride?.confirmedUpdatedAt ?? null;
      const baseUpdatedAt =
        previousConfirmedUpdatedAt
        ?? previousOverride?.baseUpdatedAt
        ?? recommendation.lifecycleUpdatedAt
        ?? null;

      setOverrides((current) => ({
        ...current,
        [key]: {
          state: next,
          baseUpdatedAt,
          confirmedUpdatedAt: previousConfirmedUpdatedAt,
        },
      }));
      setPending((current) => ({ ...current, [key]: true }));
      try {
        const saved = await updateRecommendationLifecycle(mutationStoreId, occurrenceKey, next);
        if (!isCurrentMutation()) return;

        setOverrides((current) => ({
          ...current,
          [key]: {
            state: saved.state,
            baseUpdatedAt,
            confirmedUpdatedAt: saved.updatedAt,
          },
        }));

        // Lifecycle is a mutation boundary for every decision surface. The backend invalidates its
        // own decision caches; clear the matching frontend read cache epoch as well so a later Home
        // or Decisions mount cannot reuse a pre-mutation response.
        clearApiResourceCache();
      } catch (error) {
        // A superseded request is no longer authoritative for either UI state or error handling.
        // This matters when a merchant leaves Store A, returns, and starts a newer write before
        // the original request completes.
        if (!isCurrentMutation()) return;

        setOverrides((current) => ({
          ...current,
          [key]: {
            state: previous,
            baseUpdatedAt,
            confirmedUpdatedAt: previousConfirmedUpdatedAt,
          },
        }));
        throw error;
      } finally {
        // An older request must never clear the pending flag belonging to a newer mutation.
        if (latestMutationByKeyRef.current[key] === mutationToken) {
          setPending((current) => {
            const nextPending = { ...current };
            delete nextPending[key];
            return nextPending;
          });
        }
      }
    },
  }), [overrides, pending, storeId]);
}
