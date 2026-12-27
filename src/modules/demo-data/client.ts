import type { ValueState } from "@/shared/design-system/value-state";
import { adSpendOf, contributionOf, costLines, grossOf, inRange, netProfitOf, ordersIn, recognised, refundsOf, revenueOf, totalCosts, courierFeesOf, shippingChargedOf } from "./aggregate";
import { buildAdvisor } from "./advisor";
import { buildCustomers, buildCustomersBoard } from "./customers";
import { buildSetupChecklist } from "./setup";
import { buildMcpSample } from "./mcp-sample";
import { demoAdsBoard, demoCostBoard, demoHomeChannels, demoHomeMetrics } from "./home-metrics";
import { buildSessionDetail, buildSessions, buildTracking, buildFunnelBoard } from "./tracking";
import { buildDataQuality, buildLibrary, buildSavedViews, buildSchedules } from "./reports";
import { buildDelivery, buildDeliveryBoard, buildOrderDetail, buildOrderList } from "./orders";
import { buildCostPerOrder } from "./cost-per-order";
import { defaultBasis, revenueBasisInfo, worldForBasis } from "./money-basis";
import { demoMoneyFlow } from "./money-flow";
import { buildMoneyTable, buildWaterfall, costCoverage, expectedByDay, revenueStates } from "./money";
import { buildProductDetail, buildProductRows, buildProductsBoard } from "./products";
import type { SyncHealth } from "@/modules/business-performance/business-performance.api";
import type { SettingsDetail, AdsData, ApiResult, Channel, DailyPoint, DemoClient, DemoMeta, Finding, HomeData, Num, MoneyData, OrdersData, ProductsData, Range, Scenario } from "./types";
import { REGIONS, addDays, buildWorld, eachDay, regionOf, type DemoWorld } from "./world";

const ratio = (n: number, d: number): Num => (d > 0 ? { kind: "number", value: n / d } : { kind: "unknown" });

/** Revenue carries the courier rule: Assumed delivered without a courier, Courier-confirmed with Bosta. */
export function revenueState(w: DemoWorld, value: number, basis: "ORDER_PLACED" | "DELIVERED" = "DELIVERED"): Num {
  // Counting parcels that are still on their way is an assumption, whatever the courier says about the rest.
  return { kind: w.scenario === "bosta" && basis === "DELIVERED" ? "courier-confirmed" : "assumed", value };
}

/** Delivery states follow the courier rule: rates never show 0 or Unknown when no courier is connected. */
function deliveryStates(w: DemoWorld, range: Range): OrdersData["delivery"] {
  const all = ordersIn(w, range);
  const count = (d: string) => all.filter((o) => o.delivery === d).length;
  const settled = all.filter((o) => o.delivery === "delivered" || o.delivery === "refused" || o.delivery === "returned").length;
  if (w.scenario === "bosta") {
    return {
      delivered: { kind: "courier-confirmed", value: count("delivered") }, refused: { kind: "courier-confirmed", value: count("refused") }, returned: { kind: "courier-confirmed", value: count("returned") },
      deliveryRate: settled ? { kind: "courier-confirmed", value: count("delivered") / settled } : { kind: "unknown" },
      refusalRate: settled ? { kind: "courier-confirmed", value: count("refused") / settled } : { kind: "unknown" },
    };
  }
  return { delivered: { kind: "assumed", value: count("assumed-delivered") }, refused: { kind: "connect-courier" }, returned: { kind: "connect-courier" }, deliveryRate: { kind: "connect-courier" }, refusalRate: { kind: "connect-courier" } };
}

