"use client";

import { useEffect, useSyncExternalStore } from "react";
import { api } from "@/shared/lib/api";

/* Whether a store is a Shopify development store. Demo data is only offered on those. Asked once per store from the server (cached there too); while it is loading,
   or if it cannot be read, the store counts as a real store, so demo stays hidden. */
const answers = new Map<string, boolean>();
const asked = new Set<string>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

function ask(storeId: string) {
  if (asked.has(storeId)) return;
  asked.add(storeId);
  api<{ isDevelopmentStore?: boolean }>(`/v1/stores/${storeId}/integrations/shopify/development-store`)
    .then((r) => { answers.set(storeId, r.isDevelopmentStore === true); }, () => { answers.set(storeId, false); })
    .finally(emit);
}

/** True only once the server has said this store is a development store. */
export function useDemoAllowed(storeId: string | null | undefined): boolean {
  useEffect(() => { if (storeId) ask(storeId); }, [storeId]);
  return useSyncExternalStore(subscribe, () => (storeId ? answers.get(storeId) === true : false), () => false);
}

/** Whether the server has answered that yet. */
export function useDemoAnswered(storeId: string | null | undefined): boolean {
  return useSyncExternalStore(subscribe, () => (storeId ? answers.has(storeId) : true), () => false);
}
