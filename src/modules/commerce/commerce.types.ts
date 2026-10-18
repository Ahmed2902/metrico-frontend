export type MoneyMetrics = {
  gross: number;
  discounts: number;
  refunds: number;
  net: number;
  units: number;
  orders: number;
};
export type CommerceOrder = {
  id: string;
  date: string;
  paid: boolean;
  lines: Array<{
    productId: string | null;
    variantId: string | null;
    title: string;
    quantity: number;
    gross: number;
    discount: number;
    refunds: Array<{ date: string; units: number; amount: number }>;
  }>;
};
export type CommerceVariant = {
  id: string;
  productId: string;
  title: string;
  productTitle: string;
  active: boolean;
  tracked: boolean;
  backorders: boolean;
  availableForSale: boolean;
  available: number | null;
  observedSince: string | null;
  freshAt: string | null;
  inStockDays: number;
  historyDays: number;
};
export type Finding = {
  key: string;
  category:
    | "SALES"
    | "AVAILABILITY"
    | "REFUNDS"
    | "DISCOUNTS"
    | "BUNDLES"
    | "INVENTORY";
  severity: "HIGH" | "MEDIUM";
  title: string;
  summary: string;
  action: string;
  productId: string | null;
  evidence: Record<string, string | number | null>;
  limitations: string[];
};
export type ProductAnalysis = {
  id: string;
  title: string;
  current: MoneyMetrics;
  comparison: MoneyMetrics;
  change: number;
  quantityEffect: number;
  priceMixEffect: number;
};
export type VariantAnalysis = CommerceVariant & {
  sold28: number;
  daysCover: number | null;
  coverage: "FRESH" | "STALE" | "UNTRACKED" | "UNKNOWN";
  slow: boolean;
  soldShare: number | null;
};
export type PairAnalysis = {
  a: string;
  b: string;
  aTitle: string;
  bTitle: string;
  orders: number;
  baskets: number;
  confidence: number;
  lift: number;
};
export type RefundCohort = {
  productId: string;
  variantId?: string;
  title: string;
  currentUnits: number;
  currentRefunded: number;
  previousUnits: number;
  previousRefunded: number;
  currentRate: number | null;
  previousRate: number | null;
};
export type CommerceSnapshot = {
  version: 1;
  generatedAt: string;
  currency: string;
  timezone: string;
  days: number;
  window: {
    from: string;
    to: string;
    previousFrom: string;
    previousTo: string;
  };
  readiness: {
    complete: boolean;
    reason: string | null;
    evaluatedOrders: number;
    evaluatedVariants: number;
    historyFrom: string;
    limitations: string[];
  };
  current: MoneyMetrics;
  comparison: MoneyMetrics;
  change: number;
  unpaidOrders: number;
  refundActivity?: {
    currentAmount: number;
    previousAmount: number;
    currentUnits: number;
    previousUnits: number;
  };
  products: ProductAnalysis[];
  variants: VariantAnalysis[];
  pairs: PairAnalysis[];
  refundCohorts: RefundCohort[];
  basketCoverage: { orders: number; skippedLargeBaskets: number };
  findings: (Finding & { state?: string })[];
  methodology: string[];
};
