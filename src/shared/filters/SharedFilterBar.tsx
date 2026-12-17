"use client";

import "@/shared/design-system/tokens.css";
import "@/shared/design-system/design-system.css";
import { SavedViewsMenu } from "@/modules/saved-views/SavedViewsMenu";
import { DateRangeControl } from "./DateRangeControl";

/** The date control at the top of pages that read the shared filters: Today, Yesterday and Last 7 days, and a pill with the range and the comparison. Store currency only; the time zone is in the pill's tooltip. */
export function SharedFilterBar() {
  return (
    <div className="mx-shared-filters mx-shared-filters-compact" data-testid="shared-filters">
      <SavedViewsMenu />
      <DateRangeControl />
    </div>
  );
}
