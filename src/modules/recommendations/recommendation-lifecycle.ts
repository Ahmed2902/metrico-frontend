"use client";

import { useEffect, useMemo, useState } from "react";
import type { IntelligenceRecommendation } from "@/modules/intelligence/intelligence.types";

export type RecommendationLifecycleState = "OPEN" | "REVIEWED" | "DISMISSED" | "RESOLVED";

type StoredLifecycle = {
  version: 1;
  states: Record<string, Exclude<RecommendationLifecycleState, "OPEN">>;
};

function storageKey(storeId: string) {
  return `stride:recommendation-lifecycle:v1:${storeId}`;
}

export function recommendationOccurrenceKey(recommendation: IntelligenceRecommendation) {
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

function readStored(storeId: string): StoredLifecycle["states"] {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(storageKey(storeId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<StoredLifecycle>;
    return parsed.version === 1 && parsed.states && typeof parsed.states === "object" ? parsed.states : {};
  } catch {
    return {};
  }
}

export function useRecommendationLifecycle(storeId: string | null) {
  const [loadedStoreId, setLoadedStoreId] = useState<string | null>(null);
  const [states, setStates] = useState<StoredLifecycle["states"]>({});

  useEffect(() => {
    if (!storeId) {
      setLoadedStoreId(null);
      setStates({});
      return;
    }
    setStates(readStored(storeId));
    setLoadedStoreId(storeId);
  }, [storeId]);

  const effectiveStates = loadedStoreId === storeId ? states : {};

  return useMemo(() => ({
    getState(recommendation: IntelligenceRecommendation): RecommendationLifecycleState {
      return effectiveStates[recommendationOccurrenceKey(recommendation)] ?? "OPEN";
    },
    setState(recommendation: IntelligenceRecommendation, next: RecommendationLifecycleState) {
      if (!storeId) return;
      const key = recommendationOccurrenceKey(recommendation);
      setStates((current) => {
        const base = loadedStoreId === storeId ? current : readStored(storeId);
        const nextStates = { ...base };
        if (next === "OPEN") delete nextStates[key];
        else nextStates[key] = next;
        window.localStorage.setItem(storageKey(storeId), JSON.stringify({ version: 1, states: nextStates } satisfies StoredLifecycle));
        return nextStates;
      });
      setLoadedStoreId(storeId);
    },
    clearAll() {
      if (!storeId) return;
      window.localStorage.removeItem(storageKey(storeId));
      setStates({});
      setLoadedStoreId(storeId);
    },
  }), [effectiveStates, loadedStoreId, storeId]);
}
