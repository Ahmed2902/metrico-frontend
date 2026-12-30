import { api } from "@/shared/lib/api";
import type { UnifiedPaidEntityItem } from "@/modules/analytics/unified-analytics.types";

/* The Ads page APIs (backend AHM-194): /v1/stores/:storeId/ads/{overview,campaigns,ads,regions}. Read only.
   Spend by channel is the Money ad-spend line. Platform-reported results and Shopify orders credited by the Metrico Pixel
   are different measures: they are shown apart and never added. Unknown is never 0. */

export type AdsProvider = "META" | "TIKTOK" | "GOOGLE_ADS";
export type ProviderFilter = "ALL" | AdsProvider;
export type SpendState = "KNOWN" | "PARTIAL" | "UNKNOWN";
export type ProviderLabel = { provider: AdsProvider; label: string; /** What a screen shows. */ displayLabel: string; beta: boolean };

export type ChannelSpend = { amount: number | null; knownAmount: number; state: SpendState; coverage: { known: number; total: number }; currency: string };
export type AdsChannel = ProviderLabel & {
  connected: boolean;
  /** Absent on an older server. */ comparison?: AdsComparison | null;
  /** ROAS on delivered orders and what moved it. Null without a courier or with nothing to compare; absent on an older server. */ deliveredRoas?: { note: string; drivers: RoasDrivers } | null;
  spend: ChannelSpend;
  providerReported: { label: string; note: string; impressions: number | null; clicks: number | null; ctr: number | null; cpc: number | null; purchases: number | null; purchaseValue: number | null; roas: number | null; /** Null on an older server, or when the platform has no data to split. */ roasDrivers?: RoasDrivers | null };
  shopify: { label: string; note: string; state: SpendState; orders: number | null; revenue: number | null; roas: number | null };
  dataQuality: {
    freshness: { state: "FRESH" | "STALE" | "NO_DATA"; latestSyncedAt: string | null; hoursSinceSync: number | null; staleAfterHours: number };
    capabilityGaps: { metric: string; reason: string; consequence?: string }[];
    fx: { state: "SAME_CURRENCY" | "CONVERTED" | "NOT_CONVERTED" | "UNKNOWN_CURRENCY" | "NO_ACCOUNT"; storeCurrency: string; accountCurrencies: string[]; note: string };
    items: { provider?: string; code?: string; message?: string; status?: string; [key: string]: unknown }[];
  };
};
/** What moved a platform's ROAS since the previous period (backend AHM-306). sharePercent is signed and adds up to 100; a higher CPM counts against ROAS. */
export type RoasDriverKey = "cpm" | "clickRate" | "clickToPurchase" | "orderValue" | /** Delivered orders only: */ "clickToOrder" | "itemsPerOrder" | "itemValue" | "deliveryRate";
export type RoasDriver = { key: RoasDriverKey; current: number; previous: number; contribution: number; sharePercent: number; /** What this factor alone would have done to the return: -50 would have halved it. Absent on an older server. */ effectPercent?: number | null };
export type RoasDrivers =
  | { status: "OK"; roas: { current: number; previous: number }; roasChange: number; drivers: RoasDriver[]; biggest: RoasDriverKey }
  | { status: "NOTHING_TO_COMPARE"; reason: "NO_PREVIOUS_SPEND" | "NO_CURRENT_SPEND" | "NO_CHANGE"; /** With NO_CHANGE: the two returns, which are nearly the same. Absent on an older server. */ roas?: { current: number; previous: number } }
  | { status: "NOT_AVAILABLE"; reason: "PURCHASES_NOT_REPORTED" | "NO_CLICKS" | "NO_PURCHASES" | "NO_CREDITED_ORDERS" | "NO_DELIVERED_ORDERS" };
/** Platform against store against courier (backend AHM-290). null is Unknown. Without a courier the delivered column is the message. */
export type AdsComparison = {
  platform: { orders: number | null; revenue: number | null }; store: { orders: number | null; revenue: number | null };
  delivered: { state: "COURIER" | "NO_COURIER"; message?: string | null; orders: number | null; revenue: number | null };
  platformOverStorePercent: { orders: number | null; revenue: number | null }; storeOverDeliveredPercent: { orders: number | null; revenue: number | null };
  decisionsUse?: string | null;
};
export type AdsOverview = {
  contractVersion: string;
  range: { from: string; to: string; timezone: string };
  currency: string;
  state: "OK" | "BLOCKED" | "NO_AD_ACCOUNT";
  blocked: string | null;
  spend: { amount: number | null; knownAmount: number; state: SpendState; coverage: { known: number; total: number }; matchesMoneyLine: true };
  channels: AdsChannel[];
  firstParty: { orders: number; ordersWithEvidence: number; coverage: number | null; note: string };
  labels: { googleAds: string };
};

/** Break-even for an ad entity (backend AHM-249). `attributed.roas` is Metrico's own number on product revenue and is the headline; `providerRoas` is the platform's, shown beside it. */
export type BreakEvenMissing = { code: string; message: string };
export type BreakEven = {
  breakEven: { roas: number | null; cpa: number | null; marginRatio: number | null; state: SpendState; coveredSpendShare: number | null; neverBreaksEven: boolean; missing: BreakEvenMissing[]; basis: string | null };
  attributed: { state: SpendState; orders: number | null; roas: number | null; orderValueRoas: number | null; providerRoas: number | null; roasGap: number | null; note: string | null; /** Credited orders the courier brought back: they are left out of `orders` and `roas`. */ returnedOrders?: number | null; /** Share of counted orders still with the courier; null without orders. */ stillMovingShare?: number | null };
  roasVsBreakEven: number | null;
};
export type AdsEntityItem = UnifiedPaidEntityItem & { channel: ProviderLabel; breakEven?: BreakEven | null; /** What moved this one's ROAS (backend AHM-306). */ roasDrivers?: RoasDrivers | null };
export type AdsEntityList = {
  contractVersion: string; items: AdsEntityItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  attributionMeaning?: string;
};

