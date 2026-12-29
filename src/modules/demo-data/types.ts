import type { CostPerOrderResponse } from "@/modules/business-performance/cost-per-order.api";
/* The shapes Home, Money and the example pages read (AHM-154),
   from the server or from the examples in client.ts. Fields that can be unknown,
   estimated, assumed or courier-confirmed use the design-system ValueState. */
import type { ValueSource, ValueState } from "@/shared/design-system/value-state";
import type { SyncHealth } from "@/modules/business-performance/business-performance.api";
import type { DeviceBreakdown } from "@/modules/tracking/storefront.api";
import type { MoneyFlow, RevenueBasisInfo, RevenueBasisKey } from "@/modules/business-performance/money-statement.api";

export type Scenario = "no-courier" | "bosta";
export type Range = { from: string; to: string };
export type Channel = "meta" | "tiktok" | "google";
export type AreaKey = "home" | "ads" | "money" | "reports" | "connections" | "settings";

export type DemoMeta = { dataMode: "DEMO" | "LIVE"; scenario: Scenario; currency: string; timezone: string; range: Range };
export type ApiResult<T> = { data: T; meta: DemoMeta };

export type Num = ValueState<number>;
export type DailyPoint = { date: string; revenue: number; orders: number; adSpend: number; /** Contribution after ads for the day. */ profit: number };

export type FindingGroup = "Ads" | "Products" | "Money" | "Delivery" | "Customers" | "Data quality";
export type EvidenceRow = { label: string; value: Num; unit: "egp" | "pct" | "count" | "units" | "days" | "ratio"; source: ValueSource | null; sourceLabel?: string };
export type Finding = {
  id: string;
  area: "ads" | "tracking" | "products" | "customers" | "money" | "orders" | "connections";
  group: FindingGroup;
  severity: "high" | "medium" | "low";
  title: string;
  /** One line: why this matters. */
  why: string;
  evidence: string;
  /** Advice only: Metrico never changes an external platform. */
  suggestion: string;
  /** What the merchant should check next. */
  nextCheck: string;
  /** Estimated monthly impact in EGP. Always an estimate, never actual data. */
  impact: Num;
  confidence: "high" | "medium" | "low";
  /** ISO time the underlying data was last refreshed. */
  freshness: string;
  evidenceRows: EvidenceRow[];
  /** Pictures that show what the finding is about: products and ad creatives. */
  visual?: { products?: { id: string; title: string }[]; creatives?: { id: string; name: string; channel: Channel; productId: string; productTitle: string; video: boolean }[] };
  /** The screen that shows these numbers. */
  href: string;
  linkLabel: string;
};

