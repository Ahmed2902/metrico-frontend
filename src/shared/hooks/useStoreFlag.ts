"use client";

import { useStoreResource } from "@/shared/hooks/useStoreResource";

/**
 * Reads one store rollout flag. Anything unreadable (loading, error, unknown key) is off, so a
 * flag-gated surface never appears until the server confirms it.
 */
export function useStoreFlag(key: string): boolean {
  const resource = useStoreResource<{ flags: Record<string, boolean> }>("/feature-flags");
  return resource.data?.flags?.[key] === true;
}
