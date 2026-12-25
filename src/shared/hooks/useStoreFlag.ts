"use client";

import { useCallback } from "react";
import { useStoreResource } from "@/shared/hooks/useStoreResource";

/**
 * Reads one store rollout flag. Anything unreadable (loading, error, unknown key) is off, so a
 * flag-gated surface never appears until the server confirms it.
 */
export function useStoreFlag(key: string): boolean {
  return useStoreFlags()(key);
}

/** The same check for a list whose items each name their own flag. */
export function useStoreFlags(): (key: string) => boolean {
  const flags = useStoreResource<{ flags: Record<string, boolean> }>("/feature-flags").data?.flags;
  return useCallback((key: string) => flags?.[key] === true, [flags]);
}