/** The Home numbers in the shared metric shape. Keys the screen does not get (no courier, an older server) are simply absent. */
export type HomeMetrics = Partial<Record<"netRevenue" | "grossSales" | "discounts" | "refunds" | "taxInPrices" | "shippingCharged" | "returnLoss" | "otherCosts" | "fixedCosts" | "oneOffExpenses" | "cogs" | "shippingCost" | "paymentFees" | "adSpend" | "adVat" | "contributionAfterAds" | "netProfit" | "profitPerOrder" | "roasOnDelivered" | "orders" | "aov" | "blendedRoas" | "codCollected" | "rtoExposure" | "deliveredShare" | "courierFees", import("@/shared/design-system/kit").Metric>>;
/** Sales by channel for the Home donut: orders per source from the first-party attribution, with the orders that have no touch kept apart as Not attributed. */
export type HomeChannels = { items: { key: string; label: string; orders: number; share: number | null }[]; notAttributed: number };
/** Why net profit moved, with the dates it was compared with. */
export type ProfitWhy = { from: string; to: string; lines: string[] };
export type HomeData = {
  /** Why net profit moved against the period before, in the server's sentences. */
  why?: ProfitWhy | null;
  /** Real data: the dates the changes are against, and the server's reason when there are none. */
  comparedWith?: Range | null;
  comparisonNote?: string | null;
  /** Up to which day ad spend is known. Absent when the store does not check it. */
  adFreshness?: import("@/modules/business-performance/ad-freshness.model").AdFreshness;
  kpis: { revenue: Num; orders: Num; adSpend: Num; netProfit: Num; /** Profit after variable costs and ads, before fixed costs. */ contribution: Num; roas: Num };
  /** Delivery KPIs: Connect a courier to see this without a courier; Courier-confirmed counts with Bosta. */
  delivery: { delivered: Num; refused: Num; deliveryRate: Num };
  daily: DailyPoint[];
  /** Shared metric shape for the new Home. Absent where the server does not send it yet: Home then shows today's numbers. */
  metrics?: HomeMetrics;
  /** Sales by channel (donut). */
  channels?: HomeChannels;
  topFindings: Finding[];
  /* Real-data extras. The demo store leaves them out. */
  /** Store currency; the demo store is in EGP. */ currency?: string;
  /** Whether a courier is connected (real data). The demo store reads this from its scenario. */ courierConnected?: boolean;
  /** Figures that are only partly known: Home reads them as "at least". */ partial?: { revenue?: boolean; adSpend?: boolean; contribution?: boolean };
  /** Open findings about purchase events reaching the ad platforms. */ trackingFindings?: Finding[];
  /** Set when the findings could not be read, so Home never reads as all clear. */ findingsError?: string;
  /** Real data: the ranked "Top recommendations", each a finding that carries a decision. Absent on the demo store and on a server that does not send them. */ recommendations?: { items: import("@/modules/advisor/advisor-feed.api").TopRecommendation[]; totalWithDecision: number; checking: boolean; error?: string };
};
export type BrainData = {
  evidence: { facts: { label: string; value: string }[]; dataQuality: { id: string; label: string; status: "ok" | "warning" }[] };
  context: {
    brandVoice: string; goals: { targetMargin: number; targetCostPerOrder: number }; rules: string[];
    notes: { author: string; date: string; text: string }[]; seasonality: { label: string; start: string; end: string }[];
    competitors: { name: string; positioning: string }[]; approvedClaims: string[]; bannedWords: string[];
    personas: { name: string; description: string }[]; productFacts: string[]; supplierLeadTimes: { supplier: string; days: number }[];
  };
};
export type CampaignRow = { id: string; /** Lead product of the campaign's ads. */ productId: string; productTitle: string; name: string; channel: Channel; daily: number[]; spend: number; clicks: number; purchases: number; reportedRevenue: number; roas: Num };
export type CreativeRow = { id: string; campaignId: string; productId: string; productTitle: string; video: boolean; name: string; channel: Channel; spend: number; purchases: number; frequency: number; ctrChangePct: number; fatigued: boolean };
/** The Ads screen's ROAS, driver tiles, platform table and drill-downs in the shared metric shape, one view per platform tab (one request). A field a platform does not report is an Unknown metric, never 0. */
export type AdsPlatformKey = "all" | "meta" | "tiktok" | "google";
type KitMetric = import("@/shared/design-system/kit").Metric;
export type AdsBoardView = {
  /** Ad spend with its daily series, for the chart beside ROAS. */ spend: KitMetric;
  /** Platform-reported ROAS. */ roas: KitMetric;
  /** ROAS on delivered orders is Shopify-based, so it only exists for All platforms and with a courier. */ roasDelivered: KitMetric | null;
  /** What drove the ROAS change (backend AHM-306). Null until the server sends it. */ drivers: { key: string; label: string; contribution: KitMetric }[] | null;
  tiles: { costPerSale: KitMetric; costPerClick: KitMetric; cpm: KitMetric; clickRate: KitMetric; clickToPurchase: KitMetric; orderValue: KitMetric };
  platforms: { channel: Channel; spend: KitMetric; roas: KitMetric; costPerSale: KitMetric; clickToPurchase: KitMetric; orderValue: KitMetric }[];
  drill: {
    frequency: KitMetric; adsAboveFatigue: KitMetric;
    /** Spend by what the campaigns are for, largest first. Absent on an older server. */ objectives?: { label: string; spend: KitMetric; cpm: KitMetric }[];
    steps: { key: string; label: string; value: KitMetric }[];
    unitsPerOrder: KitMetric; averagePrice: KitMetric; averageDiscount: KitMetric;
  };
};
export type AdsBoard = Record<AdsPlatformKey, AdsBoardView>;
export type AdsData = {
  /** The new Ads layout's numbers. Absent on an older server. */
  board?: AdsBoard;
  totals: { spend: number; /** False when no part of it is known: it is never drawn as 0. */ known?: boolean; reportedRevenue: number; purchases: number; roas: Num };
  byChannel: { channel: Channel; spend: number; known?: boolean; reportedRevenue: number; purchases: number; /** Real data: the platform's own ROAS, or null when it reports none. */ roas?: number | null }[];
  campaigns: CampaignRow[];
  creatives: CreativeRow[];
  topCreativesOfTheWeek: CreativeRow[];
};
export type DeliveryDay = { date: string; sent: number; failed: number };
export type PlatformDelivery = {
  platform: Channel; label: string; sent: number; accepted: number; failed: number;
  matchQuality: Num; matchQualityLabel: string;
  shopifyOrders: number;
  /** Share of Shopify orders that never became a purchase event. */
  gapPct: number | null;
  lastFailure: string | null;
  health: "healthy" | "attention" | "delayed"; healthNote?: string;
  daily: DeliveryDay[];
};
export type FunnelRow = { label: string; sessions: number; productViews: number; addToCart: number; checkout: number; purchases: number; share: number };
/** The Tracking screen's store funnel in the shared metric shape (backend AHM-236, AHM-307, AHM-308). Step percentages use the denominators of the storefront funnel read: cart over visits, checkout over carts, orders over checkouts. */
type FunnelMetric = import("@/shared/design-system/kit").Metric;
/** Visits by utm_campaign: how many visits carry one, and the campaigns with the most visits. */
export type UtmCampaigns = { taggedVisits: number; totalVisits: number; campaigns: number; items: { campaign: string; source: string | null; medium: string | null; visits: number; carts: number; orders: number }[] };
export type FunnelBoard = {
  visitToOrder: FunnelMetric;
  steps: { key: string; label: string; count: FunnelMetric; /** Share of the step before it; null for the first step. */ rate: FunnelMetric | null }[];
  unfinished: { count: FunnelMetric; value: FunnelMetric };
  /** What happened after the order; null without a courier. */
  afterOrder: { created: FunnelMetric; outcomes: { key: string; label: string; value: number; share: number }[]; returnRate: FunnelMetric } | null;
  /** Where orders are lost, ranked: a source and the step it loses visitors at (AHM-307). */
  lost: { key: string; label: string; lost: FunnelMetric; share: number }[];
  /** Cancelled before shipping, by reason (AHM-308). Null until the server sends it. */
  cancelled: null;
  /** Channel groups that expand to their sources. A row under the visit threshold is marked too few to judge. */
  channels: { key: string; label: string; sessions: number; cart: number | null; checkout: number | null; ordered: number | null; tooFew: boolean; sources: { key: string; label: string; sessions: number; cart: number | null; checkout: number | null; ordered: number | null; tooFew: boolean }[] }[];
  /** What the channel percentages are a share of: the step before (default) or all visits. */
  channelShareOf?: "previous" | "visits";
  visits: { sessions: FunnelMetric; onePageShare: FunnelMetric; minutesPerVisit: FunnelMetric; pagesPerVisit: FunnelMetric };
  /** Top UTM campaigns by visits. Null on an older server. */ campaigns: UtmCampaigns | null;
};
export type TrackingDetail = {
  /** The new store funnel layout's numbers. Absent on an older server. */
  board?: FunnelBoard;
  delivery: PlatformDelivery[];
  funnel: { total: Omit<FunnelRow, "label">; bySource: FunnelRow[]; byDevice: FunnelRow[]; /** Sessions by device class, shaped like GET /v1/stores/:storeId/pixel/analytics/devices. */ devices: DeviceBreakdown };
  attribution: {
    bySource: { source: string; orders: number; revenue: number; attributed: boolean }[];
    paths: { path: string; orders: number; multiTouch: boolean }[];
    compare: { channel: string; firstPartyOrders: number; platformReported: number; difference: number | null }[];
  };
};
/** The Products screen's summary cards and explorer tags in the shared metric shape (backend AHM-315, AHM-309, AHM-310). Parts whose backend is not there yet are null. */
/** The Customers screen's value-versus-cost, sales per customer and new-versus-returning numbers in the shared metric shape (backend AHM-315, AHM-187, AHM-261). Aggregates only: no customer is named or located. */
export type CustomersBoard = {
  value: { /** Before ads and fixed costs: the number the ratio is worked out from. */ contributionPerCustomer: import("@/shared/design-system/kit").Metric; /** Orders whose costs are all known; null when not sent. */ costedOrders: { known: number; total: number } | null; /** After ads and fixed costs. */ profitPerCustomer: import("@/shared/design-system/kit").Metric; costPerNewCustomer: import("@/shared/design-system/kit").Metric; /** Contribution per customer over cost per new customer. */ ratio: import("@/shared/design-system/kit").Metric; coverage: { known: number; total: number } | null };
  sales: { perCustomer: import("@/shared/design-system/kit").Metric; ordersPerCustomer: import("@/shared/design-system/kit").Metric; repeat: { key: string; label: string; customers: number; share: number }[] };
  newVsReturning: { firstTime: import("@/shared/design-system/kit").Metric; newSales: import("@/shared/design-system/kit").Metric; returningSales: import("@/shared/design-system/kit").Metric };
  /** By first-order month: the cohort size and the share who bought again. A month that has not happened is not listed. */
  cohorts: { cohort: string; size: number; boughtAgain: import("@/shared/design-system/kit").Metric }[];
};
export type CostLine = { category: "COGS" | "Shipping" | "Payment fees" | "Marketing" | "Operations" | "Other"; name: string; amount: number; source: ValueSource | null; sourceLabel?: string };
export type WaterfallStep = {
  id: string;
  label: string;
  kind: "plus" | "minus" | "total" | "info";
  amount: Num;
  source: ValueSource | null;
  sourceLabel?: string;
  /** Live data: when the amount is Unknown, the part that is known, shown as "at least". */
  atLeast?: number;
  /** Live data: how many inputs were known out of how many (orders, lines or items). */
  coverage?: { known: number; total: number } | null;
  notes?: string[];
  /** Custom costs filed under a category, shown when the step is expanded. */
  children?: { name: string; amount: Num; source: ValueSource | null; sourceLabel?: string }[];
};
export type MoneyRow = {
  label: string; from: string; to: string;
  gross: number; discounts: number; refunds: number; net: number;
  /** Only for a store that counts sales without VAT. */
  vat?: number;
  cogs: number; adSpend: number; /** Only for a store whose VAT on ad bills is a cost. */ adVat?: number; shipping: number; paymentFees: number; fixed: number; other: number; oneOff: number;
  profit: number;
  /** Every cost of the period, read the same way as the Total costs card. Null when any of them is not fully known. */
  costs?: number | null;
  /** Live data: keys whose value is only the known part (the line is Unknown or partial). Shown as "at least". */
  partial?: (keyof Omit<MoneyRow, "label" | "from" | "to" | "costs" | "partial">)[];
};
export type Granularity = "day" | "week" | "month";
export type RevenueStateKey = "ASSUMED" | "PENDING_UNVERIFIED" | "DELIVERED" | "EXCLUDED" | "UNKNOWN";
/** Costs in the shared metric shape: the parts add up to total costs (the parts plus returned-parcel fees). Per order is the server's own figure for the same period. */
export type CostBoard = {
  total: import("@/shared/design-system/kit").Metric;
  /** Percent of sales, 0 to 100. */ shareOfSales: import("@/shared/design-system/kit").Metric;
  parts: { key: string; label: string; metric: import("@/shared/design-system/kit").Metric; /** Percent of net sales, as the server sends it. */ share: number | null }[];
  /** Courier fees on refused and returned parcels, shown apart. Null without a courier. */
  returnFees: import("@/shared/design-system/kit").Metric | null;
  perOrder: { total: import("@/shared/design-system/kit").Metric; parts: { key: string; label: string; metric: import("@/shared/design-system/kit").Metric }[] };
};
export type MoneyData = {
  /** Why net profit moved against the period before, in the server's sentences. */
  why?: ProfitWhy | null;
  /** Real data: the dates the changes are against, and the server's reason when there are none. */
  comparedWith?: Range | null;
  comparisonNote?: string | null;
  /** The new Money layout's cost numbers. Absent on an older server. */
  costBoard?: CostBoard;
  /** Real data: the store currency. The demo store is in EGP. */
  currency?: string;
  /** Real data: the server's Money `metrics`, from which the cost cards are read. */
  metrics?: Record<string, import("@/shared/design-system/kit").Metric>;
  revenue: Num; refunds: number; costs: CostLine[]; /** The sample store only: real data has the server's own `metrics.totalCosts`. */ totalCosts?: number; netProfit: Num;
  shippingProfitLoss: Num; shippingSource: "Shopify shipping charge" | "Bosta courier fees" | string;
  waterfall: WaterfallStep[];
  /** All VAT customers paid. Shown for information, never subtracted again. */
  vatCollected?: { amount: Num; atLeast?: number };
  /** Share of recognised orders whose products all have a known cost. */
  costCoverage: Num;
  /** Revenue by state, the Business performance view. */
  revenueStates: { state: RevenueStateKey; orders: number; amount: Num }[];
  /** Expected revenue by order date. */
  expectedByDay: { date: string; amount: number }[];
  /** Live data only: what the statement could not work out, and the courier empty-state text. */
  dataQuality?: import("@/modules/business-performance/money-statement.api").MoneyDataQualityItem[];
  /** Up to which day ad spend is known. Absent when the store does not check it. */
  adFreshness?: import("@/modules/business-performance/ad-freshness.model").AdFreshness;
  /** The last day of the period. */
  to?: string;
  refusedOrdersMessage?: string;
  /** Live data has no revenue-by-state or expected-revenue series yet. */
  live?: boolean;
  /** When revenue counts, and what that leaves waiting. Both live and demo data say it. */
  revenueBasis?: RevenueBasisInfo & { orderDate: string };
  /** Where the money is, stage by stage: Shopify sales, after every cost, Bosta cash and card payments. Absent on an older server. */
  moneyFlow?: MoneyFlow;
};
/** The ways to count revenue that can be asked for. */
export type MoneyBasisChoice = RevenueBasisKey;
export type MoneyReadOptions = { basis?: MoneyBasisChoice; /** What the page compares with; the period before when left out. */ compare?: import("@/shared/filters/shared-filters").ComparePeriod };
/** The Delivery screen's numbers in the shared metric shape (backend AHM-315). Courier-only parts are null without a courier; parts whose backend is not there yet are null too. */
export type DeliveryBoard = {
  courierConnected: boolean;
  /** Delivered orders with a courier; Shopify-fulfilled orders without one. */ delivered: import("@/shared/design-system/kit").Metric;
  /** Average days from pickup to door. Courier only. */ avgDays: import("@/shared/design-system/kit").Metric | null;
  outcomes: { key: string; label: string; value: number }[];
  /** Orders in "Delivered" above that the customer sent back afterwards. Courier only. */ returnedAfter?: number;
  /** Refunded orders that are already counted in the outcomes above (real data without a courier). */ refunded?: number;
  /** What customers paid for shipping against what the courier charged. */
  shipping: { paid: import("@/shared/design-system/kit").Metric; fees: import("@/shared/design-system/kit").Metric | null; covered: import("@/shared/design-system/kit").Metric | null };
  rightNow: { key: string; label: string; value: number; waitsOnYou: boolean }[] | null;
  cash: { onTheRoad: import("@/shared/design-system/kit").Metric; collectedNotPaid: import("@/shared/design-system/kit").Metric; /** Null when the courier sends no payout figure: the card is left out. */ paidOut: import("@/shared/design-system/kit").Metric | null } | null;
  pay: { key: string; label: string; orders: number; share: number }[] | null;
  returns: { returned: import("@/shared/design-system/kit").Metric; costPerReturn: import("@/shared/design-system/kit").Metric; byProduct: { key: string; label: string; rate: import("@/shared/design-system/kit").Metric }[] } | null;
  areas: { key: string; label: string; rate: import("@/shared/design-system/kit").Metric }[] | null;
};
export type ReportItem = {
  id: string; name: string; period: Range; createdAt: string;
  revenue: Num; orders: number; adSpend: number;
  completeness: "complete" | "partial" | "estimated";
  completenessNote?: string;
  /** Past reports never change: a correction adds a version. */
  versions: { version: number; date: string; note: string }[];
};
export type SavedView = { id: string; name: string; scope: "personal" | "team"; href: string; owner: string };
export type ScheduleRow = {
  id: string; name: string; reportId: string; recipients: string[]; frequency: "daily" | "weekly" | "monthly"; day: number; hour: number;
  lastResult: { status: "sent" | "failed"; at: string; reason?: string };
};
export type DataQualityGap = { id: string; kind: "Missing cost" | "Stale sync" | "Unmatched shipments" | "Unknown values" | "FX unavailable" | "Missing source"; severity: "high" | "medium" | "low"; title: string; detail: string; fixLabel: string; fixHref: string };
export type ConnectionRow = {
  id: string; name: string; kind: "store" | "ads" | "courier" | "gateway" | "ai"; status: "connected" | "not-connected"; note?: string;
  /** ISO time of the last successful sync; null when none. */
  lastSyncAt?: string | null;
  health?: "healthy" | "needs-attention" | "not-connected";
};
/** One sample exchange: what an assistant asked, the read-only tool it used and the answer. Sample data. */
export type AiSampleAnswer = { tool: string; question: string; answer: string[] };
export type AiClientRow = { id: string; name: string; connectedAt: string; lastUsedAt: string | null; access: "Read-only"; sample?: AiSampleAnswer };
export type ConnectionsData = { items: ConnectionRow[] };
export type CostItem = { id: string; name: string; category: CostLine["category"]; basis: "per unit" | "per order" | "% of revenue" | "monthly" | "one-off"; amount: number; scope: string; effective: string; source: ValueSource };
export type FeeRule = { id: string; gateway: string; percent: number | null; fixed: number | null; effective: string; actual: boolean; note?: string };
export type TeamMember = { id: string; email: string; role: "Owner" | "Admin" | "Analyst" | "Viewer"; status: "Active" | "Invited" };
export type SettingsDetail = {
  brain: BrainData["context"] & { targetRoas: number };
  products: { id: string; title: string; variants: string[]; shopifyCost: Num }[];
  /** Products with a cost against all products. Absent on an older server. */
  costCoverage?: { known: number; total: number };
  costItems: CostItem[];
  feeRules: FeeRule[];
  fixedCosts: { id: string; name: string; amount: number; effective: string }[];
  oneOffs: { id: string; name: string; amount: number; date: string }[];
  shipping: { current: "courier" | "shopify-charge" | "merchant-rule"; history: { from: string; source: string }[]; regions: Record<string, number>; flat: number };
  team: TeamMember[];
  billing: { plan: string; price: string; renews: string; usage: { label: string; used: number; limit: number }[] };
  store: { timezone: string; currency: string };
};
/** What Home and Money read from the server, on real data and on its demo store. */
export interface LiveClient {
  home(range: Range, options?: Pick<MoneyReadOptions, "compare">): Promise<ApiResult<HomeData>>;
  ads(range: Range): Promise<ApiResult<AdsData>>;
  syncHealth(): Promise<ApiResult<SyncHealth>>;
  money(range: Range, options?: MoneyReadOptions): Promise<ApiResult<MoneyData>>;
  moneyTable(range: Range, granularity: Granularity, options?: MoneyReadOptions): Promise<ApiResult<MoneyRow[]>>;
  /** Cost per delivered order. The comparison is the previous period of the same length, worked out by whoever answers. */
  costPerOrder(range: Range, compare: import("@/shared/filters/shared-filters").ComparePeriod): Promise<ApiResult<CostPerOrderResponse>>;
}
/** The examples built in the browser, for the pages the server's demo store has nothing for. */
export interface SampleClient {
  reportLibrary(): Promise<ApiResult<ReportItem[]>>;
  savedViews(): Promise<ApiResult<SavedView[]>>;
  schedules(): Promise<ApiResult<ScheduleRow[]>>;
  dataQuality(): Promise<ApiResult<DataQualityGap[]>>;
  connections(): Promise<ApiResult<ConnectionsData>>;
  aiClients(): Promise<ApiResult<AiClientRow[]>>;
  settingsDetail(): Promise<ApiResult<SettingsDetail>>;
}
