/* One deterministic demo world per scenario. Every area's response is derived from it by the
   same helper functions, so totals agree across screens (Home = Money = Reports = Ads).
   Synthetic only: customers are anonymous keys, never names, emails or phone numbers. */
import type { Channel, Scenario } from "./types";

export type Product = { id: string; title: string; price: number; /** Shopify unit cost. Null when the merchant has not entered one: shown as Unknown. */ cost: number | null; stock: number | null; leadTimeDays: number; safetyBufferDays: number; launchBias: number };
/** Cost used in totals when Shopify has none: 40% of price, labelled Estimated wherever it appears. */
export const FALLBACK_COST_SHARE = 0.4;
export const unitCostForTotals = (p: Product) => p.cost ?? Math.round(p.price * FALLBACK_COST_SHARE);
export type DeliveryOutcome = "assumed-delivered" | "delivered" | "refused" | "returned" | "in-transit" | "cancelled";
export type DemoOrder = {
  id: string; date: string; customer: string; lines: { productId: string; qty: number }[];
  subtotal: number; discount: number; shippingCharged: number; total: number;
  gateway: "shopify_payments" | "cod"; source: Channel | "organic" | "direct";
  cancelled: boolean; refund: number; delivery: DeliveryOutcome; courierFee: number;
};
export type AdDay = { date: string; campaignId: string; spend: number; clicks: number; impressions: number; purchases: number; reportedRevenue: number };
export type Campaign = { id: string; name: string; channel: Channel; baseSpend: number; roas: number };
export type Creative = { id: string; campaignId: string; /** Product the ad shows. */ productId: string; video: boolean; name: string; channel: Channel; share: number; frequency: number; ctrChangePct: number };
export type DemoWorld = {
  scenario: Scenario; today: string; start: string;
  products: Product[]; orders: DemoOrder[]; campaigns: Campaign[]; adDays: AdDay[]; creatives: Creative[];
};

export const REGIONS = ["Cairo", "Giza", "Alexandria", "Delta", "Upper Egypt"] as const;
export type Region = (typeof REGIONS)[number];
/** Synthetic region per anonymous customer key. */
export function regionOf(customer: string): Region {
  let h = 0;
  for (const ch of customer) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return REGIONS[h % REGIONS.length]!;
}

