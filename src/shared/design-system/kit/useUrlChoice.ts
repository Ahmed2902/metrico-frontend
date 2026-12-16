"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/** A choice that lives in the URL (?tab=cash), so a link reopens the same one. An unknown value in the URL falls back to the default. */
export function useUrlChoice(param: string, allowed: readonly string[], fallback: string): [string, (next: string) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get(param);
  const value = raw !== null && allowed.includes(raw) ? raw : fallback;
  const set = useCallback((next: string) => {
    const query = new URLSearchParams(params.toString());
    query.set(param, next);
    router.replace(`${pathname}?${query.toString()}`, { scroll: false });
  }, [params, param, pathname, router]);
  return [value, set];
}
