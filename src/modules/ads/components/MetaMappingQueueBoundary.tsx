"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { MetaMappingQueueScreen } from "./MetaMappingQueueScreen";

/**
 * Queue pagination/search/filter are store-local UI state. Remount the queue
 * when the active store changes so a merchant never carries Store A's page or
 * filters into Store B.
 */
export function MetaMappingQueueBoundary() {
  const { store } = useSession();

  return <MetaMappingQueueScreen key={store?.id ?? "no-store"} />;
}
