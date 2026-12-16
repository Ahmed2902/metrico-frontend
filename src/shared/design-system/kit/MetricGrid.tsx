"use client";

import { Children, useState, type ReactNode } from "react";

/* The KPI grid: at most four cards to a row and eight in all. Cards past the eighth wait behind "Show more", so a page never turns into a wall of numbers. */
export const METRIC_GRID_MAX = 8;

export function MetricGrid({ children, max = METRIC_GRID_MAX, ariaLabel }: { children: ReactNode; max?: number; ariaLabel: string }) {
  const [all, setAll] = useState(false);
  const cards = Children.toArray(children);
  const shown = all ? cards : cards.slice(0, max);
  return (
    <div className="mx-metricgrid-wrap">
      <div className="mx-metricgrid" role="group" aria-label={ariaLabel}>{shown}</div>
      {cards.length > max && !all ? <button type="button" className="mx-button mx-button-ghost" onClick={() => setAll(true)}>Show more ({cards.length - max})</button> : null}
    </div>
  );
}
