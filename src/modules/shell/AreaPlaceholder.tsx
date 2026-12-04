"use client";

import { Card, DsPageHeader, EmptyState } from "@/shared/design-system/Components";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";

/** Area frame for screens built later in project 01 (AHM-155 onward). Reads the shared filters so the contract is exercised end to end. */
export function AreaPlaceholder({ title, description }: { title: string; description: string }) {
  const { filters, timeZoneLabel } = useSharedFilters();
  return (
    <div className="mx-page" data-testid={`area-${title.toLowerCase()}`}>
      <DsPageHeader title={title} description={description} preview />
      <Card title="Selected filters">
        <dl className="mx-filter-readout" data-testid="filter-readout">
          <div><dt>Period</dt><dd data-testid="readout-period">{filters.from} to {filters.to}</dd></div>
          <div><dt>Compare</dt><dd data-testid="readout-compare">{filters.compare}</dd></div>
          <div><dt>Currency</dt><dd data-testid="readout-currency">{filters.currency ?? "Store currency"}</dd></div>
          <div><dt>Timezone</dt><dd>{timeZoneLabel}</dd></div>
        </dl>
      </Card>
      <div style={{ marginBlockStart: "var(--mx-space-4)" }}>
        <EmptyState title={`${title} is coming next`} description="This screen is built on demo data in the next steps of project 01." />
      </div>
    </div>
  );
}
