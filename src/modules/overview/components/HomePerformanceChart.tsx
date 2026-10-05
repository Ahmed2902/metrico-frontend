"use client";

import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatChange } from "@/modules/analytics/analytics.formatters";
import type { PerformanceAnalyticsPoint } from "@/modules/analytics/performance.types";
import { formatMoney, formatNumber } from "@/shared/lib/format";

type MetricKey = "revenue" | "orders" | "refunds";

type MetricDefinition = {
  key: MetricKey;
  label: string;
  tone: string;
  values(points: PerformanceAnalyticsPoint[]): number[];
  format(value: number, currency: string): string;
};

const METRICS: MetricDefinition[] = [
  { key: "revenue", label: "Revenue", tone: "var(--ui-accent)", values: (points) => points.map((point) => point.commerce.netOrderValue), format: (value, currency) => formatMoney(value, currency) },
  { key: "orders", label: "Orders", tone: "var(--ui-info)", values: (points) => points.map((point) => point.commerce.orders), format: (value) => formatNumber(value) },
  { key: "refunds", label: "Refunds", tone: "var(--ui-danger)", values: (points) => points.map((point) => point.commerce.refunds), format: (value, currency) => formatMoney(value, currency) },
];

export function HomePerformanceChart({
  points,
  currency,
  current,
  revenueChange,
  ordersChange,
  refundsChange,
}: {
  points: PerformanceAnalyticsPoint[];
  currency: string;
  current?: { revenue: number; orders: number; refunds: number };
  revenueChange: number | null;
  ordersChange: number | null;
  refundsChange: number | null;
}) {
  const [metricKey, setMetricKey] = useState<MetricKey>("revenue");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const gradientId = useId().replace(/:/g, "");
  const metric = METRICS.find((item) => item.key === metricKey) ?? METRICS[0]!;
  const values = useMemo(() => metric.values(points), [metric, points]);
  const change = metricKey === "revenue" ? revenueChange : metricKey === "orders" ? ordersChange : refundsChange;
  const fallbackTotal = values.reduce((sum, value) => sum + value, 0);
  const currentValue = current
    ? metricKey === "revenue" ? current.revenue : metricKey === "orders" ? current.orders : current.refunds
    : fallbackTotal;

  if (points.length < 2 || values.length < 2) {
    return <div className="v3-chart-empty">No daily commerce trend is available for this window.</div>;
  }

  const width = 900;
  const height = 300;
  const left = 48;
  const right = 18;
  const top = 18;
  const bottom = 38;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const xFor = (index: number) => left + (index / Math.max(1, values.length - 1)) * plotWidth;
  const yFor = (value: number) => top + plotHeight - ((value - min) / (max - min)) * plotHeight;
  const path = values.map((value, index) => `${index === 0 ? "M" : "L"}${xFor(index).toFixed(1)},${yFor(value).toFixed(1)}`).join(" ");
  const area = `M${left},${yFor(0)} L${values.map((value, index) => `${xFor(index).toFixed(1)},${yFor(value).toFixed(1)}`).join(" L")} L${left + plotWidth},${yFor(0)} Z`;
  const ticks = [1, .75, .5, .25, 0].map((ratio) => min + (max - min) * ratio);
  const inspectionIndex = activeIndex ?? values.length - 1;
  const inspectionPoint = points[inspectionIndex]!;
  const inspectionValue = values[inspectionIndex]!;
  const tooltipPercent = (inspectionIndex / Math.max(1, values.length - 1)) * 100;

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const relative = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    setActiveIndex(Math.round(relative * (values.length - 1)));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      setActiveIndex(null);
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const currentIndex = activeIndex ?? values.length - 1;
    if (event.key === "Home") setActiveIndex(0);
    else if (event.key === "End") setActiveIndex(values.length - 1);
    else if (event.key === "ArrowLeft") setActiveIndex(Math.max(0, currentIndex - 1));
    else setActiveIndex(Math.min(values.length - 1, currentIndex + 1));
  };

  const inspectionLabel = `${longDate(inspectionPoint.date)}: ${metric.format(inspectionValue, currency)} ${metric.label.toLowerCase()}`;

  return (
    <div className="grid gap-3" data-home-performance-chart>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-[var(--ui-text-muted)]">{metric.label}</span>
            <span className="rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ui-text-faint)]">Shopify daily</span>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <strong className="text-[32px] font-semibold leading-none tracking-[-.045em] text-[var(--ui-text)] tabular-nums">{metric.format(currentValue, currency)}</strong>
            <span className={change == null ? "text-[12px] text-[var(--ui-text-muted)]" : change >= 0 ? "text-[12px] font-semibold text-[var(--ui-success)]" : "text-[12px] font-semibold text-[var(--ui-danger)]"}>
              {change == null ? "No comparable period" : `${formatChange(change)} vs previous period`}
            </span>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-soft)] p-1" role="group" aria-label="Performance metric">
          {METRICS.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={metricKey === item.key}
              onClick={() => { setMetricKey(item.key); setActiveIndex(null); }}
              className={`min-h-9 rounded-md px-3 text-[12px] font-semibold transition-colors ${metricKey === item.key ? "bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-[var(--ui-shadow-sm)]" : "text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className="relative overflow-hidden rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-soft)] p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent)]"
        tabIndex={0}
        role="group"
        aria-label={`${metric.label} chart. Use left and right arrow keys to inspect daily values.`}
        aria-describedby={`${gradientId}-active-point`}
        onKeyDown={onKeyDown}
        onBlur={() => setActiveIndex(null)}
      >
        <span id={`${gradientId}-active-point`} className="sr-only" aria-live="polite">{activeIndex == null ? "Chart ready for inspection." : inspectionLabel}</span>
        <svg className="block h-[300px] w-full touch-none" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${metric.label} daily trend`} onPointerMove={onPointerMove} onPointerLeave={() => setActiveIndex(null)}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={metric.tone} stopOpacity="0.18" />
              <stop offset="100%" stopColor={metric.tone} stopOpacity="0" />
            </linearGradient>
          </defs>

          {ticks.map((tick, index) => {
            const y = top + (plotHeight / (ticks.length - 1)) * index;
            return (
              <g key={`${tick}-${index}`}>
                <line x1={left} x2={width - right} y1={y} y2={y} stroke="var(--ui-border)" strokeOpacity=".72" />
                <text x={left - 9} y={y + 4} textAnchor="end" fill="var(--ui-text-faint)" fontSize="11">{compact(tick, metricKey === "revenue" || metricKey === "refunds" ? currency : null)}</text>
              </g>
            );
          })}

          <path d={area} fill={`url(#${gradientId})`} />
          <path d={path} fill="none" stroke={metric.tone} strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />

          {activeIndex != null ? (
            <>
              <line x1={xFor(inspectionIndex)} x2={xFor(inspectionIndex)} y1={top} y2={top + plotHeight} stroke="var(--ui-border-strong)" strokeDasharray="3 4" />
              <circle data-performance-date={inspectionPoint.date} cx={xFor(inspectionIndex)} cy={yFor(inspectionValue)} r="5" fill="var(--ui-surface)" stroke={metric.tone} strokeWidth="2.5" />
            </>
          ) : (
            <circle cx={xFor(values.length - 1)} cy={yFor(values.at(-1)!)} r="4" fill="var(--ui-surface)" stroke={metric.tone} strokeWidth="2" />
          )}

          {points.map((point, index) => {
            const stride = Math.max(1, Math.ceil(points.length / 6));
            if (index % stride !== 0 && index !== points.length - 1) return null;
            return <text key={`${point.date}-${index}`} x={xFor(index)} y={height - 10} textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"} fill="var(--ui-text-faint)" fontSize="11">{shortDate(point.date)}</text>;
          })}
        </svg>

        {activeIndex != null ? (
          <div className="pointer-events-none absolute top-3 z-10 min-w-[160px] rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface-raised)] px-3 py-2 shadow-[var(--ui-shadow-md)]" style={{ left: `calc(${tooltipPercent}% + 10px)`, transform: tooltipPercent > 68 ? "translateX(-108%)" : undefined }}>
            <span className="block text-[11px] font-medium text-[var(--ui-text-muted)]">{longDate(inspectionPoint.date)}</span>
            <strong className="mt-1 block text-[14px] font-semibold text-[var(--ui-text)] tabular-nums">{metric.format(inspectionValue, currency)}</strong>
            <span className="mt-1 block text-[11px] text-[var(--ui-text-faint)]">{metric.label}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function compact(value: number, currency: string | null) {
  const absolute = Math.abs(value);
  let body: string;
  if (absolute >= 1_000_000) body = `${trim(value / 1_000_000)}m`;
  else if (absolute >= 1_000) body = `${trim(value / 1_000)}k`;
  else body = trim(value);
  if (!currency) return body;
  try {
    const symbol = new Intl.NumberFormat(undefined, { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).formatToParts(0).find((part) => part.type === "currency")?.value;
    return symbol ? `${symbol}${body}` : body;
  } catch {
    return body;
  }
}

function trim(value: number) {
  return Math.abs(value) >= 100 ? Math.round(value).toLocaleString() : Number(value.toFixed(1)).toLocaleString();
}

function shortDate(value: string) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

function longDate(value: string) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}
