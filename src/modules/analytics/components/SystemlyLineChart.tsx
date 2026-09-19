"use client";

import { useMemo, useState } from "react";

type SystemlyLineChartProps = {
  values: number[];
  labels: string[];
  valueFormatter?: (value: number) => string;
  ariaLabel?: string;
};

type Point = { x: number; y: number; value: number; label: string };

export function SystemlyLineChart({
  values,
  labels,
  valueFormatter = compactNumber,
  ariaLabel = "Analytics trend chart",
}: SystemlyLineChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const model = useMemo(() => buildModel(values, labels), [values, labels]);
  const active = activeIndex == null ? null : model.points[activeIndex] ?? null;

  return (
    <div className="systemly-chart-shell">
      <div className="systemly-chart-stage">
        <svg
          className="systemly-chart-svg"
          viewBox={`0 0 ${model.width} ${model.height}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={ariaLabel}
          onMouseLeave={() => setActiveIndex(null)}
        >
          <defs>
            <linearGradient id={model.gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" className="systemly-chart-gradient-start" />
              <stop offset="100%" className="systemly-chart-gradient-end" />
            </linearGradient>
          </defs>

          {model.yTicks.map((tick) => (
            <g key={tick.value}>
              <line
                className="systemly-chart-grid"
                x1={model.left}
                x2={model.width - model.right}
                y1={tick.y}
                y2={tick.y}
              />
              <text className="systemly-chart-y-label" x={model.left - 12} y={tick.y + 4} textAnchor="end">
                {valueFormatter(tick.value)}
              </text>
            </g>
          ))}

          <path className="systemly-chart-area" d={model.areaPath} fill={`url(#${model.gradientId})`} />
          <path className="systemly-chart-line" d={model.linePath} />

          {active ? (
            <>
              <line
                className="systemly-chart-crosshair"
                x1={active.x}
                x2={active.x}
                y1={model.top}
                y2={model.height - model.bottom}
              />
              <circle className="systemly-chart-point active" cx={active.x} cy={active.y} r="5.5" />
            </>
          ) : null}

          {model.points.map((point, index) => (
            <rect
              className="systemly-chart-hit"
              key={`${point.label}-${index}`}
              x={model.hitAreas[index]!.x}
              y={model.top}
              width={model.hitAreas[index]!.width}
              height={model.height - model.top - model.bottom}
              tabIndex={0}
              aria-label={`${point.label}: ${valueFormatter(point.value)}`}
              onMouseEnter={() => setActiveIndex(index)}
              onFocus={() => setActiveIndex(index)}
              onBlur={() => setActiveIndex(null)}
            />
          ))}
        </svg>

        {active ? (
          <div
            className="systemly-chart-tooltip"
            style={{ left: `${Math.max(9, Math.min(91, active.x / model.width * 100))}%` }}
          >
            <span>{active.label}</span>
            <strong>{valueFormatter(active.value)}</strong>
          </div>
        ) : null}
      </div>

      <div className="systemly-chart-x-axis">
        {model.xTicks.map((tick) => <span key={`${tick.label}-${tick.index}`}>{tick.label}</span>)}
      </div>
    </div>
  );
}

function buildModel(values: number[], labels: string[]) {
  const safeValues = values.length ? values.map((value) => Number.isFinite(value) ? value : 0) : [0];
  const safeLabels = safeValues.map((_, index) => labels[index] ?? `Point ${index + 1}`);
  const width = 1000;
  const height = 300;
  const left = 82;
  const right = 24;
  const top = 22;
  const bottom = 24;
  const rawMin = Math.min(...safeValues, 0);
  const rawMax = Math.max(...safeValues, 0);
  const span = Math.max(1, rawMax - rawMin);
  const headroom = span * 0.08;
  const min = rawMin < 0 ? rawMin - headroom : 0;
  const max = rawMax + headroom || 1;
  const range = Math.max(1, max - min);
  const innerWidth = width - left - right;
  const innerHeight = height - top - bottom;

  const points: Point[] = safeValues.map((value, index) => ({
    x: safeValues.length === 1 ? left + innerWidth / 2 : left + index / (safeValues.length - 1) * innerWidth,
    y: top + (max - value) / range * innerHeight,
    value,
    label: safeLabels[index]!,
  }));

  const linePath = pathFromPoints(points);
  const baseline = height - bottom;
  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1]!.x} ${baseline} L ${points[0]!.x} ${baseline} Z`
    : "";

  const tickCount = 5;
  const yTicks = Array.from({ length: tickCount }, (_, index) => {
    const ratio = index / (tickCount - 1);
    const value = max - ratio * range;
    return { value: normalizeTick(value), y: top + ratio * innerHeight };
  });

  const xIndexSet = new Set<number>();
  const desiredTicks = Math.min(6, safeLabels.length);
  if (desiredTicks === 1) xIndexSet.add(0);
  else {
    for (let tick = 0; tick < desiredTicks; tick += 1) {
      xIndexSet.add(Math.round(tick / (desiredTicks - 1) * (safeLabels.length - 1)));
    }
  }
  const xTicks = [...xIndexSet].sort((a, b) => a - b).map((index) => ({ index, label: safeLabels[index]! }));

  const hitAreas = points.map((point, index) => {
    const previous = points[index - 1];
    const next = points[index + 1];
    const start = previous ? (previous.x + point.x) / 2 : left;
    const end = next ? (point.x + next.x) / 2 : width - right;
    return { x: start, width: Math.max(1, end - start) };
  });

  return {
    width, height, left, right, top, bottom, points, linePath, areaPath, yTicks, xTicks, hitAreas,
    gradientId: `systemly-chart-gradient-${hashValues(safeValues)}`,
  };
}

function pathFromPoints(points: Point[]) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0]!.x} ${points[0]!.y}`;
  return points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
}

function normalizeTick(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 1000) return Math.round(value / 100) * 100;
  if (absolute >= 100) return Math.round(value / 10) * 10;
  if (absolute >= 10) return Math.round(value);
  return Math.round(value * 10) / 10;
}

function compactNumber(value: number) {
  return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function hashValues(values: number[]) {
  let hash = 17;
  for (const value of values.slice(0, 12)) hash = (hash * 31 + Math.round(value * 100)) >>> 0;
  return hash.toString(36);
}
