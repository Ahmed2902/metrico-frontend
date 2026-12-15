/* Tracking: event delivery to ad platforms, storefront funnel, sessions and attribution.
   Sessions are anonymous ids; no names, emails, IP addresses or exact locations. */
import { addDays, eachDay, type DemoOrder, type DemoWorld } from "./world";
import { inRange, ordersIn } from "./aggregate";
import type { DeviceBreakdown, DeviceClass } from "@/modules/tracking/storefront.api";
import type { Channel, Num, Range, SessionDetail, SessionRow, TrackingDetail } from "./types";

const hash = (text: string) => { let h = 11; for (const ch of text) h = (h * 37 + ch.charCodeAt(0)) >>> 0; return h; };
const DEVICES = ["Mobile", "Desktop", "Tablet"] as const;
const deviceOf = (key: string) => { const n = hash(key) % 100; return n < 68 ? "Mobile" : n < 96 ? "Desktop" : "Tablet"; };
const CLASS_OF = { Mobile: "MOBILE", Desktop: "DESKTOP", Tablet: "TABLET" } as const;
/** Device capture began 30 days before the last day of data. Sessions from before that have no device class: they are "not captured", never a device and never 0. */
const CAPTURE_DAYS = 30;
const SESSIONS_PER_PURCHASE = 1 / 0.024;
/** The same shape as GET /v1/stores/:storeId/pixel/analytics/devices: the four classes in order, UNKNOWN for a browser that sent nothing readable, and not-captured sessions on their own. */
function deviceBreakdown(w: DemoWorld, orders: DemoOrder[]): DeviceBreakdown {
  const captureStart = addDays(w.today, -(CAPTURE_DAYS - 1));
  const captured = orders.filter((o) => o.date >= captureStart);
  const earlier = orders.filter((o) => o.date < captureStart);
  const count = (cls: DeviceClass) => captured.filter((o) => CLASS_OF[deviceOf(o.id)] === cls).length;
  const sessionsOf = (purchases: number) => Math.round(purchases * SESSIONS_PER_PURCHASE);
  const devices: DeviceBreakdown["devices"] = (["MOBILE", "TABLET", "DESKTOP"] as const).map((deviceClass) => ({ deviceClass, sessions: sessionsOf(count(deviceClass)), linkedPurchaseSessions: count(deviceClass) }));
  devices.push({ deviceClass: "UNKNOWN", sessions: Math.round(devices.reduce((s, d) => s + d.sessions, 0) * 0.01), linkedPurchaseSessions: 0 });
  const notCaptured = { sessions: sessionsOf(earlier.length), linkedPurchaseSessions: earlier.length };
  return { devices, notCaptured, totalSessions: devices.reduce((s, d) => s + d.sessions, 0) + notCaptured.sessions };
}
const SOURCE_NAME: Record<string, string> = { meta: "Meta", tiktok: "TikTok", google: "Google Ads (Beta)", organic: "Organic", direct: "Direct" };
const PLATFORM_LABEL: Record<Channel, string> = { meta: "Meta", tiktok: "TikTok", google: "Google Ads (Beta)" };
/** Share of Shopify orders each platform receives as purchase events, and the share it rejects. */
const DELIVERY: Record<Channel, { sent: number; failed: number }> = { meta: { sent: 0.97, failed: 0.02 }, tiktok: { sent: 0.9, failed: 0.07 }, google: { sent: 0.94, failed: 0.03 } };
const FAILURE: Record<Channel, string> = { meta: "Missing customer information parameters on a purchase event", tiktok: "Duplicate event_id rejected", google: "Conversion action not found for one event" };

const live = (w: DemoWorld, r: Range) => ordersIn(w, r).filter((o) => !o.cancelled);

