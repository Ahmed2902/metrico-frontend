"use client";

import Link from "next/link";
import type { AnalyticsRange } from "@/modules/analytics/analytics.types";
import { getPixelBehaviorOverview } from "@/modules/pixel/pixel.api";
import type { PixelBehaviorMetrics } from "@/modules/pixel/pixel.types";
import { useSession } from "@/modules/session/SessionProvider";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber } from "@/shared/lib/format";

export function HomeStorefrontFunnel({ range }: { range: AnalyticsRange }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const installed = store?.pixelInstallation?.status === "ACTIVE";
  const rangeKey = `${range.from ?? "auto"}:${range.to ?? "auto"}:${range.days ?? 30}`;
  const resource = useApiResource(
    storeId && installed ? `home-storefront-funnel:${storeId}:${rangeKey}` : null,
    () => getPixelBehaviorOverview(storeId!, range),
  );

  return (
    <ChartCard
      className="home-storefront-funnel-card"
      eyebrow="Storefront"
      title="Sessions funnel"
      description="Observed Pixel sessions flowing from visit to product, cart, checkout and linked purchase."
      action={<Link className="text-action" href={scopedHref("/app/behavior", range)}>Open Pixels →</Link>}
    >
      {!installed ? (
        <StatePanel title="Metrico Pixel is not active." description="Connect the Pixel to add first-party storefront conversion flow to Overview." action={<Link className="secondary-button" href="/app/integrations">Pixel setup</Link>} />
      ) : resource.error ? (
        <StatePanel tone="error" title="Storefront funnel could not be loaded." description={resource.error} action={<button className="secondary-button" type="button" onClick={() => void resource.reload()}>Retry</button>} />
      ) : resource.loading && !resource.data ? (
        <div className="home-storefront-loading" role="status"><span /><span /><span /><span /><span /></div>
      ) : resource.data ? (
        <StorefrontRibbon current={resource.data.current} />
      ) : (
        <div className="v3-chart-empty">No storefront session evidence is available for this period.</div>
      )}
    </ChartCard>
  );
}

function StorefrontRibbon({ current }: { current: PixelBehaviorMetrics }) {
  const stages = [
    { label: "Sessions", value: current.sessions },
    { label: "Viewed product", value: current.productViewSessions },
    { label: "Added to cart", value: current.addToCartSessions },
    { label: "Checkout", value: current.checkoutStartSessions },
    { label: "Purchased", value: current.linkedPurchaseSessions },
  ];
  const base = Math.max(1, stages[0]!.value);
  const x = [30, 195, 360, 525, 690];
  const centerY = 118;
  const maxHalf = 82;
  const halfHeights = stages.map((stage, index) => {
    const rate = Math.max(0, Math.min(1, stage.value / base));
    return index === 0 ? maxHalf : Math.max(8, 10 + rate * (maxHalf - 10));
  });
  const top = x.map((xValue, index) => ({ x: xValue, y: centerY - halfHeights[index]! }));
  const bottom = x.map((xValue, index) => ({ x: xValue, y: centerY + halfHeights[index]! }));
  const ribbon = `${smooth(top)} ${smooth([...bottom].reverse()).replace(/^M/, "L")} Z`;

  return (
    <div className="home-storefront-ribbon">
      <div className="home-storefront-summary">
        <div><span>Conversion rate</span><strong>{percent(current.linkedPurchaseRate)}</strong></div>
        <div><span>Cart rate</span><strong>{percent(current.addToCartRate)}</strong></div>
        <div><span>Checkout reach</span><strong>{percent(current.checkoutStartRate)}</strong></div>
      </div>
      <div className="home-storefront-plot">
        <svg viewBox="0 0 720 236" role="img" aria-label={stages.map((stage) => `${stage.label}: ${formatNumber(stage.value)}`).join(", ")}>
          <defs>
            <linearGradient id="homeStorefrontRibbon" x1="0" x2="1">
              <stop offset="0%" stopColor="#28b8ff" stopOpacity=".96" />
              <stop offset="58%" stopColor="#1499ef" stopOpacity=".9" />
              <stop offset="100%" stopColor="#0a78d0" stopOpacity=".86" />
            </linearGradient>
            <linearGradient id="homeStorefrontRibbonSoft" x1="0" x2="1">
              <stop offset="0%" stopColor="#bdeaff" stopOpacity=".9" />
              <stop offset="100%" stopColor="#72c9ff" stopOpacity=".3" />
            </linearGradient>
          </defs>
          {x.map((xValue) => <line key={xValue} x1={xValue} x2={xValue} y1="18" y2="214" className="home-storefront-grid" />)}
          <path d={ribbon} fill="url(#homeStorefrontRibbonSoft)" />
          <path d={ribbon} fill="url(#homeStorefrontRibbon)" opacity=".72" />
          {[10, 22, 34, 46].map((offset) => {
            const innerTop = top.map((point, index) => ({ x: point.x, y: centerY - Math.max(4, halfHeights[index]! - offset) }));
            const innerBottom = bottom.map((point, index) => ({ x: point.x, y: centerY + Math.max(4, halfHeights[index]! - offset) }));
            const path = `${smooth(innerTop)} ${smooth([...innerBottom].reverse()).replace(/^M/, "L")}`;
            return <path key={offset} d={path} fill="none" stroke="rgba(255,255,255,.42)" strokeWidth="1.5" />;
          })}
          {stages.map((stage, index) => (
            <g key={stage.label}>
              <circle cx={x[index]} cy={centerY} r="18" fill="rgba(9,25,38,.78)" />
              <text x={x[index]} y={centerY + 4} textAnchor="middle" className="home-storefront-rate">{index === 0 ? "100%" : percent(stage.value / base, 0)}</text>
            </g>
          ))}
        </svg>
        <div className="home-storefront-labels">
          {stages.map((stage) => (
            <div key={stage.label}><strong>{formatNumber(stage.value)}</strong><span>{stage.label}</span></div>
          ))}
        </div>
      </div>
    </div>
  );
}

type Point = { x: number; y: number };

function smooth(points: Point[]) {
  if (!points.length) return "";
  if (points.length === 1) return `M${points[0]!.x},${points[0]!.y}`;
  let path = `M${points[0]!.x},${points[0]!.y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index]!;
    const next = points[index + 1]!;
    const midpoint = (current.x + next.x) / 2;
    path += ` C${midpoint},${current.y} ${midpoint},${next.y} ${next.x},${next.y}`;
  }
  return path;
}

function percent(value: number | null, digits = 1) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(digits)}%`;
}

function scopedHref(path: string, range: AnalyticsRange) {
  const params = new URLSearchParams();
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
  }
  if (range.days != null) {
    params.set("days", String(range.days));
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