export function createDemoClient(scenario: Scenario, today: string): DemoClient {
  const w = buildWorld(scenario, today);
  const wrap = <T,>(range: Range, data: T): ApiResult<T> => ({ data, meta: meta(range) });
  const meta = (range: Range): DemoMeta => ({ dataMode: "DEMO", scenario, currency: "EGP", timezone: "Africa/Cairo", range });
  const delay = <T,>(value: T) => Promise.resolve(value);
  const findings = buildAdvisor(w);

  const adsRows = (r: Range) => {
    const days = w.adDays.filter((d) => inRange(d.date, r));
    const campaigns = w.campaigns.map((c) => {
      const mine = days.filter((d) => d.campaignId === c.id);
      const spend = mine.reduce((s, d) => s + d.spend, 0);
      const reportedRevenue = mine.reduce((s, d) => s + d.reportedRevenue, 0);
      const lead = w.creatives.find((cr) => cr.campaignId === c.id); const leadProduct = w.products.find((p) => p.id === lead?.productId) ?? w.products[0]!;
      return { id: c.id, productId: leadProduct.id, productTitle: leadProduct.title, name: c.name, channel: c.channel, daily: eachDay(r.from, r.to).map((date) => mine.filter((d) => d.date === date).reduce((t, d) => t + d.spend, 0)), spend, clicks: mine.reduce((s, d) => s + d.clicks, 0), purchases: mine.reduce((s, d) => s + d.purchases, 0), reportedRevenue, roas: ratio(reportedRevenue, spend) };
    });
    return campaigns;
  };

  return {
    async home(range) {
      const orders = recognised(w, range);
      const daily: DailyPoint[] = eachDay(range.from, range.to).map((date) => {
        const day = { from: date, to: date };
        return { date, revenue: revenueOf(w, day), orders: recognised(w, day).length, adSpend: adSpendOf(w, day), profit: Math.round(contributionOf(w, day)) };
      });
      const spend = adSpendOf(w, range);
      const lines = costLines(w, range);
      const profitKind = lines.some((l) => l.source === "estimated") ? "estimated" : "number";
      const data: HomeData = {
        kpis: {
          revenue: revenueState(w, revenueOf(w, range)),
          orders: { kind: "number", value: orders.length, source: "shopify" },
          adSpend: { kind: "number", value: spend },
          netProfit: { kind: profitKind, value: netProfitOf(w, range) } as ValueState<number>,
          contribution: { kind: "number", value: Math.round(contributionOf(w, range)) },
          roas: spend > 0 ? { kind: "number", value: revenueOf(w, range) / spend } : { kind: "unknown" },
        },
        delivery: (({ delivered, refused, deliveryRate }) => ({ delivered, refused, deliveryRate }))(deliveryStates(w, range)),
        daily,
        metrics: demoHomeMetrics(w, range),
        channels: demoHomeChannels(w, range),
        topFindings: findings.slice(0, 4),
      };
      return delay(wrap(range, data));
    },
    async advisor(range) {
      return delay(wrap(range, { findings, brain: buildBrain(w) }));
    },
    async ads(range) {
      const campaigns = adsRows(range);
      const totals = { spend: adSpendOf(w, range), reportedRevenue: campaigns.reduce((s, c) => s + c.reportedRevenue, 0), purchases: campaigns.reduce((s, c) => s + c.purchases, 0) };
      const creatives = w.creatives.map((cr) => {
        const campaign = campaigns.find((c) => c.id === cr.campaignId)!;
        return { id: cr.id, campaignId: cr.campaignId, productId: cr.productId, productTitle: w.products.find((p) => p.id === cr.productId)?.title ?? "Product", video: cr.video, name: cr.name, channel: cr.channel, spend: Math.round(campaign.spend * cr.share), purchases: Math.round(campaign.purchases * cr.share), frequency: cr.frequency, ctrChangePct: cr.ctrChangePct, fatigued: cr.frequency >= 3.5 && cr.ctrChangePct <= -25 };
      });
      const data: AdsData = {
        board: demoAdsBoard(w, range),
        totals: { ...totals, roas: ratio(totals.reportedRevenue, totals.spend) },
        byChannel: (["meta", "tiktok", "google"] as Channel[]).map((channel) => {
          const rows = campaigns.filter((c) => c.channel === channel);
          return { channel, spend: rows.reduce((s, c) => s + c.spend, 0), reportedRevenue: rows.reduce((s, c) => s + c.reportedRevenue, 0), purchases: rows.reduce((s, c) => s + c.purchases, 0) };
        }),
        campaigns,
        creatives,
        topCreativesOfTheWeek: [...creatives].sort((a, b) => b.spend - a.spend).slice(0, 4),
      };
      return delay(wrap(range, data));
    },
    async trackingDetail(range) { const detail = buildTracking(w, range); return delay(wrap(range, { ...detail, board: buildFunnelBoard(w, range, detail) })); },
    async sessions(range) { return delay(wrap(range, buildSessions(w, range))); },
    async sessionDetail(range, id) { return delay(wrap(range, buildSessionDetail(w, range, id))); },
    async regions(range) {
      const all = ordersIn(w, range);
      const paid = all.filter((o) => !o.cancelled && (o.source === "meta" || o.source === "tiktok" || o.source === "google"));
      const spend = adSpendOf(w, range);
      const items = REGIONS.map((region) => {
        const mine = all.filter((o) => regionOf(o.customer) === region);
        const revenue = revenueOf(w, range, (o) => regionOf(o.customer) === region);
        const paidShare = paid.length ? paid.filter((o) => regionOf(o.customer) === region).length / paid.length : 0;
        const settled = mine.filter((o) => ["delivered", "refused", "returned"].includes(o.delivery));
        const bosta = scenario === "bosta";
        return {
          region, orders: mine.length,
          revenue: revenueState(w, revenue),
          // Ad platforms do not report spend by governorate: this is spend shared by each region's share of paid orders.
          spend: { kind: "estimated" as const, value: Math.round(spend * paidShare) },
          deliveryRate: bosta ? (settled.length ? { kind: "courier-confirmed" as const, value: settled.filter((o) => o.delivery === "delivered").length / settled.length } : { kind: "unknown" as const }) : { kind: "connect-courier" as const },
          refusalRate: bosta ? (settled.length ? { kind: "courier-confirmed" as const, value: settled.filter((o) => o.delivery === "refused").length / settled.length } : { kind: "unknown" as const }) : { kind: "connect-courier" as const },
        };
      });
      return delay(wrap(range, { items }));
    },
    async tracking(range) {
      const orders = ordersIn(w, range).filter((o) => !o.cancelled);
      const sessions = Math.round(orders.length / 0.024);
      const bySource = new Map<string, { orders: number; revenue: number }>();
      for (const o of orders) { const e = bySource.get(o.source) ?? { orders: 0, revenue: 0 }; e.orders += 1; e.revenue += o.subtotal - o.discount; bySource.set(o.source, e); }
      const data = {
        sessions,
        funnel: [
          { step: "Sessions", sessions },
          { step: "Product views", sessions: Math.round(sessions * 0.58) },
          { step: "Add to cart", sessions: Math.round(sessions * 0.11) },
          { step: "Checkout", sessions: Math.round(sessions * 0.05) },
          { step: "Purchase", sessions: orders.length },
        ],
        eventDelivery: (["meta", "tiktok", "google"] as Channel[]).map((platform, i) => {
          const sent = Math.round(orders.length * (platform === "google" ? 0.14 : platform === "meta" ? 0.4 : 0.11));
          const failed = Math.round(sent * [0.02, 0.07, 0.03][i]!);
          return { platform, sent, matched: sent - failed, failed, healthPct: ratio(sent - failed, sent) };
        }),
        attribution: [...bySource.entries()].map(([channel, v]) => ({ channel, ...v })).sort((a, b) => b.revenue - a.revenue),
      };
      return delay(wrap(range, data));
    },
    async products(range) {
      const items = buildProductRows(w, scenario, range);
      const data: ProductsData = { board: buildProductsBoard(w, scenario, range, items), items, lowStockCount: items.filter((i) => i.stock.kind === "number" && (i.stock.value ?? 0) < 20).length };
      return delay(wrap(range, data));
    },
    async productDetail(id, range) {
      const related = (productId: string) => findings.filter((f) => f.area === "products" && (productId === "p-silk-scarf" ? f.id === "unknown-stock" : f.id === "stock" && (productId === "p-sun-hat" || productId === "p-wool-scarf")));
      return delay(wrap(range, buildProductDetail(w, scenario, id, range, related)));
    },
    async customers(range) {
      const base = buildCustomers(w, range, scenario === "bosta" ? "courier-confirmed" : "assumed");
      return delay(wrap(range, { ...base, board: buildCustomersBoard(w, range, base) }));
    },
    async money(range, options) {
      const basis = options?.basis ?? defaultBasis(scenario);
      const wb = worldForBasis(w, basis);
      const lines = costLines(wb, range);
      const revenue = revenueState(wb, revenueOf(wb, range), basis);
      const profitKind = lines.some((l) => l.source === "estimated") ? "estimated" : "number";
      const charged = shippingChargedOf(wb, range);
      const data: MoneyData = {
        revenue, refunds: refundsOf(wb, range), costs: lines, totalCosts: totalCosts(lines),
        netProfit: { kind: profitKind, value: netProfitOf(wb, range) } as ValueState<number>,
        shippingSource: scenario === "bosta" ? "Bosta courier fees" : "Shopify shipping charge",
        // Store A uses the charge as the cost, so shipping profit/loss is zero by definition; Store B compares what customers paid with what Bosta charged.
        shippingProfitLoss: { kind: scenario === "bosta" ? "courier-confirmed" : "number", value: charged - (scenario === "bosta" ? courierFeesOf(wb, range) : charged) } as ValueState<number>,
        waterfall: buildWaterfall(wb, range, revenue, basis),
        costCoverage: costCoverage(wb, range),
        revenueStates: revenueStates(wb, range, scenario === "bosta" && basis === "DELIVERED" ? "courier-confirmed" : "assumed"),
        expectedByDay: expectedByDay(wb, range),
        revenueBasis: revenueBasisInfo(w, range, basis),
        moneyFlow: demoMoneyFlow(wb, range, revenueOf(wb, range), netProfitOf(wb, range)),
        costBoard: demoCostBoard(wb, range),
        metrics: demoHomeMetrics(wb, range) as MoneyData["metrics"],
      };
      return delay(wrap(range, data));
    },
    async costPerOrder(range, compare) {
      return delay(wrap(range, buildCostPerOrder(w, range, compare !== "none")));
    },
    async moneyTable(range, granularity, options) {
      return delay(wrap(range, buildMoneyTable(worldForBasis(w, options?.basis ?? defaultBasis(scenario)), range, granularity)));
    },
    async orders(range) {
      const all = ordersIn(w, range);
      const delivery = deliveryStates(w, range);
      const data: OrdersData = {
        count: all.length, gross: grossOf(w, range), delivery,
        recent: [...all].reverse().slice(0, 12).map((o) => ({ id: o.id, date: o.date, total: o.total, status: o.cancelled ? "cancelled" : o.refund > 0 ? "refunded" : "fulfilled", delivery: o.delivery })),
      };
      return delay(wrap(range, data));
    },
    async ordersList(range) {
      return delay(wrap(range, buildOrderList(w, range)));
    },
    async orderDetail(id) {
      return delay(wrap({ from: w.start, to: w.today }, buildOrderDetail(w, id)));
    },
    async delivery(range) {
      return delay(wrap(range, { ...buildDelivery(w, range), board: buildDeliveryBoard(w, range) }));
    },
    async reports(range) {
      return delay(wrap(range, {
        revenue: revenueOf(w, range), orders: recognised(w, range).length, adSpend: adSpendOf(w, range),
        saved: [
          { id: "r1", name: "Weekly performance", schedule: "Every Monday 09:00 (email)" },
          { id: "r2", name: "Ad spend by channel", schedule: null },
          { id: "r3", name: "Product margins", schedule: "Monthly (email)" },
          { id: "r4", name: scenario === "bosta" ? "Delivery outcomes" : "Revenue (assumed delivered)", schedule: null },
        ],
      }));
    },
    async syncHealth() {
      // Freshness is relative to the real clock, so "last synced" reads correctly whatever the demo date is.
      const base = Date.now();
      const hoursAgo = (h: number) => new Date(base - h * 3_600_000).toISOString();
      const tiktokStale = scenario === "bosta";
      const data: SyncHealth = {
        day: w.today,
        integrations: [
          { provider: "SHOPIFY", connectionStatus: "ACTIVE", freshness: "FRESH", lastSuccessAt: hoursAgo(1), suppressRecommendations: false, bytesToday: 1_840_000, alerts: [] },
          { provider: "META", connectionStatus: "ACTIVE", freshness: "FRESH", lastSuccessAt: hoursAgo(3), suppressRecommendations: false, bytesToday: 920_000, alerts: [] },
          { provider: "GOOGLE_ADS", connectionStatus: "ACTIVE", freshness: "FRESH", lastSuccessAt: hoursAgo(5), suppressRecommendations: false, bytesToday: 410_000, alerts: [] },
          { provider: "TIKTOK", connectionStatus: "ACTIVE", freshness: tiktokStale ? "STALE" : "FRESH", lastSuccessAt: hoursAgo(tiktokStale ? 31 : 4), suppressRecommendations: false, bytesToday: 300_000, alerts: tiktokStale ? ["STALE"] : [] },
        ],
        supabase: { status: "UNKNOWN", databaseBytes: null, storageBytes: null, egressBytes: null, reason: "No official usage reading is available yet." },
        alertCount: tiktokStale ? 1 : 0,
      };
      return delay(wrap({ from: w.today, to: w.today }, data));
    },
    async reportLibrary() { return delay(wrap({ from: w.start, to: w.today }, buildLibrary(w))); },
    async savedViews() { return delay(wrap({ from: w.start, to: w.today }, buildSavedViews(w))); },
    async schedules() { return delay(wrap({ from: w.start, to: w.today }, buildSchedules(w))); },
    async dataQuality() { return delay(wrap({ from: w.start, to: w.today }, buildDataQuality(w))); },
    async connections() {
      const bosta = scenario === "bosta";
      const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
      return delay(wrap({ from: w.start, to: w.today }, {
        items: [
          { id: "shopify", name: "Shopify", kind: "store" as const, status: "connected" as const, lastSyncAt: ago(1), health: "healthy" as const },
          { id: "meta", name: "Meta Ads", kind: "ads" as const, status: "connected" as const, lastSyncAt: ago(3), health: "healthy" as const },
          { id: "google", name: "Google Ads", kind: "ads" as const, status: "connected" as const, lastSyncAt: ago(5), health: "healthy" as const },
          { id: "tiktok", name: "TikTok Ads", kind: "ads" as const, status: "connected" as const, lastSyncAt: ago(bosta ? 31 : 4), health: bosta ? ("needs-attention" as const) : ("healthy" as const), note: bosta ? "Data is more than 26 hours old" : undefined },
          { id: "bosta", name: "Bosta", kind: "courier" as const, status: bosta ? ("connected" as const) : ("not-connected" as const), lastSyncAt: bosta ? ago(2) : null, health: bosta ? ("healthy" as const) : ("not-connected" as const), note: bosta ? undefined : "Connect a courier to see delivery data" },
          { id: "paymob", name: "Paymob", kind: "gateway" as const, status: bosta ? ("connected" as const) : ("not-connected" as const), lastSyncAt: bosta ? ago(2) : null, health: bosta ? ("healthy" as const) : ("not-connected" as const), note: bosta ? "Payments matched to Shopify orders by exact order number" : undefined },
          { id: "kashier", name: "Kashier", kind: "gateway" as const, status: "not-connected" as const, lastSyncAt: null, health: "not-connected" as const },
          { id: "claude", name: "Claude", kind: "ai" as const, status: "connected" as const },
          { id: "chatgpt", name: "ChatGPT", kind: "ai" as const, status: "not-connected" as const },
        ],
      }));
    },
    async setupChecklist() { return delay(wrap({ from: w.start, to: w.today }, buildSetupChecklist(w, scenario))); },
    async aiClients() {
      const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
      const rows = [
        { id: "ai-claude", name: "Claude.ai", connectedAt: ago(24 * 20), lastUsedAt: ago(2), access: "Read-only" as const, sample: buildMcpSample(w) },
        ...(scenario === "bosta" ? [{ id: "ai-cursor", name: "Cursor", connectedAt: ago(24 * 6), lastUsedAt: ago(30), access: "Read-only" as const }, { id: "ai-codex", name: "Codex", connectedAt: ago(24 * 2), lastUsedAt: null, access: "Read-only" as const }] : []),
      ];
      return delay(wrap({ from: w.start, to: w.today }, rows));
    },
    async settingsDetail() {
      const bosta = scenario === "bosta";
      const today = w.today;
      const detail: SettingsDetail = {
        brain: { ...buildBrain(w).context, targetRoas: 3 },
        products: w.products.map((p) => ({ id: p.id, title: p.title, variants: ["p-linen-shirt", "p-cotton-tee"].includes(p.id) ? ["S", "M", "L", "XL"] : p.id === "p-sneakers" ? ["40", "41", "42", "43"] : [], shopifyCost: p.cost === null ? { kind: "unknown" } : { kind: "number", value: p.cost, source: "shopify" } })),
        costCoverage: { known: w.products.filter((p) => p.cost !== null).length, total: w.products.length },
        costItems: [
          { id: "ci-box", name: "Box", category: "COGS", basis: "per order", amount: 6, scope: "all products", effective: addDays(today, -120), source: "manual" },
          { id: "ci-embroidery", name: "Embroidery", category: "COGS", basis: "per unit", amount: 15, scope: "product: Linen shirt", effective: addDays(today, -120), source: "manual" },
        ],
        feeRules: [
          { id: "fee-shopify", gateway: "Shopify Payments", percent: null, fixed: null, effective: addDays(today, -150), actual: true, note: "Actual from Shopify" },
          bosta
            ? { id: "fee-cod", gateway: "Cash on delivery", percent: null, fixed: null, effective: addDays(today, -150), actual: true, note: "Actual from Bosta" }
            : { id: "fee-cod", gateway: "Cash on delivery", percent: 1, fixed: 0, effective: addDays(today, -150), actual: false },
        ],
        fixedCosts: [{ id: "fx-rent", name: "Rent and tools", amount: 24_000, effective: addDays(today, -150) }],
        oneOffs: [{ id: "oo-shoot", name: "Photo shoot", amount: 3_500, date: addDays(today, -20) }],
        shipping: {
          current: bosta ? "courier" : "shopify-charge",
          history: [{ from: addDays(today, -150), source: bosta ? "Courier fees (Bosta)" : "Shopify shipping charge" }],
          regions: { Cairo: 45, Giza: 45, Alexandria: 60, Delta: 70, "Upper Egypt": 85 },
          flat: 55,
        },
        team: [
          { id: "m-owner", email: "owner@example.test", role: "Owner", status: "Active" },
          { id: "m-admin", email: "admin@example.test", role: "Admin", status: "Active" },
          { id: "m-analyst", email: "analyst@example.test", role: "Analyst", status: "Active" },
          { id: "m-viewer", email: "viewer@example.test", role: "Viewer", status: "Invited" },
        ],
        billing: { plan: "Pro", price: "$49.99 per month", renews: addDays(today, 17), usage: [{ label: "Stores", used: 1, limit: 1 }, { label: "Seats", used: 4, limit: 10 }, { label: "AI clients", used: bosta ? 3 : 1, limit: 10 }, { label: "Report schedules", used: 3, limit: 10 }] },
        store: { timezone: "America/New_York", currency: "USD" },
      };
      return delay(wrap({ from: w.start, to: w.today }, detail));
    },
    async settings() {
      return delay(wrap({ from: w.start, to: w.today }, {
        shippingCostSource: scenario === "bosta" ? "Courier fees (Bosta)" : "Shopify shipping charge",
        paymentFeeRules: [
          { gateway: "Shopify Payments", rule: "Actual fees from Shopify", label: "shopify" as const },
          { gateway: "Cash on delivery", rule: scenario === "bosta" ? "Bosta COD fee" : "1% of order total", label: scenario === "bosta" ? ("bosta" as const) : ("estimated" as const) },
        ],
        roles: [{ role: "Owner", members: 1 }, { role: "Admin", members: 1 }, { role: "Analyst", members: 2 }, { role: "Viewer", members: 1 }],
        plan: "Pro $49.99 / month",
      }));
    },
  };
}

