/* Real-data fixtures for Home: the money statement, delivery overview, findings feed, ads overview and top creatives. */
export const scope = "/v1/stores/store_test_1";
export const line = (amount: number | null, over: Record<string, unknown> = {}) => ({ amount, knownAmount: amount ?? 0, state: amount === null ? "UNKNOWN" : "KNOWN", coverage: { known: amount === null ? 0 : 5, total: 5 }, sources: [], notes: [], ...over });
export const statement = (over: Record<string, unknown> = {}) => ({
  orders: 40,
  revenue: { grossSales: line(10000), discounts: line(500), refunds: line(300), netRevenue: line(9200), shippingCharged: line(600) },
  costs: { cogs: line(3000), shippingCost: line(700), paymentFees: line(200), returnLoss: line(0), otherCosts: line(0, { byCategory: {} }) },
  shippingProfitLoss: line(-100), contributionBeforeAds: line(5000),
  adSpend: { ...line(1200), byChannel: { META: line(800), TIKTOK: line(400), GOOGLE_ADS: line(0) } },
  contributionAfterAds: line(null, { knownAmount: 3800, state: "PARTIAL" }), fixedCosts: line(900), oneOffExpenses: line(0), netProfit: line(2900), ...over,
});
export const money = (over: Record<string, unknown> = {}, courier = false) => ({
  range: { from: "2026-11-06", to: "2026-12-05", timezone: "America/New_York" }, groupBy: "day", currency: "USD",
  courier: { connected: courier, mode: courier ? "COURIER_CONNECTED" : "NO_COURIER", refusedOrderLosses: { state: "UNKNOWN", message: "x" } },
  orders: { total: 44, cancelled: 4, otherCurrency: 0, counted: 40 },
  buckets: [{ from: "2026-12-03", to: "2026-12-03", statement: statement() }, { from: "2026-12-04", to: "2026-12-04", statement: statement({ orders: 12 }) }, { from: "2026-12-05", to: "2026-12-05", statement: statement({ orders: 8 }) }],
  total: statement(), comparison: null, dataQuality: [], ...over,
});
export const finding = (n: number, over: Record<string, unknown> = {}) => ({
  kind: "FINDING", id: `fnd_${String(n).padStart(32, "0")}`, area: "ADS", ruleId: "provider_roas_margin_trap", category: "MARGIN_TRAP", severity: "HIGH", subject: { type: "CAMPAIGN", id: "c1", name: "Winter sale" },
  title: `Finding ${n}`, why: `Why ${n} matters.`, impact: { amount: null, currency: null, state: "UNKNOWN", score: 0.6 }, confidence: { level: "MEDIUM", score: 0.6, limitations: [] }, nextCheck: "Check it.",
  freshness: { observationStart: "2026-11-06", observationEnd: "2026-12-05", comparisonStart: null, comparisonEnd: null, evaluatedAt: "2026-12-06T02:00:00Z" }, courierMode: "none",
  firstSeenAt: "2026-12-01T00:00:00Z", lastSeenAt: "2026-12-06T02:00:00Z", status: "NEW", resolvedAt: null, seasonIds: [], rank: { impactScore: 0.6, boost: 0, score: 0.6, reasons: [] }, evidenceCount: 3, ...over,
});
export const feed = (items: unknown[]) => ({ page: 1, pageSize: 50, total: items.length, items, counts: { NEW: items.length, SEEN: 0, DONE: 0, DISMISSED: 0, SNOOZED: 0, RESOLVED: 0 }, courierMode: "none", context: { goals: null, rules: [], seasons: [] }, generation: { status: "SUCCEEDED", lastSucceededAt: "2026-12-06T02:00:00Z" } });
export const delivery = (courier: boolean) => ({
  range: { from: "2026-11-06", to: "2026-12-05", timezone: "UTC" }, courierMode: courier ? "bosta" : "none",
  shopify: { orders: 40, unfulfilled: 0, partiallyFulfilled: 0, fulfilled: 40, other: 0, unknown: 0, cancelled: 0, refunded: 0, partiallyRefunded: 0, timeToFulfil: { state: "DATA_NOT_SYNCED", message: "x" } },
  courier: courier
    ? { deliveryRate: { state: "AVAILABLE", value: 0.8, sample: 30 }, refusalRate: { state: "DATA_NOT_SYNCED", message: "x" }, returnToOriginRate: { state: "AVAILABLE", value: 0.1, sample: 30 }, averageDeliveryDays: { state: "AVAILABLE", value: 3, sample: 20 }, outcomes: { range: { from: "a", to: "b", timezone: "UTC" }, courierConnectedSince: null, truncated: false, unmatchedShipments: 0, orders: 40, funnel: {}, final: 30, delivered: 24, returnedToOrigin: 3, returnedAfterDelivery: 0, deliveryRate: { state: "AVAILABLE", value: 0.8, of: 30 }, returnToOriginRate: { state: "AVAILABLE", value: 0.1, of: 30 }, postDeliveryReturnRate: { state: "NO_FINAL_ORDERS", value: null, of: 0 }, averageDeliveryDays: { state: "AVAILABLE", value: 3, sample: 20, withoutDates: 0 }, cashAtRisk: { byCurrency: [], shipmentsWithoutAmount: 0, shipmentsWithoutCurrency: 0 }, byRegion: [], byProduct: [] } }
    : { deliveryRate: { state: "NEEDS_COURIER", message: "x" }, refusalRate: { state: "NEEDS_COURIER", message: "x" }, returnToOriginRate: { state: "NEEDS_COURIER", message: "x" }, averageDeliveryDays: { state: "NEEDS_COURIER", message: "x" }, outcomes: null },
});
export const channel = (provider: string, label: string, over: Record<string, unknown> = {}) => ({ provider, label, displayLabel: label, beta: provider === "GOOGLE_ADS", connected: true, spend: { amount: 800, knownAmount: 800, state: "KNOWN", coverage: { known: 1, total: 1 }, currency: "USD" }, providerReported: { label: "x", note: "x", impressions: 1000, clicks: 50, ctr: 0.05, cpc: 1, purchases: 10, purchaseValue: 2400, roas: 3 }, shopify: { label: "x", note: "x", state: "KNOWN", orders: 8, revenue: 2000, roas: 2.5 }, dataQuality: { freshness: { state: "FRESH", latestSyncedAt: null, hoursSinceSync: 2, staleAfterHours: 26 }, capabilityGaps: [], fx: { state: "SAME_CURRENCY", storeCurrency: "USD", accountCurrencies: ["USD"], note: "" }, items: [] }, ...over });
export const ads = (channels: unknown[]) => ({ contractVersion: "1", range: { from: "2026-11-06", to: "2026-12-05", timezone: "UTC" }, currency: "USD", state: "OK", blocked: null, spend: { amount: 1200, knownAmount: 1200, state: "KNOWN", coverage: { known: 2, total: 2 }, matchesMoneyLine: true }, channels, firstParty: { orders: 10, ordersWithEvidence: 5, coverage: 0.5, note: "" }, labels: { googleAds: "Google Ads (Beta)" } });
export const creative = (n: number) => ({ rank: n, adId: `ad${n}`, provider: "META", name: `Ad ${n}`, status: "ACTIVE", format: "IMAGE", campaign: { id: "c1", name: "Winter" }, creative: { title: `Title ${n}`, body: null, callToAction: null, imageUrl: null, thumbnailUrl: null, hasVideo: false }, currency: "USD", spend: 100 * n, impressions: 5000, clicks: 100, ctr: 0.02, frequency: 2, result: { basis: "SHOPIFY_LAST_TOUCH_PURCHASES", basisLabel: "Shopify purchases tied to the ad", purchases: 5 + n, costPerPurchase: 20, providerReportedPurchases: 6 }, fatigue: { state: "NONE", reason: null, changes: { frequency: null, ctr: null, cpa: null, roas: null }, magnitude: 0 } });
export const creatives = (items: unknown[], state = "OK") => ({ contractVersion: 1, range: { from: "a", to: "b", timezone: "UTC" }, comparison: { from: "a", to: "b" }, basis: { ranking: "r", labels: {}, fatigue: "f", minimumImpressionsToRank: 1000, fatigueThresholds: { minImpressions: 1, minSpendShare: 0.1, frequencyRise: 0.2, ctrFall: 0.2, cpaRise: 0.2, roasFall: 0.2 } }, state, blocked: state === "BLOCKED" ? "PLAN_CHANNEL_SELECTION_REQUIRED" : null, items, ranked: items.length, mixedBasis: false, excluded: { withoutResult: 0, belowImpressions: 0 } });
