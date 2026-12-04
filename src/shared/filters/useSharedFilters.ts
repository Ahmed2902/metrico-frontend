"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { applySharedFilters, parseSharedFilters, type FilterPatch, type SharedFilters } from "./shared-filters";
import { timezoneLabel, validTimezone } from "../lib/store-time";

/** The one hook every screen uses to read and change the shared filters. */
export function useSharedFilters(): {
  filters: SharedFilters;
  timeZone: string;
  timeZoneLabel: string;
  storeCurrency: string;
  setFilters(patch: FilterPatch): void;
} {
  const { store } = useSession();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const timeZone = validTimezone(store?.ianaTimezone);
  const storeCurrency = store?.currencyCode ?? "USD";
  const key = params.toString();
  const filters = useMemo(() => parseSharedFilters(new URLSearchParams(key), timeZone), [key, timeZone]);
  const setFilters = useCallback((patch: FilterPatch) => {
    const next = applySharedFilters(new URLSearchParams(key), patch).toString();
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [key, pathname, router]);
  return { filters, timeZone, timeZoneLabel: timezoneLabel(timeZone), storeCurrency, setFilters };
}
