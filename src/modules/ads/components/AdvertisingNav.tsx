"use client";

import { useSearchParams } from "next/navigation";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "./AdvertisingProviderScope";

/**
 * WorkspaceSectionNav owns Marketing route navigation. This component now owns only provider
 * scope so paid-media screens have one navigation plane instead of duplicated route bars.
 * The wrapper is a styling ownership marker; it renders as `display: contents` in Marketing V2.
 */
export function AdvertisingNav() {
  const searchParams = useSearchParams();
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  return <div className="marketing-scope-owner"><AdvertisingProviderScope provider={provider} /></div>;
}
