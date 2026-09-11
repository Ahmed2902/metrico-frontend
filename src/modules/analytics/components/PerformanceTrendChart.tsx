"use client";

import { useId, useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import { formatRatio } from "../analytics.formatters";
import type { PerformanceAnalytics } from "../performance.types";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import styles from "./PerformanceTrendChart.module.css";

const WIDTH = 1000;
const HEIGHT = 300;
const PAD_LEFT = 62;
const PAD_RIGHT = 18;
const PAD_TOP = 18;
const PAD_BOTTOM = 34;

type MonetaryScale = {
  min: number;
  max: number;
  range: number;
};

type PlotPoint = {
  x: number;
  revenueY: number;
  spendY: number;
};

function monetaryScale(values: number[]): MonetaryScale {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const range = max - min || 1;
  return { min, max, range };
}

function yCoordinate(value: number, scale: MonetaryScale) {
  const usableHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  return PAD_TOP + usableHeight - ((value - scale.min) / scale.range) * usableHeight;
}

function xCoordinate(index: number, count: number) {
  const usableWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
  return count === 1 ? PAD_LEFT + usableWidth / 2 : PAD_LEFT + (index / (count - 1)) * usableWidth;
}

function shortDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function longDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function compactMoney(value: number, currency: string) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function tickValues(scale: MonetaryScale) {
  return [0, 0.25, 0.5, 0.75, 1].map((ratio) => scale.max - scale.range * ratio);
}

function labelIndices(count: number) {
  if (count <= 1) return count ? [0] : [];
  const candidates = [0, Math.round((count - 1) * 0.25), Math.round((count - 1) * 0.5), Math.round((count - 1) * 0.75), count - 1];
  return Array.from(new Set(candidates));
}

export function PerformanceTrendChart({ data }: { data: PerformanceAnalytics }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const rawId = useId();
  const gradientId = `performance-area-${rawId.replaceAll(":", "")}`;
  const revenue = data.points.map((point) => point.commerce.netOrderValue);
  const spend = data.points.map((point) => point.advertising.spend);
  const scale = useMemo(() => monetaryScale([...revenue, ...spend]), [revenue, spend]);
  const plot = useMemo<PlotPoint[]>(
    () => data.points.map((_, index) => ({
      x: xCoordinate(index, data.points.length),
      revenueY: yCoordinate(revenue[index] ?? 0, scale),
      spendY: yCoordinate(spend[index] ?? 0, scale),
    })),
    [data.points, revenue, scale, spend],
  );

  const revenueLine = plot.map((point) => `${point.x.toFixed(1)},${point.revenueY.toFixed(1)}`).join(" ");
  const spendLine = plot.map((point) => `${point.x.toFixed(1)},${point.spendY.toFixed(1)}`).join(" ");
  const zeroY = yCoordinate(0, scale);
  const revenueArea = plot.length
    ? `${plot[0]!.x.toFixed(1)},${zeroY.toFixed(1)} ${revenueLine} ${plot.at(-1)!.x.toFixed(1)},${zeroY.toFixed(1)}`
    : "";

  const totalRevenue = data.summary.commerce.netOrderValue;
  const totalSpend = data.summary.advertising.spend;
  const totalOrders = data.summary.commerce.orders;
  const blendedMer = data.summary.blended.mer;
  const averageDailyOrders = data.points.length ? totalOrders / data.points.length : 0;
  const activePointIndex = activeIndex ?? (data.points.length ? data.points.length - 1 : null);
  const activePoint = activePointIndex == null ? null : data.points[activePointIndex] ?? null;
  const activePlot = activePointIndex == null ? null : plot[activePointIndex] ?? null;
  const xLabels = labelIndices(data.points.length);

  function handlePointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    if (!data.points.length) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const viewX = ((event.clientX - rect.left) / rect.width) * WIDTH;
    const boundedX = Math.max(PAD_LEFT, Math.min(WIDTH - PAD_RIGHT, viewX));
    const usableWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
    const ratio = usableWidth ? (boundedX - PAD_LEFT) / usableWidth : 0;
    setActiveIndex(Math.round(ratio * Math.max(0, data.points.length - 1)));
  }

  return (
    <section className={`v1-data-surface ${styles.root}`} aria-label="Performance trend">
      <div className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <span className={styles.kicker}>Performance</span>
            <span className={styles.liveBadge}><i /> Daily operating view</span>
          </div>
          <h2>Revenue and paid spend over time</h2>
          <p>
            Shopify net order value against same-currency Meta spend. Hover or focus any day to inspect the operating context instead of reading an isolated headline number.
          </p>
        </div>
        <div className={styles.legend} aria-label="Chart legend">
          <span className={styles.legendRevenue}><i />Net order value</span>
          <span className={styles.legendSpend}><i />Meta spend</span>
        </div>
      </div>

      {data.points.length ? (
        <>
          <div className={styles.chartFrame}>
            <div className={styles.chartMeta}>
              <span>{data.window.current.from} → {data.window.current.to}</span>
              <span>Store currency · {data.currency}</span>
            </div>
            <div className={styles.chartWrap}>
              <svg
                className={styles.chart}
                role="img"
                aria-label={`Daily net order value and Meta spend from ${data.window.current.from} to ${data.window.current.to}`}
                viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                preserveAspectRatio="none"
                onPointerMove={handlePointerMove}
                onPointerLeave={() => setActiveIndex(null)}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                    <stop className={styles.areaStart} offset="0%" />
                    <stop className={styles.areaEnd} offset="100%" />
                  </linearGradient>
                </defs>

                {tickValues(scale).map((value, index) => {
                  const y = yCoordinate(value, scale);
                  return (
                    <g key={`${index}-${value}`}>
                      <line className={styles.gridLine} x1={PAD_LEFT} x2={WIDTH - PAD_RIGHT} y1={y} y2={y} />
                      <text className={styles.yLabel} x={PAD_LEFT - 10} y={y + 4} textAnchor="end">
                        {compactMoney(value, data.currency)}
                      </text>
                    </g>
                  );
                })}

                {scale.min < 0 ? (
                  <line className={styles.zeroLine} x1={PAD_LEFT} x2={WIDTH - PAD_RIGHT} y1={zeroY} y2={zeroY} />
                ) : null}

                <polygon className={styles.revenueArea} fill={`url(#${gradientId})`} points={revenueArea} />
                <polyline className={styles.revenueLine} points={revenueLine} />
                <polyline className={styles.spendLine} points={spendLine} />

                {activePlot ? (
                  <line className={styles.crosshair} x1={activePlot.x} x2={activePlot.x} y1={PAD_TOP} y2={HEIGHT - PAD_BOTTOM} />
                ) : null}

                {plot.map((point, index) => {
                  const datum = data.points[index]!;
                  const active = index === activePointIndex;
                  return (
                    <g key={datum.date}>
                      <circle
                        className={`${styles.hitTarget} ${active ? styles.hitTargetActive : ""}`}
                        cx={point.x}
                        cy={point.revenueY}
                        data-performance-date={datum.date}
                        r="11"
                        tabIndex={0}
                        aria-label={`${longDate(datum.date)}: ${formatMoney(datum.commerce.netOrderValue, data.currency)} revenue, ${formatMoney(datum.advertising.spend, data.currency)} Meta spend, ${formatNumber(datum.commerce.orders)} orders, MER ${formatRatio(datum.blended.mer)}`}
                        onFocus={() => setActiveIndex(index)}
                        onBlur={() => setActiveIndex(null)}
                        onPointerEnter={() => setActiveIndex(index)}
                      />
                      <circle className={`${styles.revenuePoint} ${active ? styles.pointActive : ""}`} cx={point.x} cy={point.revenueY} r={active ? "4.3" : "2.2"} aria-hidden="true" />
                      {active ? <circle className={styles.spendPoint} cx={point.x} cy={point.spendY} r="3.5" aria-hidden="true" /> : null}
                    </g>
                  );
                })}
              </svg>

              {activePoint && activePlot ? (
                <div
                  className={`${styles.tooltip} ${activePointIndex != null && activePointIndex < 2 ? styles.tooltipStart : ""} ${activePointIndex != null && activePointIndex > data.points.length - 3 ? styles.tooltipEnd : ""}`}
                  style={{ left: `${(activePlot.x / WIDTH) * 100}%` }}
                  role="status"
                  aria-live="polite"
                >
                  <div className={styles.tooltipHead}>
                    <strong>{longDate(activePoint.date)}</strong>
                    <span>MER {formatRatio(activePoint.blended.mer)}</span>
                  </div>
                  <div className={styles.tooltipGrid}>
                    <div><span>Revenue</span><strong>{formatMoney(activePoint.commerce.netOrderValue, data.currency)}</strong></div>
                    <div><span>Meta spend</span><strong>{formatMoney(activePoint.advertising.spend, data.currency)}</strong></div>
                    <div><span>Orders</span><strong>{formatNumber(activePoint.commerce.orders)}</strong></div>
                    <div><span>Units</span><strong>{formatNumber(activePoint.commerce.units)}</strong></div>
                  </div>
                </div>
              ) : null}
            </div>

            <div className={styles.axis} aria-hidden="true">
              {xLabels.map((index) => <span key={data.points[index]!.date}>{shortDate(data.points[index]!.date)}</span>)}
            </div>
          </div>

          <div className={styles.summary}>
            <div><span>Window revenue</span><strong>{formatMoney(totalRevenue, data.currency)}</strong><small>{formatNumber(totalOrders)} Shopify orders</small></div>
            <div><span>Meta spend</span><strong>{formatMoney(totalSpend, data.currency)}</strong><small>Same-currency provider spend</small></div>
            <div><span>Blended MER</span><strong>{formatRatio(blendedMer)}</strong><small>Shopify value ÷ Meta spend</small></div>
            <div><span>Daily order pace</span><strong>{averageDailyOrders.toFixed(1)}</strong><small>Orders/day in visible window</small></div>
          </div>

          <div className={styles.methodology}>
            <span>Why the dates can differ</span>
            <p>Shopify uses the merchant-local order date. Meta stays on its provider reporting date; Stride never silently converts excluded advertising currencies.</p>
          </div>
        </>
      ) : (
        <div className="surface-loading">No daily performance points are available for this window.</div>
      )}
    </section>
  );
}