export type RegionDelivery =
  | { state: "NEEDS_COURIER"; message: string }
  | { state: "COURIER"; shipments: number; finished: number; delivered: number; returned: number; failed: number; deliveryRate: number | null; returnRate: number | null; failedRate: number | null; lowSample: boolean };
export type AdsRegion = {
  regionKey: string | null; name: string; nameAr: string | null; orders: number; orderValue: number;
  spend: { state: "UNKNOWN"; amount: null; reason: string };
  revenueBasis: "COURIER_CONFIRMED_WHERE_LINKED" | "ASSUMED_AT_ORDER_CREATION";
  delivery: RegionDelivery;
};
export type AdsRegions = {
  contractVersion: string; range: { from: string; to: string; timezone: string }; currency: string;
  courier: { connected: boolean; mode: "NO_COURIER" | "COURIER_CONNECTED" };
  orders: number; regions: AdsRegion[]; unknownRegion: AdsRegion;
  spend: { state: "UNKNOWN"; reason: string };
  notes: string[];
};

/* GET /ads/trend (AHM-243): the same daily shape for Meta, TikTok and Google Ads. A day with hasData false has no figures: it is "no data",
   never 0. conversions, conversionValue, costPerConversion and roas are null when the platform reported none: Unknown, never 0. They are the
   platform's own counting, not Shopify orders. */
export type TrendFigures = { spend: number; impressions: number; clicks: number; ctr: number | null; cpc: number | null; cpm: number | null; conversions: number | null; conversionValue: number | null; costPerConversion: number | null; roas: number | null };
export type TrendDay = { date: string; hasData: boolean } & Partial<TrendFigures>;
export type TrendChannel = ProviderLabel & { reportedBy: "PLATFORM"; note: string; totals: TrendFigures | null; daysWithData: number; daysInOtherCurrency: number; days: TrendDay[]; gaps: { metric: string; reason: string }[] };
export type GoogleCampaignType = { campaignType: string; campaigns: number } & TrendFigures;
export type AdsTrend = {
  contractVersion: string; range: { from: string; to: string; timezone: string; days: number }; currency: string;
  state: "OK" | "BLOCKED" | "NO_AD_ACCOUNT"; blocked: string | null;
  channels: TrendChannel[];
  googleCampaignTypes: { label: string; note: string; items: GoogleCampaignType[] } | null;
  unavailable: { device: { state: "UNKNOWN"; reason: string } };
};

export type AdsRangeQuery = { from?: string; to?: string; days?: number };
export type AdsListQuery = AdsRangeQuery & { provider?: ProviderFilter; page?: number; limit?: number; search?: string; campaignId?: string; groupId?: string };

const base = (storeId: string) => `/v1/stores/${storeId}/ads`;
function qs(q: Record<string, string | number | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}
const range = (q: AdsRangeQuery) => (q.from && q.to ? { from: q.from, to: q.to } : { days: q.days });

export const getAdsOverview = (storeId: string, q: AdsRangeQuery = {}) => api<AdsOverview>(`${base(storeId)}/overview${qs(range(q))}`);
export const getAdsRegions = (storeId: string, q: AdsRangeQuery = {}) => api<AdsRegions>(`${base(storeId)}/regions${qs(range(q))}`);
export const getAdsTrend = (storeId: string, q: AdsRangeQuery & { provider?: ProviderFilter } = {}) => api<AdsTrend>(`${base(storeId)}/trend${qs({ ...range(q), provider: q.provider && q.provider !== "ALL" ? q.provider : undefined })}`);
export const getAdsList = (storeId: string, kind: "campaigns" | "groups" | "ads", q: AdsListQuery = {}) =>
  api<AdsEntityList>(`${base(storeId)}/${kind}${qs({ ...range(q), provider: q.provider && q.provider !== "ALL" ? q.provider : undefined, page: q.page, limit: q.limit, search: q.search?.trim() || undefined, campaignId: q.campaignId, groupId: q.groupId })}`);

/** One campaign or ad with the same fields as in the lists. */
export const getAdsEntity = (storeId: string, kind: "campaigns" | "ads", id: string, q: AdsRangeQuery = {}) => api<AdsEntityList>(`${base(storeId)}/${kind}/${encodeURIComponent(id)}${qs(range(q))}`).then((r) => r.items[0] ?? null);

/* Net sales from paid ads per product (backend AHM-317): orders the pixel credits to a paid ad, by whether that campaign advertises the product. Null is Unknown, never 0. Pro. */
export type ProductSalesSplit = { matched: number | null; mismatched: number | null; noTag: number | null; notKnown: number | null };
export type AdsProductSales = {
  currency: string; state: SpendState; totals: ProductSalesSplit; linesWithoutSales: number; orders: { withEvidence: number; total: number };
  items: ({ product: { id: string; title: string }; sales: number } & ProductSalesSplit)[]; notes: string[];
};
export const getAdsProductSales = (storeId: string, q: AdsRangeQuery = {}) => api<AdsProductSales>(`${base(storeId)}/product-sales${qs(range(q))}`);
