/* The Ads page of a store on real data: the overview and the board as the server sends them. */
export const scope = "/v1/stores/store_test_1";
export const label = (provider: string) => ({ META: { provider, label: "Meta", displayLabel: "Meta", beta: false }, TIKTOK: { provider, label: "TikTok", displayLabel: "TikTok", beta: false }, GOOGLE_ADS: { provider, label: "Google Ads", displayLabel: "Google Ads", beta: true } })[provider as "META"];
export const spend = (amount: number | null, knownAmount = amount ?? 0, state = amount === null ? "UNKNOWN" : "KNOWN") => ({ amount, knownAmount, state, coverage: { known: 1, total: 1 }, currency: "USD" });
export const channel = (provider: string, over: Record<string, unknown> = {}) => ({
  // As the server: a channel that is not connected has no spend, unless a test says it was removed after spending.
  ...label(provider), connected: true, spend: over.connected === false ? spend(null, 0) : spend(800),
  providerReported: { label: "Reported by the platform", note: "The platform counts its own conversions and values. They are not Shopify orders or revenue.", impressions: 50000, clicks: 600, ctr: 0.012, cpc: 1.3, purchases: 40, purchaseValue: 4000, roas: 5 },
  shopify: { label: "Shopify orders credited by the Metrico pixel", note: "Shopify orders whose last non-direct visit came from this channel.", state: "PARTIAL", orders: 12, revenue: 1500, roas: 1.88 },
  dataQuality: { freshness: { state: "FRESH", latestSyncedAt: "2026-12-05T20:00:00Z", hoursSinceSync: 4, staleAfterHours: 48 }, capabilityGaps: [], fx: { state: "SAME_CURRENCY", storeCurrency: "USD", accountCurrencies: ["USD"], note: "" }, items: [] },
  ...over,
});
export const overview = (over: Record<string, unknown> = {}) => ({
  contractVersion: "1", range: { from: "2026-11-06", to: "2026-12-05", timezone: "America/New_York" }, currency: "USD", state: "OK", blocked: null,
  spend: { amount: null, knownAmount: 1000, state: "PARTIAL", coverage: { known: 2, total: 3 }, matchesMoneyLine: true },
  channels: [
    channel("META"),
    channel("TIKTOK", { spend: spend(null, 200, "PARTIAL"), dataQuality: { freshness: { state: "STALE", latestSyncedAt: "2026-11-30T20:00:00Z", hoursSinceSync: 140, staleAfterHours: 48 }, capabilityGaps: [{ metric: "frequency", reason: "TikTok does not report frequency.", consequence: "Fatigue stays Unknown." }], fx: { state: "NOT_CONVERTED", storeCurrency: "USD", accountCurrencies: ["EUR"], note: "" }, items: [{ provider: "TIKTOK", code: "SPEND_GAP", message: "Two days of spend are missing." }] } }),
    channel("GOOGLE_ADS", { connected: false, spend: spend(null, 0) }),
  ],
  firstParty: { orders: 100, ordersWithEvidence: 60, coverage: 0.6, note: "Orders placed before attribution evidence was recorded are not credited to any channel." },
  labels: { googleAds: "Google Ads" }, ...over,
});

/* The board exactly as the server builds it (backend src/modules/ads/ads-board.ts). */
export const DAYS = ["2026-12-03", "2026-12-04", "2026-12-05"];
export const metric = (value: number | null, over: Record<string, unknown> = {}) => ({ value, knownValue: value, state: value === null ? "UNKNOWN" : "MEASURED", previous: null, change: null, goodWhen: "up", series: null, share: null, sources: ["META"], coverage: null, ...over });
export const view = (channels: string[], roas: number | null) => ({
  spend: metric(300, { series: { current: DAYS.map((date, i) => ({ date, value: i === 1 ? null : 100 + i })), previous: [] } }),
  roas: metric(roas, { previous: 2, change: roas === null ? null : { absolute: roas - 2, percent: ((roas - 2) / 2) * 100, direction: "up", good: true }, series: { current: DAYS.map((date, i) => ({ date, value: roas === null ? null : roas + i / 10 })), previous: DAYS.map((date) => ({ date, value: 2 })) } }), roasDelivered: null,
  tiles: { costPerSale: metric(25), costPerClick: metric(0.5), cpm: metric(9), clickRate: metric(1.8), clickToPurchase: metric(2), orderValue: metric(75) },
  drill: { frequency: metric(1.7), fatiguedAds: metric(2), steps: [["clicks", "Clicks", 600], ["landing", "Landing page views", null], ["cart", "Added to cart", 70], ["purchases", "Purchases", 12]].map(([key, l, v]) => ({ key, label: l, value: metric(v as number | null) })), unitsPerOrder: metric(1.5, { sources: ["SHOPIFY"] }), averagePrice: metric(50, { sources: ["SHOPIFY"] }), averageDiscount: metric(5, { sources: ["SHOPIFY"] }) },
  platforms: channels.map((channel) => ({ channel, spend: metric(300), roas: metric(channel === "tiktok" ? null : 3), costPerSale: metric(25), clickToPurchase: metric(2), orderValue: metric(75) })),
});
export const board = (over: Record<string, unknown> = {}) => ({ contractVersion: "1", range: { from: DAYS[0], to: DAYS[2], timezone: "America/New_York" }, comparison: { from: "2026-11-30", to: "2026-12-02" }, currency: "USD", state: "OK", courierConnected: false, platforms: ["meta", "tiktok"], views: { all: view(["meta", "tiktok"], null), meta: view(["meta"], 3), tiktok: view(["tiktok"], null) }, ...over });
