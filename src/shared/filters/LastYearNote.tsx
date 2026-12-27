"use client";

import { useSharedFilters } from "./useSharedFilters";

/* The server compares with the period just before, and with no other. Where a page's changes come from it, they are left out when "Same period last year" is chosen, and this says so:
   a change against last month must not stand under a "vs last year" date. */
export function LastYearNote() {
  const { filters } = useSharedFilters();
  return filters.compare === "year" ? <p className="mx-note" role="status" style={{ margin: 0 }} data-testid="last-year-note">Changes against last year are not available here yet. Choose &quot;Previous period&quot; under Compare to in the dates to see changes.</p> : null;
}