function shift(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

import type { BrainData } from "./types";
export function buildBrain(w: DemoWorld): BrainData {
  const bosta = w.scenario === "bosta";
  return {
    evidence: {
      facts: [
        { label: "Orders, last 30 days", value: String(recognised(w, { from: shift(w.today, -29), to: w.today }).length) },
        { label: "Delivery source", value: bosta ? "Bosta (Courier-confirmed)" : "Shopify fulfillment (Assumed)" },
        { label: "Shipping cost source", value: bosta ? "Courier fees" : "Shopify shipping charge" },
      ],
      dataQuality: [
        { id: "shopify-sync", label: "Shopify synced in the last hour", status: "ok" },
        { id: "courier", label: bosta ? "Bosta connected" : "No courier connected", status: "warning" },
        { id: "unknown-stock", label: "1 product has no tracked inventory", status: "warning" },
      ],
    },
    context: {
      brandVoice: "Warm, direct, no hype. Short sentences.",
      goals: { targetMargin: 0.3, targetCostPerOrder: 180 },
      rules: ["Never discount the Denim jacket below 15%", "Free shipping above 1,500 EGP"],
      notes: [{ author: "Demo owner", date: "2026-11-20", text: "Winter drop lands mid-December." }],
      seasonality: [{ label: "White Friday", start: "2026-11-20", end: "2026-11-30" }, { label: "Ramadan", start: "2027-02-18", end: "2027-03-19" }],
      competitors: [{ name: "Northline", positioning: "20% cheaper, slower delivery" }, { name: "Alder & Co", positioning: "Premium, higher prices" }],
      approvedClaims: ["Pre-washed linen", "Delivered in 2 to 3 days in Cairo"],
      bannedWords: ["cheap", "guaranteed"],
      personas: [{ name: "Urban professional", description: "25 to 38, buys for work and weekends." }],
      productFacts: ["Linen shirt runs one size large."],
      supplierLeadTimes: [{ supplier: "Mahalla Textiles", days: 21 }, { supplier: "Cairo Leather", days: 14 }],
    },
  };
}
export type { Finding };
