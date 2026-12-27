import type { CostPerOrderResponse } from "@/modules/business-performance/cost-per-order.api";
/* Typed, API-shaped demo responses (AHM-154). Every screen reads these through DemoClient,
   the same interface the real API client will implement. Fields that can be unknown,
   estimated, assumed or courier-confirmed use the design-system ValueState. */
import type { ValueSource, ValueState } from "@/shared/design-system/value-state";
import type { SyncHealth } from "@/modules/business-performance/business-performance.api";
import type { DeviceBreakdown } from "@/modules/tracking/storefront.api";
import type { MoneyFlow, RevenueBasisInfo, RevenueBasisKey } from "@/modules/business-performance/money-statement.api";

export type Scenario = "no-courier" | "bosta";
export const SCENARIOS: { id: Scenario; label: string; description: string }[] = [
  { id: "no-courier", label: "Store A: no courier", description: "Delivery assumed, Shopify shipping charge as cost, Connect a courier states." },
  { id: "bosta", label: "Store B: Bosta connected", description: "Courier-confirmed delivery, refusals, returns and Bosta fees." },
];

export type Range = { from: string; to: string };
export type Channel = "meta" | "tiktok" | "google";
export type AreaKey = "home" | "advisor" | "ads" | "tracking" | "products" | "customers" | "money" | "orders" | "reports" | "connections" | "settings";

export type DemoMeta = { dataMode: "DEMO" | "LIVE"; scenario: Scenario; currency: string; timezone: string; range: Range };
export type ApiResult<T> = { data: T; meta: DemoMeta };

export type Num = ValueState<number>;
export type DailyPoint = { date: string; revenue: number; orders: number; adSpend: number; /** Contribution after ads for the day. */ profit: number };

