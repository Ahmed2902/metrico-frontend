"use client";

import { useEffect, useId, useRef, useState } from "react";
import { addDays, type ComparePeriod } from "./shared-filters";
import { useSharedFilters } from "./useSharedFilters";
import { formatStoreDate, storeToday } from "../lib/store-time";
import "./date-range-control.css";

const short = { month: "short", day: "numeric" } as const;
const COMPARE: { id: ComparePeriod; label: string }[] = [{ id: "previous", label: "Previous period" }, { id: "year", label: "Same period last year" }, { id: "none", label: "No comparison" }];

/* The date control in a page header: Today, Yesterday and Last 7 days as buttons, and a pill with the range and the comparison that opens a range picker. Store currency only; the store's time zone is in the pill's tooltip. */
export function DateRangeControl() {
  const { filters, setFilters, timeZone, timeZoneLabel } = useSharedFilters();
  const today = storeToday(timeZone);
  const yesterday = addDays(today, -1);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const panel = useId();
  const isDay = (d: string) => filters.from === d && filters.to === d && filters.preset === null;
  const active = isDay(today) ? "today" : isDay(yesterday) ? "yesterday" : filters.preset === 7 ? "week" : null;
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc); document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const sameYear = filters.from.slice(0, 4) === filters.to.slice(0, 4);
  const range = filters.from === filters.to
    ? formatStoreDate(filters.from, timeZone)
    : `${formatStoreDate(filters.from, timeZone, sameYear ? short : { ...short, year: "numeric" })} – ${formatStoreDate(filters.to, timeZone)}`;
  // The same days a year earlier read the same without their year.
  const back = filters.compare === "year" ? { ...short, year: "numeric" as const } : short;
  const vs = filters.comparison ? ` vs ${formatStoreDate(filters.comparison.from, timeZone, filters.comparison.from === filters.comparison.to ? back : short)}${filters.comparison.from === filters.comparison.to ? "" : ` – ${formatStoreDate(filters.comparison.to, timeZone, back)}`}` : "";
  return (
    <div className="mx-daterange" data-testid="date-range-control" ref={box}>
      <div className="mx-daterange-presets" role="group" aria-label="Date presets">
        <button type="button" aria-pressed={active === "today"} onClick={() => setFilters({ range: { from: today, to: today } })}>Today</button>
        <button type="button" aria-pressed={active === "yesterday"} onClick={() => setFilters({ range: { from: yesterday, to: yesterday } })}>Yesterday</button>
        <button type="button" aria-pressed={active === "week"} onClick={() => setFilters({ preset: 7 })}>Last 7 days</button>
      </div>
      <button type="button" className="mx-daterange-pill" data-testid="date-range-pill" aria-haspopup="dialog" aria-expanded={open} aria-controls={panel} title={`Dates follow the store's time zone: ${timeZoneLabel}`} onClick={() => setOpen((v) => !v)}>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="3" width="12" height="11" rx="2" /><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" /></svg>
        <span data-testid="filter-range"><strong>{range}</strong>{vs}</span>
        <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M2 3.5 5 6.5 8 3.5" /></svg>
      </button>
      {open ? (
        <div id={panel} role="dialog" aria-label="Choose dates" className="mx-daterange-panel">
          <label><span>From</span><input type="date" aria-label="From date" value={filters.from} max={filters.to} onChange={(e) => e.target.value && setFilters({ range: { from: e.target.value, to: filters.to } })} /></label>
          <label><span>To</span><input type="date" aria-label="To date" value={filters.to} min={filters.from} max={today} onChange={(e) => e.target.value && setFilters({ range: { from: filters.from, to: e.target.value } })} /></label>
          <label><span>Compare to</span>
            <select aria-label="Compare to" value={filters.compare} onChange={(e) => setFilters({ compare: e.target.value as ComparePeriod })}>
              {COMPARE.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <div className="mx-daterange-quick">
            {[7, 14, 30, 90].map((d) => <button key={d} type="button" onClick={() => setFilters({ preset: d as 7 | 14 | 30 | 90 })}>Last {d} days</button>)}
          </div>
          <button type="button" className="mx-daterange-done" onClick={() => setOpen(false)}>Done</button>
        </div>
      ) : null}
    </div>
  );
}
