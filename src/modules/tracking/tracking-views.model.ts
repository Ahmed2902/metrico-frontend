import type { Channel, PlatformDelivery, TrackingDetail } from "@/modules/demo-data/types";
import type { ProviderHealth, DeliveryHealth } from "./delivery-health.api";
import type { Attribution, DeviceBreakdown, Funnel } from "./storefront.api";
import { deviceModel, isDevicesModel, type DevicesModel } from "./device-breakdown.model";
export { isDevicesModel, type DevicesModel };
import { STATE_LABEL, isLive, reasonList } from "./delivery-health.model";
import { adChannel, money, pathText } from "./storefront.model";

/* One set of view models for the Tracking cards and charts. The demo store and the real store both build these and hand them to the same components, so
   live looks like the demo. A figure that is not known is null (shown as Unknown), and a platform that is not set up keeps its card. */

export const CH_COLOR: Record<string, string> = { meta: "var(--mx-chart-1)", tiktok: "var(--mx-chart-4)", google: "var(--mx-chart-2)" };
export const sourceChannel = (src: string): Channel | null => (/meta|facebook|instagram/i.test(src) ? "meta" : /tiktok/i.test(src) ? "tiktok" : /google/i.test(src) ? "google" : null);
const PROVIDER_CHANNEL = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;

export type Badge = { tone: "success" | "warning" | "neutral" | "info" | "danger"; text: string };

export type PlatformCardModel = {
  platform: Channel; label: string; badge: Badge; /** Machine-readable health for styling and tests. */ health: string; note: string | null;
  /** False when nothing is sent to this platform: the figures are Unknown and the card says why. */
  setUp: boolean;
  sent: number | null; accepted: number | null; failed: number | null;
  shopifyOrders: number | null; gapRate: number | null;
  matchLabel: string; match: { kind: "unknown" } | { kind: "number"; value: number; text: string };
  lastFailure: string | null; failureLabel: string;
  action: { href: string; label: string } | null;
};

const HEALTH = { healthy: { tone: "success", text: "Healthy" }, attention: { tone: "warning", text: "Needs attention" }, delayed: { tone: "warning", text: "Delayed" } } as const;
export function demoPlatformCard(p: PlatformDelivery): PlatformCardModel {
  return {
    platform: p.platform, label: p.label, badge: HEALTH[p.health], health: p.health, note: p.healthNote ?? null, setUp: true,
    sent: p.sent, accepted: p.accepted, failed: p.failed, shopifyOrders: p.shopifyOrders, gapRate: p.gapPct,
    matchLabel: p.matchQualityLabel, match: p.matchQuality.kind === "number" && p.matchQuality.value != null ? { kind: "number", value: p.matchQuality.value, text: p.platform === "google" ? `${(p.matchQuality.value * 100).toFixed(1)}%` : p.matchQuality.value.toFixed(1) } : { kind: "unknown" },
    lastFailure: p.lastFailure, failureLabel: "Last failure", action: null,
  };
}

/** Sent counts every purchase handed to the platform: accepted, failed and still waiting. */
export const sentOf = (p: ProviderHealth) => p.purchases.accepted + p.purchases.failed + p.purchases.inFlight;
export function liveBadge(p: ProviderHealth): Badge {
  if (p.state === "LIVE") return p.alerts.length ? { tone: "warning", text: "Needs attention" } : { tone: "success", text: "Healthy" };
  const s = STATE_LABEL[p.state];
  return { tone: s.tone, text: p.state === "NO_DESTINATION" ? "Not set up" : s.text };
}
export function livePlatformCard(p: ProviderHealth): PlatformCardModel {
  const setUp = p.state !== "NO_DESTINATION";
  const c = p.purchases, g = p.purchaseGap;
  const coverage = Object.values(p.match.coverage).filter((v): v is number => v !== null);
  return {
    platform: PROVIDER_CHANNEL[p.provider], label: p.displayLabel, badge: liveBadge(p), health: p.state === "LIVE" ? (p.alerts.length ? "attention" : "healthy") : p.state.toLowerCase(), note: STATE_LABEL[p.state].explain, setUp,
    sent: setUp ? sentOf(p) : null, accepted: setUp ? c.accepted : null, failed: setUp ? c.failed : null,
    shopifyOrders: setUp && g.state === "KNOWN" ? g.shopifyOrders : null, gapRate: setUp && g.state === "KNOWN" ? g.gapRate : null,
    matchLabel: p.match.label,
    match: setUp && p.match.state === "KNOWN" && coverage.length ? { kind: "number", value: coverage.reduce((a, b) => a + b, 0) / coverage.length, text: `${(coverage.reduce((a, b) => a + b, 0) / coverage.length * 100).toFixed(0)}%` } : { kind: "unknown" },
    lastFailure: setUp && c.failed ? `${reasonList(c.failedByReason) || "reason not recorded"}` : null, failureLabel: "Why they failed",
    action: setUp ? null : { href: "/app/integrations", label: "Set up in Connections" },
  };
}

export type DeliveryChartModel = { dates: string[]; metrics: { key: string; label: string; color: string; values: number[]; sent: number; accepted: number; failed: number }[] };
export function demoChart(delivery: PlatformDelivery[]): DeliveryChartModel {
  return { dates: delivery[0]?.daily.map((d) => d.date) ?? [], metrics: delivery.map((p) => ({ key: p.platform, label: p.label, color: CH_COLOR[p.platform] ?? "var(--mx-chart-1)", values: p.daily.map((d) => d.sent), sent: p.sent, accepted: p.accepted, failed: p.failed })) };
}
/** Only platforms that are set up are drawn. Days a platform has no record for are 0 sent, which is a real zero (nothing was queued that day). */
/** Every YYYY-MM-DD from `from` to `to`, inclusive. A period of more than a year is not expanded. */
export function daysBetween(from: string, to: string): string[] {
  const a = Date.parse(`${from}T00:00:00Z`), b = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a || (b - a) / 86_400_000 > 400) return [];
  const out: string[] = [];
  for (let t = a; t <= b; t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}
