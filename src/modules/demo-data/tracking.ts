/* Tracking: event delivery to ad platforms, storefront funnel, sessions and attribution.
   Sessions are anonymous ids; no names, emails, IP addresses or exact locations. */
import { addDays, eachDay, type DemoOrder, type DemoWorld } from "./world";
import { inRange, ordersIn } from "./aggregate";
import { build as buildMetric, previousRange } from "./home-metrics";
import type { DeviceBreakdown, DeviceClass } from "@/modules/tracking/storefront.api";
import type { Channel, FunnelBoard, Num, Range, SessionDetail, SessionRow, TrackingDetail, UtmCampaigns } from "./types";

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
const SOURCE_NAME: Record<string, string> = { meta: "Meta", tiktok: "TikTok", google: "Google Ads", organic: "Organic", direct: "Direct" };
const PLATFORM_LABEL: Record<Channel, string> = { meta: "Meta", tiktok: "TikTok", google: "Google Ads" };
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
    return { id: `S-${String(60_000 + hash(key) % 19_999)}`, date: addDays(lastDay, -(hash(key + "d") % 6)), device: deviceOf(key), source: ["Meta", "TikTok", "Organic", "Direct", "Google Ads"][hash(key + "s") % 5]!, landing: ["/", "/collections/new", "/products/canvas-tote"][hash(key + "l") % 3]!, steps, durationMinutes: 1 + (hash(key + "d") % 9), order: null };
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


/** The visit threshold under which a row is marked "too few visits to judge". The demo store is small, so its threshold is too. */
const TOO_FEW_VISITS = 4000;
const GROUPS: { key: string; label: string; sources: string[] }[] = [
  { key: "paid", label: "Paid ads", sources: ["Meta", "TikTok", "Google Ads"] },
  { key: "free", label: "Organic and direct", sources: ["Organic", "Direct"] },
];

/** Sample UTM campaigns: each ad channel's visits shared between its campaigns by their usual spend, so they add up to the channel's visits. */
function utmCampaigns(w: DemoWorld, detail: TrackingDetail): UtmCampaigns {
  const SOURCE = { Meta: ["meta", "facebook", "paid_social"], TikTok: ["tiktok", "tiktok", "paid_social"], "Google Ads": ["google", "google", "cpc"] } as const;
  const items = Object.entries(SOURCE).flatMap(([label, [channel, source, medium]]) => {
    const row = detail.funnel.bySource.find((r) => r.label === label);
    const list = w.campaigns.filter((c) => c.channel === channel);
    const spend = list.reduce((s, c) => s + c.baseSpend, 0);
    if (!row || spend === 0) return [];
    const left = { visits: row.sessions, carts: row.addToCart, orders: row.purchases };
    return list.map((c, i) => {
      const part = (key: keyof typeof left, whole: number) => { const n = i === list.length - 1 ? left[key] : Math.min(left[key], Math.round((whole * c.baseSpend) / spend)); left[key] -= n; return n; };
      return { campaign: c.id.replace(/^c-/, "").replace(/-/g, "_"), source, medium, visits: part("visits", row.sessions), carts: part("carts", row.addToCart), orders: part("orders", row.purchases) };
    });
  }).sort((a, b) => b.visits - a.visits);
  return { taggedVisits: items.reduce((s, c) => s + c.visits, 0), totalVisits: detail.funnel.total.sessions, campaigns: items.length, items };
}

/* The store funnel as numbers in the shared shape. Step percentages use the funnel read's denominators (cart over visits, checkout over carts, orders over checkouts). The
   previous period is the same number of days before the range; unfinished checkouts are the checkouts that did not become orders, valued at the average order. */