export const WORLD_DAYS = 150;
export const OPERATING_COST_PER_MONTH = 24_000;
export const ONE_OFF_COST = { name: "Photo shoot", amount: 3_500, daysAgo: 20 };

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function addDays(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}
export function eachDay(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

const PRODUCTS: Omit<Product, "launchBias" | "leadTimeDays" | "safetyBufferDays">[] = [
  { id: "p-linen-shirt", title: "Linen shirt", price: 890, cost: 380, stock: 140 },
  { id: "p-canvas-tote", title: "Canvas tote", price: 450, cost: 150, stock: 36 },
  { id: "p-wool-scarf", title: "Wool scarf", price: 620, cost: 260, stock: 12 },
  { id: "p-denim-jacket", title: "Denim jacket", price: 1450, cost: 700, stock: 58 },
  { id: "p-leather-belt", title: "Leather belt", price: 540, cost: 190, stock: 220 },
  { id: "p-cotton-tee", title: "Cotton tee", price: 320, cost: 110, stock: 410 },
  { id: "p-sun-hat", title: "Sun hat", price: 380, cost: 120, stock: 9 },
  { id: "p-sneakers", title: "Everyday sneakers", price: 1650, cost: 820, stock: 75 },
  { id: "p-silk-scarf", title: "Silk scarf", price: 980, cost: null, stock: null }, // inventory not tracked: stock is Unknown
  { id: "p-backpack", title: "Daily backpack", price: 1250, cost: 560, stock: 44 },
  { id: "p-socks", title: "Sock set", price: 210, cost: 70, stock: 300 },
  { id: "p-wallet", title: "Card wallet", price: 340, cost: 120, stock: 96 },
];

const CAMPAIGNS: Campaign[] = [
  { id: "c-meta-prospecting", name: "Meta: Prospecting, summer", channel: "meta", baseSpend: 1_400, roas: 2.4 },
  { id: "c-meta-retarget", name: "Meta: Retargeting", channel: "meta", baseSpend: 650, roas: 4.1 },
  { id: "c-meta-catalog", name: "Meta: Catalog sales", channel: "meta", baseSpend: 900, roas: 3.0 },
  { id: "c-tiktok-ugc", name: "TikTok: UGC videos", channel: "tiktok", baseSpend: 700, roas: 1.8 },
  { id: "c-tiktok-spark", name: "TikTok: Spark ads", channel: "tiktok", baseSpend: 450, roas: 2.1 },
  { id: "c-google-search", name: "Google: Brand search", channel: "google", baseSpend: 380, roas: 5.2 },
  { id: "c-google-shopping", name: "Google: Shopping", channel: "google", baseSpend: 820, roas: 2.9 },
];

const CREATIVES: Creative[] = [
  { id: "cr-1", productId: "p-linen-shirt", video: true, campaignId: "c-meta-prospecting", name: "Linen shirt, studio loop", channel: "meta", share: 0.4, frequency: 4.6, ctrChangePct: -38 },
  { id: "cr-2", productId: "p-canvas-tote", video: true, campaignId: "c-meta-prospecting", name: "Tote unboxing", channel: "meta", share: 0.35, frequency: 2.1, ctrChangePct: 6 },
  { id: "cr-3", productId: "p-sun-hat", video: false, campaignId: "c-meta-prospecting", name: "Summer lookbook", channel: "meta", share: 0.25, frequency: 3.8, ctrChangePct: -27 },
  { id: "cr-4", productId: "p-sneakers", video: false, campaignId: "c-meta-retarget", name: "Cart reminder carousel", channel: "meta", share: 0.6, frequency: 3.2, ctrChangePct: -9 },
  { id: "cr-5", productId: "p-backpack", video: false, campaignId: "c-meta-retarget", name: "Free shipping banner", channel: "meta", share: 0.4, frequency: 1.9, ctrChangePct: 12 },
  { id: "cr-6", productId: "p-cotton-tee", video: false, campaignId: "c-meta-catalog", name: "Dynamic catalog", channel: "meta", share: 1, frequency: 2.4, ctrChangePct: -3 },
  { id: "cr-7", productId: "p-denim-jacket", video: true, campaignId: "c-tiktok-ugc", name: "UGC: try-on haul", channel: "tiktok", share: 0.5, frequency: 2.9, ctrChangePct: 18 },
  { id: "cr-8", productId: "p-wool-scarf", video: true, campaignId: "c-tiktok-ugc", name: "UGC: styling tips", channel: "tiktok", share: 0.5, frequency: 4.2, ctrChangePct: -31 },
  { id: "cr-9", productId: "p-sneakers", video: true, campaignId: "c-tiktok-spark", name: "Creator spotlight", channel: "tiktok", share: 1, frequency: 1.7, ctrChangePct: 22 },
  { id: "cr-10", productId: "p-linen-shirt", video: false, campaignId: "c-google-search", name: "Brand search ads", channel: "google", share: 1, frequency: 1.2, ctrChangePct: 1 },
  { id: "cr-11", productId: "p-leather-belt", video: false, campaignId: "c-google-shopping", name: "Shopping feed A", channel: "google", share: 0.6, frequency: 1.5, ctrChangePct: 4 },
  { id: "cr-12", productId: "p-wallet", video: false, campaignId: "c-google-shopping", name: "Shopping feed B", channel: "google", share: 0.4, frequency: 1.4, ctrChangePct: -2 },
];

const SOURCES: [DemoOrder["source"], number][] = [["meta", 0.34], ["organic", 0.24], ["direct", 0.14], ["google", 0.14], ["tiktok", 0.1], ["meta", 0.04]];
const ordersCache = new Map<string, DemoWorld>();

export function buildWorld(scenario: Scenario, today: string): DemoWorld {
  const key = `${scenario}:${today}`;
  const cached = ordersCache.get(key);
  if (cached) return cached;
  const start = addDays(today, -(WORLD_DAYS - 1));
  // Orders do not depend on the scenario: Store A and Store B sell the same goods; only fulfilment data differs.
  const rand = mulberry32(20_261_204);
  const delivRand = mulberry32(77);
  const products: Product[] = PRODUCTS.map((p, i) => ({ ...p, leadTimeDays: [21, 14, 21, 28, 14, 14, 21, 28, 21, 28, 14, 14][i]!, safetyBufferDays: 7, launchBias: 1 + ((i * 7) % 5) / 5 }));
  const weights = products.map((p, i) => (12 - i) * p.launchBias);
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const pickProduct = () => { let r = rand() * weightSum; for (let i = 0; i < products.length; i++) { r -= weights[i]!; if (r <= 0) return products[i]!; } return products[0]!; };
  const pickSource = (): DemoOrder["source"] => { let r = rand(); for (const [s, w] of SOURCES) { r -= w; if (r <= 0) return s; } return "organic"; };

  const orders: DemoOrder[] = [];
  const customerPool: string[] = [];
  let seq = 1000;
  let customerSeq = 1;
  for (const date of eachDay(start, today)) {
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    const base = [10, 12, 13, 13, 14, 17, 16][dow]!;
    const n = Math.round(base * (0.85 + rand() * 0.3));
    for (let i = 0; i < n; i++) {
      const lineCount = 1 + Math.floor(rand() * 2.4);
      const lines: DemoOrder["lines"] = [];
      let subtotal = 0;
      for (let l = 0; l < lineCount; l++) {
        const product = pickProduct();
        const qty = rand() < 0.2 ? 2 : 1;
        lines.push({ productId: product.id, qty });
        subtotal += product.price * qty;
      }
      const returning = customerPool.length > 20 && rand() < 0.36;
      const customer = returning ? customerPool[Math.floor(rand() * customerPool.length)]! : `C-${String(customerSeq++).padStart(5, "0")}`;
      if (!returning) customerPool.push(customer);
      const discount = rand() < 0.25 ? Math.round(subtotal * (0.05 + rand() * 0.1)) : 0;
      const shippingCharged = subtotal - discount >= 1500 ? 0 : 60;
      const gateway = rand() < 0.38 ? "shopify_payments" : "cod";
      const cancelled = rand() < 0.03;
      const net = subtotal - discount;
      const refund = !cancelled && rand() < 0.04 ? Math.round(net * (rand() < 0.5 ? 1 : 0.4)) : 0;
      orders.push({
        id: `#${seq++}`, date, customer, lines, subtotal, discount, shippingCharged, total: net + shippingCharged,
        gateway, source: pickSource(), cancelled, refund, delivery: "assumed-delivered", courierFee: 0,
      });
    }
  }
  if (scenario === "bosta") {
    for (const o of orders) {
      if (o.cancelled) { o.delivery = "cancelled"; continue; }
      const age = Math.round((Date.parse(today) - Date.parse(o.date)) / 86_400_000);
      const r = delivRand();
      o.courierFee = 52 + (o.gateway === "cod" ? Math.round(o.total * 0.01) : 0);
      if (age < 3) o.delivery = "in-transit";
      else if (r < (o.gateway === "cod" ? 0.1 : 0.02)) o.delivery = "refused";
      else if (r < (o.gateway === "cod" ? 0.15 : 0.06)) o.delivery = "returned";
      else o.delivery = "delivered";
    }
  } else {
    for (const o of orders) o.delivery = o.cancelled ? "cancelled" : "assumed-delivered";
  }

  const adRand = mulberry32(4242);
  const adDays: AdDay[] = [];
  for (const date of eachDay(start, today)) {
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    for (const c of CAMPAIGNS) {
      const spend = Math.round(c.baseSpend * (0.8 + adRand() * 0.4) * (dow === 5 || dow === 6 ? 1.15 : 1));
      const clicks = Math.round(spend / (c.channel === "google" ? 3.1 : 2.2));
      const reportedRevenue = Math.round(spend * c.roas * (0.85 + adRand() * 0.3));
      adDays.push({ date, campaignId: c.id, spend, clicks, impressions: clicks * 38, purchases: Math.max(0, Math.round(reportedRevenue / 780)), reportedRevenue });
    }
  }
  const world: DemoWorld = { scenario, today, start, products, orders, campaigns: CAMPAIGNS, adDays, creatives: CREATIVES };
  ordersCache.set(key, world);
  return world;
}
