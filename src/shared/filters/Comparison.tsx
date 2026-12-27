"use client";

import type { ReactNode } from "react";
import { ComparedTo, ComparisonShown, LAST_YEAR } from "@/shared/design-system/kit/comparison";
import { comparesWith } from "./compare";
import type { ComparePeriod } from "./shared-filters";
import { useSharedFilters } from "./useSharedFilters";

/* The Compare filter has three choices: the period just before, the same dates last year, or none. A change must never stand under dates it was not worked out against, so for last year it
   shows only when the server says it compared with exactly those dates. */
export type ComparedAnswer = { /** The dates the server compared with; null when it did not. */ comparedWith?: { from: string; to: string } | null; /** Its reason when it could not. */ comparisonNote?: string | null };
const NOT_HERE = "Changes against last year are not available here yet. Choose \"Previous period\" under Compare to in the dates to see changes.";
/** Whether changes may be shown for an answer, and what to say when last year was asked for and there is nothing to show. */
export function useComparison(answer?: ComparedAnswer | null): { on: boolean; note: string | null; compare: ComparePeriod } {
  const { filters } = useSharedFilters();
  const on = comparesWith(filters.compare, filters.comparison, answer?.comparedWith);
  return { on, note: on || filters.compare !== "year" ? null : answer?.comparisonNote ?? NOT_HERE, compare: filters.compare };
}
export const ComparisonNote = ({ text }: { text: string | null }) => (text ? <p className="mx-note" role="status" style={{ margin: 0 }} data-testid="last-year-note">{text}</p> : null);

/** For a page whose reads compare only with the period just before: with any other choice the changes are left out, and for last year it is said. */
export function PreviousPeriodOnly({ children, yearNote }: { children: ReactNode; /** Said instead when one part of the page can compare with last year. */ yearNote?: string }) {
  const { on, note } = useComparison({ comparisonNote: yearNote });
  return <ComparisonShown.Provider value={on}><ComparisonNote text={note} />{children}</ComparisonShown.Provider>;
}

/** Around a page's figures that can be against last year, so their labels name the dates they are against. */
export function ComparedPage({ children }: { children: ReactNode }) {
  const { filters } = useSharedFilters();
  return <ComparedTo.Provider value={filters.compare === "year" ? LAST_YEAR : "the previous period"}>{children}</ComparedTo.Provider>;
}