export function buildFunnelBoard(w: DemoWorld, range: Range, detail: TrackingDetail): FunnelBoard {
  const prevDetail = buildTracking(w, previousRange(range));
  const t = detail.funnel.total, p = prevDetail.funnel.total;
  const hasPrev = p.sessions > 0;
  const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
  const pct = (a: number, b: number) => (b > 0 ? round((a / b) * 100, 1) : null);
  const m = (value: number | null, previous: number | null, goodWhen: "up" | "down" = "up", sources = ["SHOPIFY"]) => buildMetric({ value, previous: hasPrev ? previous : null, goodWhen, sources });
  const orders = live(w, range);
  const aov = orders.length ? orders.reduce((s, o) => s + o.subtotal - o.discount, 0) / orders.length : null;
  const prevOrders = live(w, previousRange(range));
  const prevAov = prevOrders.length ? prevOrders.reduce((s, o) => s + o.subtotal - o.discount, 0) / prevOrders.length : null;
  const unfinished = Math.max(0, t.checkout - t.purchases), unfinishedPrev = Math.max(0, p.checkout - p.purchases);
  const bosta = w.scenario === "bosta";
  const sent = orders.filter((o) => o.delivery !== "assumed-delivered" && o.delivery !== "cancelled");
  const delivered = sent.filter((o) => o.delivery === "delivered").length;
  const returned = sent.filter((o) => o.delivery === "refused" || o.delivery === "returned").length;
  const onTheWay = sent.filter((o) => o.delivery === "in-transit").length;
  const outcomeTotal = delivered + returned + onTheWay;
  const share = (n: number) => (outcomeTotal > 0 ? round((n / outcomeTotal) * 100, 1) : 0);

  // Where orders are lost: for each source, the visitors lost at each step, biggest first.
  const stepPairs: [string, keyof typeof t, keyof typeof t][] = [["visit to cart", "sessions", "addToCart"], ["cart to checkout", "addToCart", "checkout"], ["checkout to order", "checkout", "purchases"]];
  const leaks = detail.funnel.bySource.flatMap((r) => stepPairs.map(([label, from, to]) => ({ key: `${r.label}-${label}`, label: `${r.label}: ${label}`, lost: Math.max(0, (r[from] as number) - (r[to] as number)) }))).sort((a, b) => b.lost - a.lost).slice(0, 8);
  const leakTotal = leaks.reduce((s, l) => s + l.lost, 0);
  const row = (r: { label: string; sessions: number; addToCart: number; checkout: number; purchases: number }) => ({ key: r.label, label: r.label, sessions: r.sessions, cart: pct(r.addToCart, r.sessions), checkout: pct(r.checkout, r.addToCart), ordered: pct(r.purchases, r.checkout), tooFew: r.sessions < TOO_FEW_VISITS });
  const sourceRows = detail.funnel.bySource.map(row);
  const sessions = buildSessions(w, range);
  const sessionsPrev = buildSessions(w, previousRange(range));
  const mean = (list: number[]) => (list.length ? round(list.reduce((a, b) => a + b, 0) / list.length, 1) : null);
  const onePage = (list: typeof sessions) => (list.length ? round((list.filter((s) => s.steps === 1).length / list.length) * 100, 1) : null);

  return {
    visitToOrder: m(pct(t.purchases, t.sessions), pct(p.purchases, p.sessions)),
    steps: [
      { key: "visits", label: "Visits", count: m(t.sessions, p.sessions), rate: null },
      { key: "cart", label: "Added to cart", count: m(t.addToCart, p.addToCart), rate: m(pct(t.addToCart, t.sessions), pct(p.addToCart, p.sessions)) },
      { key: "checkout", label: "Reached checkout", count: m(t.checkout, p.checkout), rate: m(pct(t.checkout, t.addToCart), pct(p.checkout, p.addToCart)) },
      { key: "ordered", label: "Ordered", count: m(t.purchases, p.purchases), rate: m(pct(t.purchases, t.checkout), pct(p.purchases, p.checkout)) },
    ],
    unfinished: { count: m(unfinished, unfinishedPrev, "down"), value: aov === null ? m(null, null, "down") : buildMetric({ value: Math.round(unfinished * aov), previous: hasPrev && prevAov !== null ? Math.round(unfinishedPrev * prevAov) : null, goodWhen: "down", state: "ESTIMATED", sources: ["SHOPIFY"] }) },
    afterOrder: bosta ? {
      created: m(sent.length, null),
      outcomes: [{ key: "delivered", label: "Delivered", value: delivered, share: share(delivered) }, { key: "returned", label: "Returned", value: returned, share: share(returned) }, { key: "on-the-way", label: "On the way", value: onTheWay, share: share(onTheWay) }],
      returnRate: buildMetric({ value: outcomeTotal > 0 ? round((returned / outcomeTotal) * 100, 1) : null, previous: null, goodWhen: "down", sources: ["BOSTA"] }),
    } : null,
    lost: leaks.map((l) => ({ key: l.key, label: l.label, lost: buildMetric({ value: l.lost, previous: null, goodWhen: "down", sources: ["SHOPIFY"] }), share: leakTotal > 0 ? round((l.lost / leakTotal) * 100, 1) : 0 })),
    cancelled: null,
    channels: GROUPS.map((g) => {
      const members = detail.funnel.bySource.filter((r) => g.sources.includes(r.label));
      const total = members.reduce((a, r) => ({ label: g.label, sessions: a.sessions + r.sessions, addToCart: a.addToCart + r.addToCart, checkout: a.checkout + r.checkout, purchases: a.purchases + r.purchases }), { label: g.label, sessions: 0, addToCart: 0, checkout: 0, purchases: 0 });
      return { ...row(total), key: g.key, sources: members.map(row) };
    }).filter((g) => g.sources.length > 0),
    visits: {
      sessions: m(t.sessions, p.sessions),
      onePageShare: m(onePage(sessions), onePage(sessionsPrev), "down"),
      minutesPerVisit: m(mean(sessions.map((s) => s.durationMinutes)), mean(sessionsPrev.map((s) => s.durationMinutes))),
      pagesPerVisit: m(mean(sessions.map((s) => s.steps)), mean(sessionsPrev.map((s) => s.steps))),
    },
    campaigns: utmCampaigns(w, detail),
  };
}
