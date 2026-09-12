type CompletedResource<T> = {
  data: T;
  updatedAt: number;
};

export type CompletedResourceSnapshot<T> = {
  data: T;
  stale: boolean;
};

const MAX_COMPLETED_RESOURCES = 250;
const RESOURCE_STALE_TIME_MS = 30_000;
const RESOURCE_CACHE_TIME_MS = 5 * 60_000;
const completedResources = new Map<string, CompletedResource<unknown>>();
let cacheEpoch = 0;

export function apiResourceCacheEpoch() {
  return cacheEpoch;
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
 * Invalidate all completed reads and advance the generation. Advancing the
 * generation ensures requests that started before a mutation/auth boundary
 * cannot repopulate this cache when their older response eventually arrives.
 */
export function clearApiResourceCache() {
  cacheEpoch += 1;
  completedResources.clear();
}
