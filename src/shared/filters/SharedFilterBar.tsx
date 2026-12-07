"use client";

import { useState } from "react";
import { FilterBar } from "@/shared/design-system/Components";
import "@/shared/design-system/tokens.css";
import "@/shared/design-system/design-system.css";
import { PRESET_DAYS, type ComparePeriod } from "./shared-filters";
import { useSharedFilters } from "./useSharedFilters";
import { formatStoreDate, storeToday } from "../lib/store-time";
import { SavedViewsMenu } from "@/modules/saved-views/SavedViewsMenu";

const CURRENCIES = ["EGP", "USD", "EUR", "GBP", "SAR", "AED"];

/** Date range, comparison period, currency display and the store-local timezone label. */
export function SharedFilterBar() {
  const { filters, setFilters, timeZone, timeZoneLabel, storeCurrency } = useSharedFilters();
  const [customOpen, setCustomOpen] = useState(filters.preset === null);
  const today = storeToday(timeZone);
  const currencies = Array.from(new Set([storeCurrency, ...CURRENCIES]));
  const selected = customOpen || filters.preset === null ? "custom" : String(filters.preset);

  return (
    <div className="mx-shared-filters" data-testid="shared-filters">
      <FilterBar label="Shared filters">
        <label className="mx-filter-field">
          <span>Period</span>
          <select
            aria-label="Period"
            value={selected}
            onChange={(event) => {
              if (event.target.value === "custom") { setCustomOpen(true); return; }
              setCustomOpen(false);
              setFilters({ preset: Number(event.target.value) as (typeof PRESET_DAYS)[number] });
            }}
          >
            {PRESET_DAYS.map((d) => <option key={d} value={d}>Last {d} days</option>)}
            <option value="custom">Custom range…</option>
          </select>
        </label>
        {selected === "custom" ? (
          <span className="mx-filter-field mx-filter-dates">
            <input type="date" aria-label="From date" value={filters.from} max={filters.to} onChange={(e) => e.target.value && setFilters({ range: { from: e.target.value, to: filters.to } })} />
            <input type="date" aria-label="To date" value={filters.to} min={filters.from} max={today} onChange={(e) => e.target.value && setFilters({ range: { from: filters.from, to: e.target.value } })} />
          </span>
        ) : null}
        <label className="mx-filter-field">
          <span>Compare to</span>
          <select aria-label="Compare to" value={filters.compare} onChange={(e) => setFilters({ compare: e.target.value as ComparePeriod })}>
            <option value="previous">Previous period</option>
            <option value="year">Same period last year</option>
            <option value="none">No comparison</option>
          </select>
        </label>
        <label className="mx-filter-field">
          <span>Currency</span>
          <select aria-label="Currency" value={filters.currency ?? storeCurrency} onChange={(e) => setFilters({ currency: e.target.value === storeCurrency ? null : e.target.value })}>
            {currencies.map((c) => <option key={c} value={c}>{c}{c === storeCurrency ? " (store)" : ""}</option>)}
          </select>
        </label>
        <SavedViewsMenu />
        <span className="mx-filter-meta" data-testid="filter-range">
          {formatStoreDate(filters.from, timeZone)} – {formatStoreDate(filters.to, timeZone)}
          {filters.comparison ? ` vs ${formatStoreDate(filters.comparison.from, timeZone)} – ${formatStoreDate(filters.comparison.to, timeZone)}` : ""}
        </span>
        <span className="mx-filter-tz" data-testid="filter-timezone" title="Dates follow the store's timezone">Store time: {timeZoneLabel}</span>
      </FilterBar>
    </div>
  );
}
