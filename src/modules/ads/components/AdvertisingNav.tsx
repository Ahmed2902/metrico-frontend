"use client";

import { useSearchParams } from "next/navigation";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "./AdvertisingProviderScope";

/**
 * WorkspaceSectionNav owns Marketing route navigation. This component now owns only provider
 * scope so paid-media screens have one navigation plane instead of duplicated route bars.
 */
export function AdvertisingNav() {
  const searchParams = useSearchParams();
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  return <AdvertisingProviderScope provider={provider} />;
}
