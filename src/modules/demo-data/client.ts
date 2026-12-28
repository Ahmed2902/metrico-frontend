import { buildMcpSample } from "./mcp-sample";
import { buildDataQuality, buildLibrary, buildSavedViews, buildSchedules } from "./reports";
import type { ApiResult, DemoMeta, Range, SampleClient, Scenario, SettingsDetail } from "./types";
import { recognised } from "./aggregate";
import { addDays, buildWorld, type DemoWorld } from "./world";

/* The examples of the pages the server's demo store has nothing for: Reports, Connections and the Settings tabs. Every other page reads the server's demo store (see useAreaData). */
export function createDemoClient(scenario: Scenario, today: string): SampleClient {
  const w = buildWorld(scenario, today);
  const wrap = <T,>(range: Range, data: T): ApiResult<T> => ({ data, meta: meta(range) });
  const meta = (range: Range): DemoMeta => ({ dataMode: "DEMO", scenario, currency: "EGP", timezone: "Africa/Cairo", range });
  const delay = <T,>(value: T) => Promise.resolve(value);
  return {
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
