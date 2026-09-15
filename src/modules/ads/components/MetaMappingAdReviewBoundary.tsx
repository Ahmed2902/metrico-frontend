"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { MetaMappingAdReviewScreen } from "./MetaMappingAdReviewScreen";

/**
 * Mapping mutations can outlive a store switch. Keying the editor by the
 * current store + ad identity gives each store its own hook/request-version
 * refs, so a late completion from Store A cannot invalidate Store B's reads.
 */
export function MetaMappingAdReviewBoundary({ adId }: { adId: string }) {
  const { store } = useSession();
  const identity = `${store?.id ?? "no-store"}:${adId}`;

  return <MetaMappingAdReviewScreen key={identity} adId={adId} />;
}
