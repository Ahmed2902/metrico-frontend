"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "./AdvertisingProviderScope";

/**
 * WorkspaceSectionNav owns Marketing route navigation. AdvertisingNav supplies the provider
 * scope for hierarchy/detail screens. The Marketing overview renders its own scope beside its
 * account/currency controls, so returning another copy there would create a duplicate plane.
 */
export function AdvertisingNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (pathname === "/app/ads") return null;

  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  return <AdvertisingProviderScope provider={provider} />;
}
