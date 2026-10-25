"use client";

import { useId } from "react";
import type { PixelBehaviorMetrics } from "@/modules/pixel/pixel.types";
import { ReportPanel } from "@/shared/components/merchant/Workspace";
import { formatNumber } from "@/shared/lib/format";

type Point = { x: number; y: number };
function curve(points: Point[]) {
  return points.reduce((path, point, i) => {
    const previous = points[i - 1];
    return previous
      ? `${path} C${(previous.x + point.x) / 2},${previous.y} ${(previous.x + point.x) / 2},${point.y} ${point.x},${point.y}`
      : `M${point.x},${point.y}`;
  }, "");
}
function percent(value: number | null) {
  return value == null || !Number.isFinite(value)
    ? "—"
    : `${(value * 100).toFixed(1)}%`;
}

/** A store-wide session cohort. Purchases are linked checkouts, never Shopify order totals. */
export function StorefrontFunnel({
  current,
  comparison,
}: {
  current: PixelBehaviorMetrics;
  comparison?: PixelBehaviorMetrics;
}) {
  const id = useId().replaceAll(":", "");
  const stages = [
    { label: "Visits", value: current.sessions },
    { label: "Viewed product", value: current.productViewSessions },
    { label: "Added to cart", value: current.addToCartSessions },
    { label: "Reached checkout", value: current.checkoutStartSessions },
    { label: "Linked purchase", value: current.linkedPurchaseSessions },
  ];
  const conversion =
    current.sessions > 0
      ? current.linkedPurchaseSessions / current.sessions
      : null;
  const previous =
    comparison && comparison.sessions > 0
      ? comparison.linkedPurchaseSessions / comparison.sessions
      : null;
  const change =
    conversion != null && previous != null
      ? (conversion - previous) * 100
      : null;
  const heights = stages.map((stage) =>
    current.sessions > 0
      ? Math.min(1, Math.max(0, stage.value) / current.sessions) * 76
      : 0,
  );
  const top = heights.map((half, i) => ({ x: 75 + i * 150, y: 90 - half }));
  const bottom = heights.map((half, i) => ({ x: 75 + i * 150, y: 90 + half }));
  const ribbon = `${curve(top)} ${curve([...bottom].reverse()).replace(/^M/, "L")} Z`;
  return (
    <ReportPanel
      title="Storefront funnel"
      description="All store visits in this period"
    >
      <div className="storefront-funnel-summary">
        <div>
          <span>Visit-to-purchase rate</span>
          <strong>{percent(conversion)}</strong>
        </div>
        {change != null ? (
          <p data-tone={change >= 0 ? "positive" : "negative"}>
            {change > 0 ? "+" : ""}
            {change.toFixed(1)} percentage points{" "}
            <span>vs previous period</span>
          </p>
        ) : (
          <p>No previous-period comparison</p>
        )}
      </div>
      <div
        className="storefront-funnel-scroll"
        tabIndex={0}
        aria-label="Storefront funnel stages"
      >
        <div className="storefront-funnel-plot">
          <ol className="storefront-funnel-counts">
            {stages.map((stage) => (
              <li key={stage.label}>
                <strong>{formatNumber(stage.value)}</strong>
                <span>{stage.label}</span>
              </li>
            ))}
          </ol>
          <svg
            viewBox="0 0 750 180"
            preserveAspectRatio="none"
            role="img"
            aria-label={stages
              .map((s) => `${s.label}: ${formatNumber(s.value)}`)
              .join(", ")}
          >
            <defs>
              <linearGradient id={`funnel-${id}`} x1="0" x2="1">
                <stop
                  offset="0%"
                  stopColor="var(--chart-1)"
                  stopOpacity=".72"
                />
                <stop
                  offset="100%"
                  stopColor="var(--chart-1)"
                  stopOpacity=".95"
                />
              </linearGradient>
              <clipPath id={`funnel-clip-${id}`}>
                <path d={ribbon} />
              </clipPath>
            </defs>
            {[150, 300, 450, 600].map((x) => (
              <line
                key={x}
                x1={x}
                x2={x}
                y1="0"
                y2="180"
                className="storefront-funnel-divider"
              />
            ))}
            <path d={ribbon} fill={`url(#funnel-${id})`} />
            <g clipPath={`url(#funnel-clip-${id})`}>
              {[-0.75, -0.5, -0.25, 0.25, 0.5, 0.75].map((fraction) => (
                <path
                  key={fraction}
                  d={curve(
                    heights.map((height, i) => ({
                      x: 75 + i * 150,
                      y: 90 + height * fraction,
                    })),
                  )}
                  className="storefront-funnel-strand"
                />
              ))}
            </g>
            {stages.map((stage, i) => (
              <g key={stage.label}>
                <rect
                  x={i * 150 + 43}
                  y="78"
                  width="64"
                  height="24"
                  rx="12"
                  className="storefront-funnel-pill"
                />
                <text
                  x={i * 150 + 75}
                  y="94"
                  textAnchor="middle"
                  className="storefront-funnel-rate"
                >
                  {percent(
                    current.sessions > 0
                      ? stage.value / current.sessions
                      : null,
                  )}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </div>
      <p className="storefront-funnel-caption">
        Each percentage is a share of all visits. Purchases count visits linked
        to an order.
      </p>
    </ReportPanel>
  );
}
