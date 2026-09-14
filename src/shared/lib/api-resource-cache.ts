type CompletedResource<T> = {
  data: T;
  updatedAt: number;
};

export type CompletedResourceSnapshot<T> = {
  data: T;
  stale: boolean;
};

const MAX_SHARED_IN_FLIGHT = 200;
const MAX_COMPLETED_RESOURCES = 250;
const RESOURCE_STALE_TIME_MS = 30_000;
const RESOURCE_CACHE_TIME_MS = 5 * 60_000;
const sharedInFlight = new Map<string, Promise<unknown>>();
const completedResources = new Map<string, CompletedResource<unknown>>();
let cacheEpoch = 0;

export function apiResourceCacheEpoch() {
  return cacheEpoch;
}

export function loadSharedApiResource<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const existing = sharedInFlight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  // Request coalescing is an optimization only. If a pathological number of
  // distinct resource keys are already active, avoid retaining an unbounded map.
  if (sharedInFlight.size >= MAX_SHARED_IN_FLIGHT) return loader();

  const request = loader().finally(() => {
    if (sharedInFlight.get(key) === request) sharedInFlight.delete(key);
  });
  sharedInFlight.set(key, request);
  return request;
}

export function peekApiResource<T>(key: string): CompletedResourceSnapshot<T> | null {
  const entry = completedResources.get(key) as CompletedResource<T> | undefined;
  if (!entry) return null;

  const ageMs = Date.now() - entry.updatedAt;
  if (ageMs > RESOURCE_CACHE_TIME_MS) return null;
  return {
    data: entry.data,
    stale: ageMs > RESOURCE_STALE_TIME_MS,
  };
}

export function readApiResource<T>(key: string): CompletedResourceSnapshot<T> | null {
  const snapshot = peekApiResource<T>(key);
  const entry = completedResources.get(key);
  if (!snapshot) {
    if (entry && Date.now() - entry.updatedAt > RESOURCE_CACHE_TIME_MS) {
      completedResources.delete(key);
    }
    return null;
  }

  // Refresh insertion order so the bounded cache behaves as a simple LRU.
  if (entry) {
    completedResources.delete(key);
    completedResources.set(key, entry);
  }
  return snapshot;
}

export function writeApiResource<T>(key: string, data: T) {
  completedResources.delete(key);
  completedResources.set(key, { data, updatedAt: Date.now() });

  while (completedResources.size > MAX_COMPLETED_RESOURCES) {
    const oldestKey = completedResources.keys().next().value as string | undefined;
    if (!oldestKey) break;
    completedResources.delete(oldestKey);
  }
}

/**
 * Invalidate all read state and advance the generation. Advancing the generation
 * ensures requests that started before a mutation/auth boundary cannot repopulate
 * this cache when their older response eventually arrives. Clearing in-flight
 * coalescing also prevents a new authenticated session from adopting a promise
 * created by the previous session for the same logical resource key.
 */
export function clearApiResourceCache() {
  cacheEpoch += 1;
  completedResources.clear();
  sharedInFlight.clear();
}
