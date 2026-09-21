"use client";

export const ANALYTICS_PERIOD_OPTIONS = [
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
] as const;

export type AnalyticsPeriodDays = (typeof ANALYTICS_PERIOD_OPTIONS)[number]["days"];

export function analyticsPeriodLabel(days: number) {
  return ANALYTICS_PERIOD_OPTIONS.find((option) => option.days === days)?.label ?? `Last ${days} days`;
}

export function AnalyticsPeriodSelect({
  value,
  onChange,
  disabled = false,
}: {
  value: AnalyticsPeriodDays;
  onChange(value: AnalyticsPeriodDays): void;
  disabled?: boolean;
}) {
  return (
    <label className="inline-flex items-center gap-2">
      <span className="sr-only">Analytics period</span>
      <select
        aria-label="Analytics period"
        className="min-h-[35px] min-w-[132px] px-3 py-2 text-sm font-semibold"
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(Number(event.target.value) as AnalyticsPeriodDays)}
      >
        {ANALYTICS_PERIOD_OPTIONS.map((option) => (
          <option key={option.days} value={option.days}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}
