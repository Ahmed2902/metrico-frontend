"use client";

import { useId } from "react";
import { useElementWidth } from "@/shared/hooks/useElementWidth";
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
  const { ref, width } = useElementWidth();
  const xFor = (i: number) => width * ((i + 0.5) / 5);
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
      ? stage.value > 0
        ? 10 + Math.min(1, Math.max(0, stage.value) / current.sessions) * 72
        : 0
      : 0,
  );
  const top = heights.map((half, i) => ({ x: xFor(i), y: 100 - half }));
  const bottom = heights.map((half, i) => ({ x: xFor(i), y: 100 + half }));
  const ribbon = `${curve(top)} ${curve([...bottom].reverse()).replace(/^M/, "L")} Z`;
  return (
    <ReportPanel
      title="Storefront funnel"
      description="All store visits in this period"
    >
      <div className="storefront-funnel-layout">
        <div className="storefront-funnel-summary">
          <div>
            <span>Visit-to-purchase rate</span>
            <strong>{percent(conversion)}</strong>
          </div>
          <div>
            <span>Cart rate</span>
            <strong>
              {percent(
                current.sessions > 0
                  ? current.addToCartSessions / current.sessions
                  : null,
              )}
            </strong>
          </div>
          <div>
            <span>Checkout reach</span>
            <strong>
              {percent(
                current.sessions > 0
                  ? current.checkoutStartSessions / current.sessions
                  : null,
              )}
            </strong>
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
          <div ref={ref} className="storefront-funnel-plot">
            <svg
              viewBox={`0 0 ${width} 210`}
              role="img"
              aria-label={stages
                .map((s) => `${s.label}: ${formatNumber(s.value)}`)
                .join(", ")}
            >
              <defs>
                <linearGradient id={`funnel-${id}`} x1="0" x2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--funnel-start, #28b8ff)"
                    stopOpacity=".82"
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--funnel-end, #0a78d0)"
                    stopOpacity=".9"
                  />
                </linearGradient>
                <clipPath id={`funnel-clip-${id}`}>
                  <path d={ribbon} />
                </clipPath>
              </defs>
              {stages
                .map((_, i) => xFor(i))
                .map((x) => (
                  <line
                    key={x}
                    x1={x}
                    x2={x}
                    y1="0"
                    y2="200"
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
                        x: xFor(i),
                        y: 100 + height * fraction,
                      })),
                    )}
                    className="storefront-funnel-strand"
                  />
                ))}
              </g>
              {stages.map((stage, i) => (
                <g key={stage.label}>
                  <circle
                    cx={xFor(i)}
                    cy="100"
                    r="23"
                    className="storefront-funnel-pill"
                  />
                  <text
                    x={xFor(i)}
                    y="104"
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
            <ol className="storefront-funnel-counts">
              {stages.map((stage) => (
                <li key={stage.label}>
                  <strong>{formatNumber(stage.value)}</strong>
                  <span>{stage.label}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      <p className="storefront-funnel-caption">
        Each percentage is a share of all visits. Purchases count visits linked
        to an order.
      </p>
    </ReportPanel>
  );
}
