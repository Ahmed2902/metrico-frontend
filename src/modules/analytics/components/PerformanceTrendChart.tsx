import { formatRatio } from "../analytics.formatters";
import type { PerformanceAnalytics } from "../performance.types";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import styles from "./PerformanceTrendChart.module.css";

const WIDTH = 900;
const HEIGHT = 220;
const PAD_X = 10;
const PAD_Y = 16;

type MonetaryScale = {
  min: number;
  max: number;
  range: number;
};

function monetaryScale(values: number[]): MonetaryScale {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const range = max - min || 1;
  return { min, max, range };
}

function yCoordinate(value: number, scale: MonetaryScale) {
  const usableHeight = HEIGHT - PAD_Y * 2;
  return PAD_Y + usableHeight - ((value - scale.min) / scale.range) * usableHeight;
}

function coordinates(values: number[], scale: MonetaryScale) {
  if (values.length === 0) return "";
  const usableWidth = WIDTH - PAD_X * 2;
  return values
    .map((value, index) => {
      const x = values.length === 1 ? WIDTH / 2 : PAD_X + (index / (values.length - 1)) * usableWidth;
      return `${x.toFixed(1)},${yCoordinate(value, scale).toFixed(1)}`;
    })
    .join(" ");
}

function shortDate(value: string) {
  // Analytics dates are calendar labels, not browser-local instants. Force UTC so a user west of
  // UTC does not see 2026-09-01 rendered as Aug 31.
  const date = new Date(`${value}T00:00:00.000Z`);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function PerformanceTrendChart({ data }: { data: PerformanceAnalytics }) {
  const revenue = data.points.map((point) => point.commerce.netOrderValue);
  const spend = data.points.map((point) => point.advertising.spend);
  const scale = monetaryScale([...revenue, ...spend]);
  const zeroY = yCoordinate(0, scale);
  const first = data.points[0];
  const last = data.points.at(-1);
  const totalRevenue = data.summary.commerce.netOrderValue;
  const totalSpend = data.summary.advertising.spend;
  const totalOrders = data.summary.commerce.orders;
  const blendedMer = data.summary.blended.mer;

  return (
    <section className={`v1-data-surface ${styles.root}`} aria-label="Performance trend">
      <div className={styles.header}>
        <div>
          <span>Performance</span>
          <h2>Revenue and paid spend over time</h2>
          <p>
            Shopify uses the merchant-local order date. Meta stays on its provider reporting date;
            Stride only exposes store-currency Meta metrics in this chart and never silently converts
            excluded currencies.
          </p>
        </div>
        <div className={styles.legend} aria-label="Chart legend">
          <span><i className={styles.swatch} />Net order value</span>
          <span><i className={styles.swatchMuted} />Meta spend</span>
        </div>
      </div>

      {data.points.length ? (
        <>
          <div className={styles.chartWrap}>
            <svg
              className={styles.chart}
              role="img"
              aria-label={`Daily net order value and Meta spend from ${data.window.current.from} to ${data.window.current.to}`}
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              preserveAspectRatio="none"
            >
              {[0.25, 0.5, 0.75].map((ratio) => (
                <line
                  className={styles.gridLine}
                  key={ratio}
                  x1={PAD_X}
                  x2={WIDTH - PAD_X}
                  y1={PAD_Y + (HEIGHT - PAD_Y * 2) * ratio}
                  y2={PAD_Y + (HEIGHT - PAD_Y * 2) * ratio}
                />
              ))}
              {scale.min < 0 ? (
                <line
                  className={styles.zeroLine}
                  x1={PAD_X}
                  x2={WIDTH - PAD_X}
                  y1={zeroY}
                  y2={zeroY}
                />
              ) : null}
              <polyline className={styles.revenueLine} points={coordinates(revenue, scale)} />
              <polyline className={styles.spendLine} points={coordinates(spend, scale)} />
              {data.points.map((point, index) => {
                const usableWidth = WIDTH - PAD_X * 2;
                const x = data.points.length === 1 ? WIDTH / 2 : PAD_X + (index / (data.points.length - 1)) * usableWidth;
                const y = yCoordinate(point.commerce.netOrderValue, scale);
                return (
                  <circle
                    className={styles.point}
                    cx={x}
                    cy={y}
                    data-performance-date={point.date}
                    key={point.date}
                    r="2.2"
                  >
                    <title>{`${point.date}: ${formatMoney(point.commerce.netOrderValue, data.currency)} revenue · ${formatMoney(point.advertising.spend, data.currency)} spend · ${formatNumber(point.commerce.orders)} orders · MER ${formatRatio(point.blended.mer)}`}</title>
                  </circle>
                );
              })}
            </svg>
            <div className={styles.axis} aria-hidden="true">
              <span>{first ? shortDate(first.date) : ""}</span>
              <span>{last ? shortDate(last.date) : ""}</span>
            </div>
          </div>

          <div className={styles.summary}>
            <div><span>Window revenue</span><strong>{formatMoney(totalRevenue, data.currency)}</strong><small>{formatNumber(totalOrders)} orders</small></div>
            <div><span>Same-currency Meta spend</span><strong>{formatMoney(totalSpend, data.currency)}</strong><small>Provider-reported spend</small></div>
            <div><span>Window MER</span><strong>{formatRatio(blendedMer)}</strong><small>Backend-owned Shopify value ÷ Meta spend</small></div>
          </div>
        </>
      ) : (
        <div className="surface-loading">No daily performance points are available for this window.</div>
      )}
    </section>
  );
}
