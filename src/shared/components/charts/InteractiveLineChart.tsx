"use client";

import { useMemo, useState } from "react";
import styles from "./InteractiveLineChart.module.css";

export type InteractiveChartPoint = {
  label: string;
  value: number;
};

type Props = {
  data: InteractiveChartPoint[];
  seriesLabel?: string;
  valueFormatter?: (value: number) => string;
  emptyLabel?: string;
};

const WIDTH = 760;
const HEIGHT = 280;
const MARGIN = { top: 18, right: 22, bottom: 38, left: 72 };
const INNER_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
const INNER_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;

export function InteractiveLineChart({
  data,
  seriesLabel = "Value",
  valueFormatter = defaultValueFormatter,
  emptyLabel = "No values in this period.",
}: Props) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const model = useMemo(() => chartModel(data), [data]);

  if (!data.length) return <div className={styles.empty}>{emptyLabel}</div>;

  const active = activeIndex == null ? null : model.points[activeIndex] ?? null;

  function setNearest(clientX: number, element: SVGSVGElement) {
    const rect = element.getBoundingClientRect();
    const local = ((clientX - rect.left) / Math.max(1, rect.width)) * WIDTH;
    const plotX = Math.max(0, Math.min(INNER_WIDTH, local - MARGIN.left));
    const ratio = INNER_WIDTH <= 0 ? 0 : plotX / INNER_WIDTH;
    const index = Math.round(ratio * Math.max(0, data.length - 1));
    setActiveIndex(Math.max(0, Math.min(data.length - 1, index)));
  }

  return (
    <div className={styles.root} onMouseLeave={() => setActiveIndex(null)}>
      <svg
        className={styles.chart}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${seriesLabel} over time`}
        onMouseMove={(event) => setNearest(event.clientX, event.currentTarget)}
        onTouchMove={(event) => {
          const touch = event.touches[0];
          if (touch) setNearest(touch.clientX, event.currentTarget);
        }}
      >
        <defs>
          <linearGradient id="stride-chart-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" className={styles.areaStart} />
            <stop offset="100%" className={styles.areaEnd} />
          </linearGradient>
        </defs>

        {model.ticks.map((tick) => (
          <g key={tick.value}>
            <line className={styles.grid} x1={MARGIN.left} x2={WIDTH - MARGIN.right} y1={tick.y} y2={tick.y} />
            <text className={styles.yLabel} x={MARGIN.left - 12} y={tick.y + 4} textAnchor="end">{valueFormatter(tick.value)}</text>
          </g>
        ))}

        <path className={styles.area} d={model.areaPath} />
        <path className={styles.line} d={model.linePath} />

        {active ? (
          <>
            <line className={styles.crosshair} x1={active.x} x2={active.x} y1={MARGIN.top} y2={MARGIN.top + INNER_HEIGHT} />
            <circle className={styles.activePoint} cx={active.x} cy={active.y} r="5" />
          </>
        ) : null}

        {model.xLabels.map((item) => (
          <text key={`${item.index}:${item.label}`} className={styles.xLabel} x={item.x} y={HEIGHT - 12} textAnchor={item.anchor}>{item.label}</text>
        ))}
      </svg>

      {active ? (
        <div className={styles.tooltip} style={{ left: `${(active.x / WIDTH) * 100}%` }}>
          <span>{active.label}</span>
          <strong>{valueFormatter(active.value)}</strong>
          <small>{seriesLabel}</small>
        </div>
      ) : null}
    </div>
  );
}

function chartModel(data: InteractiveChartPoint[]) {
  const values = data.map((point) => Number.isFinite(point.value) ? point.value : 0);
  const max = Math.max(0, ...values);
  const scaleMax = niceMax(max);
  const ticks = Array.from({ length: 5 }, (_, index) => {
    const value = (scaleMax * index) / 4;
    const y = MARGIN.top + INNER_HEIGHT - (value / scaleMax) * INNER_HEIGHT;
    return { value, y };
  }).reverse();

  const points = data.map((point, index) => {
    const x = MARGIN.left + (data.length === 1 ? INNER_WIDTH / 2 : (index / (data.length - 1)) * INNER_WIDTH);
    const y = MARGIN.top + INNER_HEIGHT - (Math.max(0, point.value) / scaleMax) * INNER_HEIGHT;
    return { ...point, x, y };
  });

  const linePath = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const baseline = MARGIN.top + INNER_HEIGHT;
  const areaPath = points.length
    ? `${linePath} L${points.at(-1)!.x.toFixed(1)},${baseline} L${points[0]!.x.toFixed(1)},${baseline} Z`
    : "";
  const labelIndexes = data.length <= 5
    ? data.map((_, index) => index)
    : [...new Set([0, Math.round((data.length - 1) * .25), Math.round((data.length - 1) * .5), Math.round((data.length - 1) * .75), data.length - 1])];
  const xLabels = labelIndexes.map((index) => ({
    index,
    label: data[index]!.label,
    x: points[index]!.x,
    anchor: index === 0 ? "start" as const : index === data.length - 1 ? "end" as const : "middle" as const,
  }));

  return { ticks, points, linePath, areaPath, xLabels };
}

function niceMax(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exponent = 10 ** Math.floor(Math.log10(value));
  const normalized = value / exponent;
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return nice * exponent;
}

function defaultValueFormatter(value: number) {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  if (Math.abs(value) >= 100) return Math.round(value).toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 1 });
}