export function buildTracking(w: DemoWorld, range: Range): TrackingDetail {
  const orders = live(w, range);
  const days = eachDay(range.from, range.to);
  const perDay = days.map((d) => ({ date: d, orders: orders.filter((o) => o.date === d).length }));
  const delivery = (["meta", "tiktok", "google"] as Channel[]).map((platform) => {
    const rate = DELIVERY[platform];
    const stale = w.scenario === "bosta" && platform === "tiktok";
    const daily = perDay.map((p) => {
      const sent = Math.round(p.orders * rate.sent);
      const failed = Math.round(sent * rate.failed);
      return { date: p.date, sent, failed };
    });
    const sent = daily.reduce((s, d) => s + d.sent, 0);
    const failed = daily.reduce((s, d) => s + d.failed, 0);
    const match: Num = platform === "meta" ? { kind: "number", value: 7.4 } : platform === "google" ? { kind: "number", value: 0.86 } : { kind: "unknown" };
    return {
      platform, label: PLATFORM_LABEL[platform], sent, accepted: sent - failed, failed,
      matchQuality: match,
      matchQualityLabel: platform === "meta" ? "Event match quality (out of 10)" : platform === "google" ? "Enhanced conversions match rate" : "Not reported by TikTok",
      shopifyOrders: orders.length,
      gapPct: orders.length ? (orders.length - sent) / orders.length : null,
      lastFailure: failed > 0 ? FAILURE[platform] : null,
      health: stale ? ("delayed" as const) : failed / Math.max(1, sent) > 0.05 ? ("attention" as const) : ("healthy" as const),
      healthNote: stale ? "Events are arriving more than 26 hours late" : undefined,
      daily,
    };
  });

  const sessionsTotal = Math.round(orders.length / 0.024);
  const bySource = new Map<string, number>();
  const byDevice = new Map<string, number>();
  for (const o of orders) { bySource.set(o.source, (bySource.get(o.source) ?? 0) + 1); byDevice.set(deviceOf(o.id), (byDevice.get(deviceOf(o.id)) ?? 0) + 1); }
  const steps = (purchases: number, share: number) => {
    const sessions = Math.round(purchases / 0.024) || 0;
    return { sessions, productViews: Math.round(sessions * 0.58), addToCart: Math.round(sessions * 0.11), checkout: Math.round(sessions * 0.05), purchases, share };
  };
  const funnel = { total: { ...steps(orders.length, 1), sessions: sessionsTotal } };
  const sourceRows = [...bySource.entries()].sort((a, b) => b[1] - a[1]).map(([s, n]) => ({ label: SOURCE_NAME[s] ?? s, ...steps(n, n / Math.max(1, orders.length)) }));
  const deviceRows = DEVICES.map((d) => ({ label: d, ...steps(byDevice.get(d) ?? 0, (byDevice.get(d) ?? 0) / Math.max(1, orders.length)) }));

  // First-party attribution next to what the platforms say they drove.
  const channels: Channel[] = ["meta", "tiktok", "google"];
  const firstParty = channels.map((c) => {
    const mine = orders.filter((o) => o.source === c);
    const reported = w.adDays.filter((d) => inRange(d.date, range) && w.campaigns.find((x) => x.id === d.campaignId)?.channel === c).reduce((s, d) => s + d.purchases, 0);
    return { channel: PLATFORM_LABEL[c], firstPartyOrders: mine.length, platformReported: reported, difference: mine.length ? (reported - mine.length) / mine.length : null };
  });
  const bySourceRows = [...bySource.entries()].map(([s, n]) => ({ source: SOURCE_NAME[s] ?? s, orders: n, revenue: orders.filter((o) => o.source === s).reduce((t, o) => t + o.subtotal - o.discount, 0), attributed: s !== "organic" && s !== "direct" })).sort((a, b) => b.orders - a.orders);
  const history = new Map<string, DemoOrder[]>();
  for (const o of w.orders) if (!o.cancelled) history.set(o.customer, [...(history.get(o.customer) ?? []), o]);
  const paths = new Map<string, number>();
  for (const o of orders) {
    const prior = (history.get(o.customer) ?? []).filter((x) => x.id <= o.id);
    const path = prior.length > 1 ? [...new Set([prior[0]!.source, prior.at(-1)!.source])].map((s) => SOURCE_NAME[s] ?? s).join(" → ") : SOURCE_NAME[o.source] ?? o.source;
    paths.set(path, (paths.get(path) ?? 0) + 1);
  }
  const pathRows = [...paths.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([path, orders]) => ({ path, orders, multiTouch: path.includes("→") }));

  return { delivery, funnel: { ...funnel, bySource: sourceRows, byDevice: deviceRows, devices: deviceBreakdown(w, orders) }, attribution: { bySource: bySourceRows, paths: pathRows, compare: firstParty } };
}

const STEP_NAMES = ["Landed", "Viewed a product", "Added to cart", "Started checkout", "Purchased"];

export function buildSessions(w: DemoWorld, range: Range): SessionRow[] {
  const purchases = live(w, range).slice(-45).map((o) => {
    const id = `S-${String(80_000 + hash(o.id) % 19_999)}`;
    return { id, date: o.date, device: deviceOf(o.id), source: SOURCE_NAME[o.source] ?? o.source, landing: ["/", "/collections/new", "/products/linen-shirt", "/collections/sale"][hash(o.id + "l") % 4]!, steps: 5, durationMinutes: 4 + (hash(o.id + "d") % 19), order: o.id };
  });
  const lastDay = range.to;
  const visits: SessionRow[] = Array.from({ length: 30 }, (_, i) => {
    const key = `visit-${range.to}-${i}`;
    const steps = 1 + (hash(key) % 4);
    return { id: `S-${String(60_000 + hash(key) % 19_999)}`, date: addDays(lastDay, -(hash(key + "d") % 6)), device: deviceOf(key), source: ["Meta", "TikTok", "Organic", "Direct", "Google Ads (Beta)"][hash(key + "s") % 5]!, landing: ["/", "/collections/new", "/products/canvas-tote"][hash(key + "l") % 3]!, steps, durationMinutes: 1 + (hash(key + "d") % 9), order: null };
  });
  const rows = [...purchases, ...visits];
  const seen = new Set<string>();
  return rows.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 60);
}

export function buildSessionDetail(w: DemoWorld, range: Range, id: string): SessionDetail | null {
  const row = buildSessions(w, range).find((s) => s.id === id);
  if (!row) return null;
  const base = 9 * 60 + (hash(id) % 600);
  const at = (minutes: number) => { const m = base + minutes; return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const events = STEP_NAMES.slice(0, row.steps).map((name, i) => ({ step: name, time: at(Math.round((row.durationMinutes / Math.max(1, row.steps)) * i)), page: i === 0 ? row.landing : i === 1 ? "/products/" + ["linen-shirt", "canvas-tote", "wool-scarf"][hash(id) % 3] : i === 2 ? "/cart" : i === 3 ? "/checkout" : "/thank-you" }));
  return { ...row, events, purchaseEventSent: row.order ? true : null };
}
