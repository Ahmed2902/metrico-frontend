"use client";

import { useState } from "react";
import { useElementWidth } from "@/shared/hooks/useElementWidth";
import styles from "./SimpleLineChart.module.css";

export type LineSeries = {
  key: string;
  label: string;
  values: Array<number | null>;
  tone?: "commerce" | "paid" | "profit" | "warning" | "danger" | "info";
  format?: (value: number) => string;
};

type PlottedPoint = { value: number; index: number; x: number; y: number };

export function SimpleLineChart({
  labels,
  series,
  height = 290,
  yLabel,
}: {
  labels: string[];
  series: LineSeries[];
  height?: number;
  yLabel?: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const { ref, width } = useElementWidth();
  const chartLeft = 50;
  const chartRight = 18;
  const chartTop = 20;
  const chartBottom = 42;
  const plotWidth = width - chartLeft - chartRight;
  const plotHeight = height - chartTop - chartBottom;
  const allValues = series
    .flatMap((item) => item.values)
    .filter(
      (value): value is number => value != null && Number.isFinite(value),
    );
  if (!allValues.length || !labels.length)
    return (
      <div ref={ref} className="v3-chart-empty">
        No trend data is available for this window.
      </div>
    );

  let min = Math.min(...allValues);
  let max = Math.max(...allValues);
  if (min > 0) min = 0;
  if (max === min) max = min + 1;
  const range = max - min;
  const xStep = plotWidth / Math.max(1, labels.length - 1);
  const yFor = (value: number) =>
    chartTop + plotHeight - ((value - min) / range) * plotHeight;
  const xFor = (index: number) =>
    labels.length === 1 ? chartLeft + plotWidth / 2 : chartLeft + index * xStep;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => max - range * ratio);
  const labelStride = Math.max(
    1,
    Math.ceil(labels.length / Math.max(2, Math.floor(plotWidth / 110))),
  );
  const baseline = chartTop + plotHeight;
  const selected = Math.min(
    activeIndex ?? labels.length - 1,
    labels.length - 1,
  );
  const valueLabel = (item: LineSeries, index: number) => {
    const value = item.values[index];
    if (value == null || !Number.isFinite(value)) return "Unavailable";
    return item.format
      ? item.format(value)
      : new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(
          value,
        );
  };

  return (
    <div ref={ref} className={`v3-line-chart-wrap ${styles.chart}`}>
      <div className={styles.readout} aria-live="polite">
        <span className={styles.date}>
          {shortLabel(labels[selected])}
          {yLabel ? <small>{yLabel}</small> : null}
        </span>
        {series.map((item) => (
          <span
            key={item.key}
            className={styles.metric}
            data-tone={item.tone ?? "info"}
          >
            <span>
              <i />
              {item.label}
            </span>
            <strong>{valueLabel(item, selected)}</strong>
          </span>
        ))}
      </div>
      <div
        className={styles.plot}
        tabIndex={0}
        role="group"
        aria-label="Interactive trend. Use left and right arrow keys to inspect dates."
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
            return;
          event.preventDefault();
          setActiveIndex(
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? labels.length - 1
                : Math.max(
                    0,
                    Math.min(
                      labels.length - 1,
                      selected + (event.key === "ArrowRight" ? 1 : -1),
                    ),
                  ),
          );
        }}
      >
        <svg
          className="v3-line-chart"
          viewBox={`0 0 ${width} ${height}`}
          style={{ height, minHeight: 0, maxHeight: "none" }}
          role="img"
          aria-label={yLabel ? `${yLabel} trend` : "Trend chart"}
          onPointerMove={(event) => {
            const svg = event.currentTarget;
            const matrix = svg.getScreenCTM();
            if (!matrix) return;
            const point = svg.createSVGPoint();
            point.x = event.clientX;
            point.y = event.clientY;
            const { x } = point.matrixTransform(matrix.inverse());
            setActiveIndex(
              Math.max(
                0,
                Math.min(
                  labels.length - 1,
                  Math.round((x - chartLeft) / xStep),
                ),
              ),
            );
          }}
        >
          {ticks.map((tick, index) => {
            const y = chartTop + (plotHeight / (ticks.length - 1)) * index;
            return (
              <g key={`${tick}-${index}`}>
                <line
                  className="v3-chart-gridline"
                  x1={chartLeft}
                  x2={width - chartRight}
                  y1={y}
                  y2={y}
                />
                <text
                  className="v3-chart-axis-label"
                  x={chartLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                >
                  {compact(tick)}
                </text>
              </g>
            );
          })}

          {labels.map((label, index) =>
            index % labelStride === 0 || index === labels.length - 1 ? (
              <text
                key={`${label}-${index}`}
                className="v3-chart-axis-label"
                x={xFor(index)}
                y={height - 12}
                textAnchor={
                  index === 0
                    ? "start"
                    : index === labels.length - 1
                      ? "end"
                      : "middle"
                }
              >
                {shortLabel(label)}
              </text>
            ) : null,
          )}

          {series.map((item) => {
            const tone = item.tone ?? "info";
            const points = item.values.map((value, index) => ({
              value,
              index,
            }));
            const segments: PlottedPoint[][] = [];
            let current: PlottedPoint[] = [];

            for (const point of points) {
              if (
                point.index >= labels.length ||
                point.value == null ||
                !Number.isFinite(point.value)
              ) {
                if (current.length) segments.push(current);
                current = [];
                continue;
              }
              current.push({
                value: point.value,
                index: point.index,
                x: xFor(point.index),
                y: yFor(point.value),
              });
            }
            if (current.length) segments.push(current);
            if (!segments.length) return null;

            const last = segments.at(-1)!.at(-1)!;
            return (
              <g key={item.key} className={`v3-series v3-series-${tone}`}>
                {segments.map((segment, segmentIndex) => {
                  const first = segment[0]!;
                  const segmentLast = segment.at(-1)!;
                  const path = smoothPath(segment);
                  const area =
                    segment.length > 1
                      ? `${path} L${segmentLast.x.toFixed(1)},${baseline.toFixed(1)} L${first.x.toFixed(1)},${baseline.toFixed(1)} Z`
                      : null;
                  return (
                    <g key={`${item.key}-${segmentIndex}`}>
                      {area && series.length === 1 ? (
                        <path
                          className={`v3-chart-area v3-area-${tone}`}
                          d={area}
                        />
                      ) : null}
                      {segment.length > 1 ? (
                        <path
                          className={`v3-chart-line v3-line-${tone}`}
                          d={path}
                          vectorEffect="non-scaling-stroke"
                        />
                      ) : null}
                      {segment.length === 1 ? (
                        <circle
                          className={`v3-chart-endpoint v3-point-${tone}`}
                          cx={first.x}
                          cy={first.y}
                          r="4"
                        />
                      ) : null}
                    </g>
                  );
                })}
                <circle
                  className={`v3-chart-endpoint v3-point-${tone}`}
                  cx={last.x}
                  cy={last.y}
                  r="4"
                />
              </g>
            );
          })}
          {activeIndex != null ? (
            <line
              className={styles.crosshair}
              x1={xFor(selected)}
              x2={xFor(selected)}
              y1={chartTop}
              y2={baseline}
            />
          ) : null}
          {activeIndex != null
            ? series.map((item) => {
                const value = item.values[selected];
                return value != null && Number.isFinite(value) ? (
                  <circle
                    key={item.key}
                    className={`v3-chart-endpoint v3-point-${item.tone ?? "info"}`}
                    cx={xFor(selected)}
                    cy={yFor(value)}
                    r="4.5"
                  />
                ) : null;
              })
            : null}
        </svg>
      </div>
    </div>
  );
}

