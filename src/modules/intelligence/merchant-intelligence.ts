import type { CommerceSnapshot } from "../analytics/commerce-analysis.types";
import type {
  IntelligenceRecommendation,
  RecommendationLifecycleState,
} from "./intelligence.types";
import { recommendationEntityLabel } from "./intelligence.navigation";
import { recommendationKind } from "./intelligence.selectors";

export type CommerceFinding = CommerceSnapshot["findings"][number];
export type MerchantAction = {
  id: string;
  groupKey: string;
  title: string;
  entity: string;
  productId: string | null;
  summary: string;
  next: string;
  severity: string;
  kind: "RISK" | "OPPORTUNITY";
  source: "commerce" | "decision";
  state: RecommendationLifecycleState;
  recommendation?: IntelligenceRecommendation;
  finding?: CommerceFinding;
};
export type ActionGroup = {
  key: string;
  primary: MerchantAction;
  items: MerchantAction[];
};

const copy: Partial<Record<IntelligenceRecommendation["category"], string>> = {
  INVENTORY_SPEND_CONFLICT: "Check stock before increasing spend",
  PRODUCT_ADS_ECONOMICS: "Review advertising costs for this product",
  MAPPING_HEALTH: "Check which products your ads promote",
  ATTRIBUTION_HEALTH: "Review missing advertising attribution",
  DATA_QUALITY: "Check the data behind your results",
};
export function decisionAction(
  item: IntelligenceRecommendation,
  state = item.lifecycleState,
): MerchantAction {
  const productId = item.entityType === "PRODUCT" ? item.entityId : null;
  return {
    id: `decision:${item.occurrenceKey}`,
    groupKey: productId
      ? `product:${productId}`
      : `decision:${item.evidence.provider ?? "ALL"}:${item.evidence.accountId ?? ""}:${item.entityType}:${item.entityId ?? item.occurrenceKey}`,
    title:
      item.ruleId === "unified_inventory_overstock_weak_demand"
        ? "Review slow-moving stock"
        : item.ruleId === "unified_profitable_product_low_paid_support"
          ? "Review this product’s advertising support"
          : (copy[item.category] ?? item.title),
    entity: recommendationEntityLabel(item),
    productId,
    summary: item.summary,
    next: item.decisionMessage || item.suggestedAction,
    severity: item.severity,
    kind: recommendationKind(item),
    source: "decision",
    state: state ?? "OPEN",
    recommendation: item,
  };
}
export function commerceAction(
  item: CommerceFinding,
  products: CommerceSnapshot["products"] = [],
): MerchantAction {
  return {
    id: `commerce:${item.key}`,
    groupKey: item.productId
      ? `product:${item.productId}`
      : `commerce:${item.key}`,
    title: item.title,
    entity:
      products.find((product) => product.id === item.productId)?.title ??
      (item.productId ? "Shopify product" : "Store-wide finding"),
    productId: item.productId,
    summary: item.summary,
    next: item.action,
    severity: item.severity,
    kind: item.category === "BUNDLES" ? "OPPORTUNITY" : "RISK",
    source: "commerce",
    state: asLifecycle(item.state),
    finding: item,
  };
}
function asLifecycle(value?: string): RecommendationLifecycleState {
  return value === "REVIEWED" || value === "RESOLVED" || value === "DISMISSED"
    ? value
    : "OPEN";
}
const severityRank: Record<string, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};
export function groupActions(items: MerchantAction[]): ActionGroup[] {
  const ordered = [...items].sort(
    (a, b) =>
      (severityRank[b.severity] ?? 0) - (severityRank[a.severity] ?? 0) ||
      (b.recommendation?.priority ?? 0) - (a.recommendation?.priority ?? 0) ||
      a.id.localeCompare(b.id),
  );
  const groups = new Map<string, ActionGroup>();
  for (const item of ordered) {
    const group = groups.get(item.groupKey);
    if (group) group.items.push(item);
    else
      groups.set(item.groupKey, {
        key: item.groupKey,
        primary: item,
        items: [item],
      });
  }
  return [...groups.values()];
}
export function isActiveAction(item: MerchantAction) {
  return item.state === "OPEN" || item.state === "REVIEWED";
}
export function changeLabel(
  current: number | null | undefined,
  previous: number | null | undefined,
) {
  if (
    current == null ||
    previous == null ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous) ||
    previous === 0
  )
    return "Comparison unavailable";
  const value = ((current - previous) / Math.abs(previous)) * 100;
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}% vs previous period`;
}
export function stockForProduct(data: CommerceSnapshot, id: string) {
  const variants = data.variants.filter(
    (item) => item.productId === id && item.active,
  );
  if (
    !variants.length ||
    variants.some(
      (item) =>
        item.coverage !== "FRESH" || !item.tracked || item.available === null,
    )
  )
    return "Stock unavailable";
  const total = variants.reduce((sum, item) => sum + (item.available ?? 0), 0);
  return `${total} units available`;
}
export function evidenceEntries(evidence: Record<string, unknown>) {
  const hidden =
    /confidence|qualityscore|evidencequality|accountid|provider$|currency$|^current$|^comparison$|^signal$|occurrence|threshold/i;
  return Object.entries(evidence).filter(
    ([key, value]) =>
      !hidden.test(key) &&
      (value === null ||
        typeof value === "number" ||
        typeof value === "string"),
  );
}
export function actionEvidence(item: MerchantAction): Array<[string, unknown]> {
  const evidence =
    item.recommendation?.evidence ?? item.finding?.evidence ?? {};
  const current = evidence.current;
  const record =
    current && typeof current === "object" && !Array.isArray(current)
      ? (current as Record<string, unknown>)
      : evidence;
  const preferred = [
    "available",
    "daysCover",
    "spend",
    "providerRoas",
    "mappedPaidSpend",
    "contributionAfterAds",
    "netProductRevenue",
    "currentRate",
    "refundedUnits",
    "orders",
    "refunds",
    "current",
    "previous",
  ];
  const nested = ["inventory", "commerce", "advertising", "storefront"].flatMap(
    (key) => {
      const value = record[key];
      return value && typeof value === "object" && !Array.isArray(value)
        ? evidenceEntries(value as Record<string, unknown>)
        : [];
    },
  );
  const entries = [
    ...new Map([...evidenceEntries(record), ...nested]).entries(),
  ];
  return entries
    .sort(
      ([a], [b]) =>
        (preferred.includes(a) ? preferred.indexOf(a) : 100) -
        (preferred.includes(b) ? preferred.indexOf(b) : 100),
    )
    .slice(0, 2);
}
export function evidenceLabel(key: string) {
  return (
    (
      {
        providerRoas: "Channel ROAS",
        mappedPaidSpend: "Linked ad spend",
        contributionAfterAds: "Contribution after ads",
        netProductRevenue: "Net product sales",
        daysCover: "Days of stock",
        available: "Units available",
      } as Record<string, string>
    )[key] ??
    key
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replaceAll("_", " ")
      .toLowerCase()
  );
}

export function spendByCurrency(
  rows: Array<{
    currency?: string | null;
    current: { evidenceAvailable: boolean; spend: number | null };
    comparison: { evidenceAvailable: boolean; spend: number | null };
  }>,
) {
  const currencies = new Map<
    string,
    { currency: string; current: number; previous: number | null }
  >();
  let incomplete = rows.length === 0;
  for (const row of rows) {
    if (
      !row.currency ||
      !row.current.evidenceAvailable ||
      row.current.spend === null
    ) {
      incomplete = true;
      continue;
    }
    const item = currencies.get(row.currency) ?? {
      currency: row.currency,
      current: 0,
      previous: 0,
    };
    item.current += row.current.spend;
    item.previous =
      item.previous !== null &&
      row.comparison.evidenceAvailable &&
      row.comparison.spend !== null
        ? item.previous + row.comparison.spend
        : null;
    currencies.set(row.currency, item);
  }
  return { items: [...currencies.values()], incomplete };
}