export function liveChart(d: DeliveryHealth): DeliveryChartModel {
  const set = d.providers.filter((p) => p.state !== "NO_DESTINATION");
  // Every day of the period is on the axis, so a platform that has a destination but sent nothing on a day shows that quiet day (0 events) instead of the card saying it has nothing to chart.
  const dates = [...new Set([...daysBetween(d.range.from, d.range.to), ...set.flatMap((p) => p.series.filter((s) => s.eventName === "PURCHASE").map((s) => s.date))])].sort();
  return {
    dates,
    metrics: set.map((p) => {
      const byDate = new Map(p.series.filter((s) => s.eventName === "PURCHASE").map((s) => [s.date, s.accepted + s.failed + s.inFlight]));
      return { key: PROVIDER_CHANNEL[p.provider], label: p.displayLabel, color: CH_COLOR[PROVIDER_CHANNEL[p.provider]] ?? "var(--mx-chart-1)", values: dates.map((x) => byDate.get(x) ?? 0), sent: sentOf(p), accepted: p.purchases.accepted, failed: p.purchases.failed };
    }),
  };
}
export { isLive };

export type FunnelVisualModel = {
  steps: { label: string; value: number }[];
  /** Sessions by device: plain rows (the demo), the real breakdown, or why there is none (the card says Not captured). */
  devices: { label: string; sessions: number }[] | DevicesModel | { reason: string };
  sources: { label: string; sessions: number }[];
  totalSessions: number;
};
export function demoFunnelVisual(t: TrackingDetail): FunnelVisualModel {
  const f = t.funnel.total;
  return {
    steps: [{ label: "Sessions", value: f.sessions }, { label: "Product views", value: f.productViews }, { label: "Added to cart", value: f.addToCart }, { label: "Reached checkout", value: f.checkout }, { label: "Purchases", value: f.purchases }],
    devices: t.funnel.byDevice.map((r) => ({ label: r.label, sessions: r.sessions })), sources: t.funnel.bySource.map((r) => ({ label: r.label, sessions: r.sessions })), totalSessions: f.sessions,
  };
}
export function liveFunnelVisual(f: Funnel, devices: DeviceBreakdown | null = null): FunnelVisualModel {
  const t = f.totals;
  return {
    steps: [{ label: "Sessions", value: t.sessions }, { label: "Viewed a product", value: t.productViewSessions }, { label: "Added to cart", value: t.addToCartSessions }, { label: "Started checkout", value: t.checkoutStartedSessions }, { label: "Linked to a Shopify order", value: t.purchaseSessions }],
    devices: devices ? deviceModel(devices) : { reason: f.byDevice.reason }, sources: f.bySource.map((r) => ({ label: r.label, sessions: r.sessions })), totalSessions: t.sessions,
  };
}

export type AttributionModel = {
  /** Orders by first-party source. */
  sources: { key: string; label: string; orders: number; revenue: number | null; tiedToAd: boolean | null }[];
  paths: { state: "available"; rows: { path: string; orders: number; multiTouch: boolean }[] } | { state: "plan"; plan: string };
  compare: { key: string; label: string; channel: Channel | null; firstParty: number | null; platform: number | null; difference: number | null; connected: boolean }[];
  money: (n: number) => string;
};
export function demoAttribution(t: TrackingDetail): AttributionModel {
  const a = t.attribution;
  return {
    money: (n) => `EGP ${Math.round(n).toLocaleString("en-US")}`,
    sources: a.bySource.map((r) => ({ key: r.source, label: r.source, orders: r.orders, revenue: r.revenue, tiedToAd: r.attributed })),
    paths: { state: "available", rows: a.paths.map((r) => ({ path: r.path, orders: r.orders, multiTouch: r.multiTouch })) },
    compare: a.compare.map((r) => ({ key: r.channel, label: r.channel, channel: sourceChannel(r.channel), firstParty: r.firstPartyOrders, platform: r.platformReported, difference: r.difference, connected: true })),
  };
}
export function liveAttribution(a: Attribution): AttributionModel {
  const fp = a.firstParty;
  return {
    money: (n) => money(n, a.currency),
    sources: fp.sources.map((r) => ({ key: r.key, label: r.label, orders: r.orders, revenue: r.revenue, tiedToAd: r.paid })),
    paths: fp.paths.state === "PLAN_REQUIRED" ? { state: "plan", plan: fp.paths.requiredPlan } : { state: "available", rows: fp.paths.items.map((r) => ({ path: pathText(r.steps), orders: r.orders, multiTouch: r.steps.length > 1 })) },
    compare: a.platformReported.channels.map((c) => {
      const fo = c.firstPartyCredited.orders, po = c.providerReported.purchases;
      return { key: c.provider, label: c.displayLabel, channel: sourceChannel(c.provider === "GOOGLE_ADS" ? "google" : c.provider), firstParty: fo, platform: po, difference: fo !== null && po !== null && fo > 0 ? (po - fo) / fo : null, connected: c.connected };
    }),
  };
}
export { adChannel };
