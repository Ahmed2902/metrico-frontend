"use client";

import "./analytics-period.css";
import { useMemo, useState } from "react";

export const ANALYTICS_PERIOD_OPTIONS = [
  { key: "TODAY", label: "Today" },
  { key: "YESTERDAY", label: "Yesterday" },
  { key: "LAST_7", label: "Last 7 days" },
  { key: "LAST_14", label: "Last 14 days" },
  { key: "LAST_30", label: "Last 30 days" },
  { key: "LAST_90", label: "Last 90 days" },
  { key: "THIS_MONTH", label: "This month" },
  { key: "LAST_MONTH", label: "Last month" },
  { key: "CUSTOM", label: "Custom range…" },
] as const;

export type AnalyticsPeriodKey = (typeof ANALYTICS_PERIOD_OPTIONS)[number]["key"];
export type AnalyticsPeriodDays = 7 | 14 | 30 | 90;
export type AnalyticsPeriodRange = {
  days?: number;
  from?: string;
  to?: string;
};

export type AnalyticsPeriodSelection = {
  key: AnalyticsPeriodKey;
  label: string;
  range: AnalyticsPeriodRange;
};

type SearchParamsLike = { get(name: string): string | null };

function storeDate(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = new Map(parts.map((part) => [part.type, part.value]));
  return `${values.get("year")}-${values.get("month")}-${values.get("day")}`;
}

function addDays(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year!, month! - 1, day!));
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function monthBounds(date: string, offset: number) {
  const [year, month] = date.split("-").map(Number);
  const first = new Date(Date.UTC(year!, month! - 1 + offset, 1));
  const next = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1));
  const last = new Date(next.getTime() - 86_400_000);
  return {
    from: first.toISOString().slice(0, 10),
    to: last.toISOString().slice(0, 10),
  };
}

function inclusiveDays(from: string, to: string) {
  const start = new Date(`${from}T00:00:00.000Z`).getTime();
  const end = new Date(`${to}T00:00:00.000Z`).getTime();
  return Math.floor((end - start) / 86_400_000) + 1;
}

function validIsoDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function analyticsPeriodPreset(
  key: Exclude<AnalyticsPeriodKey, "CUSTOM"> = "LAST_30",
  timeZone = "UTC",
  now = new Date(),
): AnalyticsPeriodSelection {
  const today = storeDate(timeZone, now);
  const label = ANALYTICS_PERIOD_OPTIONS.find((option) => option.key === key)?.label ?? "Last 30 days";

  if (["LAST_7", "LAST_14", "LAST_30", "LAST_90"].includes(key)) {
    const days = Number(key.slice(5));
    return { key, label, range: { days, from: addDays(today, -(days - 1)), to: today } };
  }

  if (key === "TODAY") {
    return { key, label, range: { days: 1, from: today, to: today } };
  }
  if (key === "YESTERDAY") {
    const yesterday = addDays(today, -1);
    return { key, label, range: { days: 1, from: yesterday, to: yesterday } };
  }
  if (key === "THIS_MONTH") {
    const bounds = monthBounds(today, 0);
    const range = { from: bounds.from, to: today, days: inclusiveDays(bounds.from, today) };
    return { key, label, range };
  }

  const bounds = monthBounds(today, -1);
  return {
    key: "LAST_MONTH",
    label,
    range: { ...bounds, days: inclusiveDays(bounds.from, bounds.to) },
  };
}

export function customAnalyticsPeriod(from: string, to: string): AnalyticsPeriodSelection {
  return {
    key: "CUSTOM",
    label: `${from} → ${to}`,
    range: { from, to, days: inclusiveDays(from, to) },
  };
}

export function analyticsPeriodFromSearchParams(
  searchParams: SearchParamsLike,
  timeZone = "UTC",
): AnalyticsPeriodSelection {
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  if (validIsoDate(from) && validIsoDate(to)) {
    const days = inclusiveDays(from, to);
    if (days >= 1 && days <= 365) return customAnalyticsPeriod(from, to);
  }

  const days = Number(searchParams.get("days"));
  if (days === 7 || days === 14 || days === 30 || days === 90) {
    return analyticsPeriodPreset(`LAST_${days}` as "LAST_7" | "LAST_14" | "LAST_30" | "LAST_90", timeZone);
  }
  return analyticsPeriodPreset("LAST_30", timeZone);
}