export type FindingGroup = "Ads" | "Products" | "Money" | "Delivery" | "Customers" | "Data quality";
export const FINDING_GROUPS: FindingGroup[] = ["Ads", "Products", "Money", "Delivery", "Customers", "Data quality"];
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
export type HomeMetrics = Partial<Record<"netRevenue" | "grossSales" | "discounts" | "refunds" | "taxInPrices" | "shippingCharged" | "returnLoss" | "otherCosts" | "fixedCosts" | "oneOffExpenses" | "cogs" | "shippingCost" | "paymentFees" | "adSpend" | "contributionAfterAds" | "netProfit" | "profitPerOrder" | "roasOnDelivered" | "orders" | "aov" | "blendedRoas" | "codCollected" | "rtoExposure" | "deliveredShare" | "courierFees", import("@/shared/design-system/kit").Metric>>;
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
export type SetupStep = {
  id: string; title: string; detail: string; status: "done" | "todo" | "skipped"; href: string; cta: string;
  optional?: boolean; /** 0..1, for steps with a measurable progress such as sync or cost coverage. */ progress?: number;
};
export type SetupChecklistData = { steps: SetupStep[] };
export type BrainData = {
  evidence: { facts: { label: string; value: string }[]; dataQuality: { id: string; label: string; status: "ok" | "warning" }[] };
  context: {
    brandVoice: string; goals: { targetMargin: number; targetCostPerOrder: number }; rules: string[];
    notes: { author: string; date: string; text: string }[]; seasonality: { label: string; start: string; end: string }[];
    competitors: { name: string; positioning: string }[]; approvedClaims: string[]; bannedWords: string[];
    personas: { name: string; description: string }[]; productFacts: string[]; supplierLeadTimes: { supplier: string; days: number }[];
  };
};
export type AdvisorData = { findings: Finding[]; brain: BrainData };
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
    steps: { key: string; label: string; value: KitMetric }[];
    unitsPerOrder: KitMetric; averagePrice: KitMetric; averageDiscount: KitMetric;
  };
};
export type AdsBoard = Record<AdsPlatformKey, AdsBoardView>;
export type AdsData = {
  /** The new Ads layout's numbers. Absent on an older server. */
  board?: AdsBoard;
  totals: { spend: number; reportedRevenue: number; purchases: number; roas: Num };
  byChannel: { channel: Channel; spend: number; reportedRevenue: number; purchases: number; /** Real data: the platform's own ROAS, or null when it reports none. */ roas?: number | null }[];
  campaigns: CampaignRow[];
  creatives: CreativeRow[];
  topCreativesOfTheWeek: CreativeRow[];
};
export type RegionRow = { region: string; orders: number; revenue: Num; spend: Num; deliveryRate: Num; refusalRate: Num };
export type RegionsData = { items: RegionRow[] };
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
export type SessionRow = { id: string; date: string; device: string; source: string; landing: string; steps: number; durationMinutes: number; order: string | null };
export type SessionDetail = SessionRow & { events: { step: string; time: string; page: string }[]; purchaseEventSent: boolean | null };
export type TrackingData = {
  eventDelivery: { platform: Channel; sent: number; matched: number; failed: number; healthPct: Num }[];
  funnel: { step: string; sessions: number }[];
  attribution: { channel: string; orders: number; revenue: number }[];
  sessions: number;
};
export type Str = ValueState<string>;
export type ProductRow = {
  id: string; title: string;
  unitsSold: number;
  /** Units times list price, before discounts and refunds. */
  revenue: number;
  /** Net revenue in the previous period of the same length, for the "vs previous" column. Unknown when nothing sold then. */
  revenuePrevious?: Num;
  /** What refunds took back from this product in the period. */
  returnsValue?: Num;
  /** ROAS this product needs to cover its cost and its ad spend; Unknown when it cannot cover its cost at all. */
  breakEvenRoas?: Num;
  /** Net revenue after discounts and refunds; adds up to the Home revenue. */
  netRevenue: Num;
  unitCost: Num;
  cogs: Num;
  /** Unknown when the cost is missing: never a profit built on a guess. */
  contribution: Num;
  /** Ad spend mapped to the product by its share of paid orders. Estimated. */
  mappedAdSpend: Num;
  /** Without a courier: Shopify refunds. With Bosta: Courier-confirmed returns and refusals. */
  returnRate: Num;
  marginPct: Num;
  stock: Num;
  daysOfCover: Num;
  stockOutDate: Str;
  reorderPoint: Num;
  stockValue: Num;
  /** Units sold per day over the last 30 days. */
  dailyUnits: number;
  leadTimeDays: number;
  safetyBufferDays: number;
};
/** The Products screen's summary cards and explorer tags in the shared metric shape (backend AHM-315, AHM-309, AHM-310). Parts whose backend is not there yet are null. */
export type ProductChipId = "all" | "selling" | "stalled" | "low" | "high-return";
export type ProductsBoard = {
  netSales: import("@/shared/design-system/kit").Metric;
  coverage: { known: number; total: number };
  top: { id: string; title: string; metric: import("@/shared/design-system/kit").Metric }[];
  adSales: {
    matched: import("@/shared/design-system/kit").Metric; mismatched: import("@/shared/design-system/kit").Metric;
    /** Sales from paid ads whose link had no campaign tag. */ noTag: import("@/shared/design-system/kit").Metric;
    byProduct: { id: string; title: string; metric: import("@/shared/design-system/kit").Metric }[];
  };
  advertisedStock: { id: string; title: string; daysOfCover: import("@/shared/design-system/kit").Metric; adSpend: import("@/shared/design-system/kit").Metric }[];
  discounts: { given: import("@/shared/design-system/kit").Metric; shareOfGross: import("@/shared/design-system/kit").Metric; marginWith: import("@/shared/design-system/kit").Metric; marginWithout: import("@/shared/design-system/kit").Metric; /** First-time buyers from discounts and how many came back (AHM-309). Null until the server sends it. */ buyers: null };
  /** Counts for the filter chips, and which chips each product belongs to. Both are the server's. */
  chips: { id: ProductChipId; label: string; count: number }[];
  tags: Record<string, ProductChipId[]>;
};
export type ProductsData = { board?: ProductsBoard; items: ProductRow[]; lowStockCount: number };
export type ProductDetailData = {
  product: ProductRow;
  variants: { id: string; title: string; sku: string; stock: Num; unitsSold: number }[];
  costBreakdown: { name: string; amount: Num; source: ValueSource | null }[];
  findings: Finding[];
};
export type CohortMonth = { retentionPct: number; ltv: number };
export type CustomerGroup = { label: string; customers: number; revenue: number; aov: number | null; repeatRatePct: Num };
/** The Customers screen's value-versus-cost, sales per customer and new-versus-returning numbers in the shared metric shape (backend AHM-315, AHM-187, AHM-261). Aggregates only: no customer is named or located. */
export type CustomersBoard = {
  value: { /** Before ads and fixed costs: the number the ratio is worked out from. */ contributionPerCustomer: import("@/shared/design-system/kit").Metric; /** Orders whose costs are all known; null when not sent. */ costedOrders: { known: number; total: number } | null; /** After ads and fixed costs. */ profitPerCustomer: import("@/shared/design-system/kit").Metric; costPerNewCustomer: import("@/shared/design-system/kit").Metric; /** Contribution per customer over cost per new customer. */ ratio: import("@/shared/design-system/kit").Metric; coverage: { known: number; total: number } | null };
  sales: { perCustomer: import("@/shared/design-system/kit").Metric; ordersPerCustomer: import("@/shared/design-system/kit").Metric; repeat: { key: string; label: string; customers: number; share: number }[] };
  newVsReturning: { firstTime: import("@/shared/design-system/kit").Metric; newSales: import("@/shared/design-system/kit").Metric; returningSales: import("@/shared/design-system/kit").Metric };
  /** By first-order month: the cohort size and the share who bought again. A month that has not happened is not listed. */
  cohorts: { cohort: string; size: number; boughtAgain: import("@/shared/design-system/kit").Metric }[];
};
export type CustomersData = {
  /** The new Customers layout's numbers. Absent on an older server. */
  board?: CustomersBoard;
  newCustomers: number; returningCustomers: number; ordersFromNew: number; ordersFromReturning: number;
  repeatRatePct: Num; aov: number;
  cohorts: { cohort: string; size: number; revenuePerCustomer: number }[];
  revenueNew: Num; revenueReturning: Num; aovNew: Num; aovReturning: Num;
  /** Average days from first to second order. */
  daysToSecondOrder: Num;
  /** Says which revenue the cohort table uses: Assumed without a courier, Courier-confirmed with Bosta. */
  revenueLabel: string;
  /** Months 0 to 12 after the first order. A month that has not happened yet is null, never 0. */
  cohortTable: { cohort: string; size: number; months: (CohortMonth | null)[] }[];
  byChannel: (CustomerGroup & { attributed: boolean })[];
  byProduct: CustomerGroup[];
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
  cogs: number; adSpend: number; shipping: number; paymentFees: number; fixed: number; other: number;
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
export type ShopifyStatus = "unfulfilled" | "fulfilled" | "partially fulfilled" | "cancelled" | "refunded";
export type OrderListRow = {
  id: string; date: string; total: number; status: ShopifyStatus; payment: string; region: string; source: string;
  delivery: "assumed-delivered" | "delivered" | "refused" | "returned" | "in-transit" | "cancelled";
  courierFee: Num; customerKey: string; shopifyUrl: string;
};
export type OrderDetailData = {
  id: string; date: string; status: ShopifyStatus; payment: string; region: string; source: string; customerKey: string;
  lines: { title: string; qty: number; price: number; lineTotal: number; unitCost: Num; costKnown: boolean }[];
  discount: number; refund: number; shippingCharged: number; total: number;
  costs: { name: string; amount: Num; source: ValueSource | null }[];
  contribution: Num; contributionNote: string | null; shippingCostSource: string;
  delivery: OrderListRow["delivery"];
  timeline: { step: string; date: string; source: ValueSource }[];
  shopifyUrl: string;
};
export type DeliveryGroup = { label: string; shipments: number; deliveryRate: Num; refusalRate: Num };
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
export type DeliveryData = {
  /** The new Delivery layout's numbers. Absent on an older server. */
  board?: DeliveryBoard;
  courierConnected: boolean;
  statusCounts: Record<ShopifyStatus, number>;
  avgFulfilHours: Num;
  rates: { deliveryRate: Num; refusalRate: Num; returnRate: Num };
  avgDeliveryDays: Num;
  feePerOrder: Num;
  funnel: { step: string; count: Num }[] | null;
  byRegion: DeliveryGroup[] | null;
  byProduct: DeliveryGroup[] | null;
  timeline: { date: string; delivered: number; returned: number }[] | null;
  unmatched: { tracking: string; createdAt: string; region: string; cod: number }[] | null;
};
export type OrderRow = { id: string; date: string; total: number; status: "fulfilled" | "cancelled" | "refunded"; delivery: "assumed-delivered" | "delivered" | "refused" | "returned" | "in-transit" | "cancelled" };
export type OrdersData = {
  count: number; gross: number;
  delivery: { delivered: Num; refused: Num; returned: Num; deliveryRate: Num; refusalRate: Num };
  recent: OrderRow[];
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
export type ReportsData = { revenue: number; orders: number; adSpend: number; saved: { id: string; name: string; schedule: string | null }[] };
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
export type SettingsData = { shippingCostSource: string; paymentFeeRules: { gateway: string; rule: string; label: ValueSource }[]; roles: { role: string; members: number }[]; plan: string };

export interface DemoClient {
  home(range: Range, options?: Pick<MoneyReadOptions, "compare">): Promise<ApiResult<HomeData>>;
  advisor(range: Range): Promise<ApiResult<AdvisorData>>;
  ads(range: Range): Promise<ApiResult<AdsData>>;
  regions(range: Range): Promise<ApiResult<RegionsData>>;
  tracking(range: Range): Promise<ApiResult<TrackingData>>;
  trackingDetail(range: Range): Promise<ApiResult<TrackingDetail>>;
  sessions(range: Range): Promise<ApiResult<SessionRow[]>>;
  sessionDetail(range: Range, id: string): Promise<ApiResult<SessionDetail | null>>;
  products(range: Range): Promise<ApiResult<ProductsData>>;
  productDetail(id: string, range: Range): Promise<ApiResult<ProductDetailData | null>>;
  customers(range: Range): Promise<ApiResult<CustomersData>>;
  money(range: Range, options?: MoneyReadOptions): Promise<ApiResult<MoneyData>>;
  moneyTable(range: Range, granularity: Granularity, options?: MoneyReadOptions): Promise<ApiResult<MoneyRow[]>>;
  /** Cost per delivered order. The comparison is the previous period of the same length, worked out by whoever answers. */
  costPerOrder(range: Range, compare: import("@/shared/filters/shared-filters").ComparePeriod): Promise<ApiResult<CostPerOrderResponse>>;
  orders(range: Range): Promise<ApiResult<OrdersData>>;
  ordersList(range: Range): Promise<ApiResult<OrderListRow[]>>;
  orderDetail(id: string): Promise<ApiResult<OrderDetailData | null>>;
  delivery(range: Range): Promise<ApiResult<DeliveryData>>;
  reports(range: Range): Promise<ApiResult<ReportsData>>;
  reportLibrary(): Promise<ApiResult<ReportItem[]>>;
  savedViews(): Promise<ApiResult<SavedView[]>>;
  schedules(): Promise<ApiResult<ScheduleRow[]>>;
  dataQuality(): Promise<ApiResult<DataQualityGap[]>>;
  syncHealth(): Promise<ApiResult<SyncHealth>>;
  connections(): Promise<ApiResult<ConnectionsData>>;
  aiClients(): Promise<ApiResult<AiClientRow[]>>;
  setupChecklist(): Promise<ApiResult<SetupChecklistData>>;
  settings(): Promise<ApiResult<SettingsData>>;
  settingsDetail(): Promise<ApiResult<SettingsDetail>>;
}