function smoothPath(points: PlottedPoint[]) {
  if (!points.length) return "";
  if (points.length === 1)
    return `M${points[0]!.x.toFixed(1)},${points[0]!.y.toFixed(1)}`;
  if (points.length === 2)
    return `M${points[0]!.x.toFixed(1)},${points[0]!.y.toFixed(1)} L${points[1]!.x.toFixed(1)},${points[1]!.y.toFixed(1)}`;

  const tension = 0.18;
  let path = `M${points[0]!.x.toFixed(1)},${points[0]!.y.toFixed(1)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[Math.max(0, index - 1)]!;
    const current = points[index]!;
    const next = points[index + 1]!;
    const after = points[Math.min(points.length - 1, index + 2)]!;
    const control1X = current.x + (next.x - previous.x) * tension;
    const clampY = (y: number) =>
      Math.max(
        Math.min(current.y, next.y),
        Math.min(Math.max(current.y, next.y), y),
      );
    const control1Y = clampY(current.y + (next.y - previous.y) * tension);
    const control2X = next.x - (after.x - current.x) * tension;
    const control2Y = clampY(next.y - (after.y - current.y) * tension);
    path += ` C${control1X.toFixed(1)},${control1Y.toFixed(1)} ${control2X.toFixed(1)},${control2Y.toFixed(1)} ${next.x.toFixed(1)},${next.y.toFixed(1)}`;
  }
  return path;
}

function compact(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000) return `${trim(value / 1_000_000)}m`;
  if (absolute >= 1_000) return `${trim(value / 1_000)}k`;
  return trim(value);
}

function trim(value: number) {
  return Math.abs(value) >= 100
    ? Math.round(value).toLocaleString()
    : Number(value.toFixed(1)).toLocaleString();
}

function shortLabel(value: string) {
  const date = new Date(value);
  if (!Number.isNaN(date.getTime()) && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  }
  return value.length > 12 ? `${value.slice(0, 11)}…` : value;
}