export function applyAnalyticsPeriodToParams(params: URLSearchParams, value: AnalyticsPeriodSelection) {
  params.delete("from");
  params.delete("to");
  params.delete("days");
  if (value.range.from && value.range.to) {
    params.set("from", value.range.from);
    params.set("to", value.range.to);
    if (value.range.days != null) params.set("days", String(value.range.days));
  } else if (value.range.days != null) {
    params.set("days", String(value.range.days));
  }
  return params;
}

export function analyticsPeriodLabel(value: number | AnalyticsPeriodSelection) {
  if (typeof value === "number") {
    return ANALYTICS_PERIOD_OPTIONS.find((option) => option.key === `LAST_${value}`)?.label ?? `Last ${value} days`;
  }
  return value.label;
}

export function analyticsPeriodRangeKey(value: AnalyticsPeriodSelection) {
  return [value.key, value.range.days ?? "", value.range.from ?? "", value.range.to ?? ""].join(":");
}

export function AnalyticsPeriodSelect({
  value,
  timeZone,
  onChange,
  disabled = false,
}: {
  value: AnalyticsPeriodSelection;
  timeZone: string;
  onChange(value: AnalyticsPeriodSelection): void;
  disabled?: boolean;
}) {
  const today = useMemo(() => storeDate(timeZone), [timeZone]);
  const [customOpen, setCustomOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState(value.range.from ?? addDays(today, -29));
  const [customTo, setCustomTo] = useState(value.range.to ?? today);
  const customDays = customFrom && customTo ? inclusiveDays(customFrom, customTo) : 0;
  const customError = !validIsoDate(customFrom) || !validIsoDate(customTo)
    ? "Choose a valid start and end date."
    : customTo > today
    ? "End date cannot be in the future."
    : customDays < 1
    ? "End date must be on or after the start date."
    : customDays > 365
      ? "Choose a range of 365 days or less."
      : null;

  function openCustomEditor() {
    setCustomFrom(value.range.from ?? customFrom ?? addDays(today, -29));
    setCustomTo(value.range.to ?? customTo ?? today);
    setCustomOpen(true);
  }

  return (
    <div className="analytics-period-control">
      <label className="analytics-period-select-wrap">
        <span className="sr-only">Analytics period</span>
        <select
          aria-label="Analytics period"
          disabled={disabled}
          value={value.key}
          onChange={(event) => {
            const key = event.target.value as AnalyticsPeriodKey;
            if (key === "CUSTOM") {
              openCustomEditor();
              return;
            }
            setCustomOpen(false);
            onChange(analyticsPeriodPreset(key, timeZone));
          }}
        >
          {ANALYTICS_PERIOD_OPTIONS.map((option) => (
            <option key={option.key} value={option.key}>{option.label}</option>
          ))}
        </select>
      </label>

      {value.key === "CUSTOM" && !customOpen ? (
        <button className="secondary-button" type="button" disabled={disabled} onClick={openCustomEditor}>Edit dates</button>
      ) : null}

      {customOpen ? (
        <div className="analytics-custom-range" role="group" aria-label="Custom analytics date range">
          <label>
            <span>From</span>
            <input type="date" disabled={disabled} max={today} value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} />
          </label>
          <label>
            <span>To</span>
            <input type="date" disabled={disabled} max={today} value={customTo} onChange={(event) => setCustomTo(event.target.value)} />
          </label>
          {customError ? <small role="alert">{customError}</small> : <small>{customDays} day{customDays === 1 ? "" : "s"}</small>}
          <div>
            <button className="secondary-button" type="button" onClick={() => setCustomOpen(false)}>Cancel</button>
            <button
              className="primary-button"
              type="button"
              disabled={disabled || Boolean(customError) || !customFrom || !customTo}
              onClick={() => {
                onChange(customAnalyticsPeriod(customFrom, customTo));
                setCustomOpen(false);
              }}
            >
              Apply
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
