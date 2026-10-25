import type { IntelligenceRecommendation } from "./intelligence.types";
import { formatMoney, formatNumber } from "@/shared/lib/format";

const states: Record<string, string> = {
  STOCKOUT_RISK: "Running low",
  SOLD_OUT: "Out of stock",
  LOW_STOCK: "Low stock",
  OVERSTOCK_WEAK_DEMAND: "Slow-moving stock",
  IN_STOCK: "In stock",
  HEALTHY: "In stock",
};
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function numeric(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
export function merchantWords(value: string) {
  const replaced = value.replace(
    /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g,
    (word) => states[word] ?? word.toLowerCase().replaceAll("_", " "),
  );
  return replaced === replaced.toUpperCase() && /[A-Z]/.test(replaced)
    ? replaced.charAt(0).toUpperCase() + replaced.slice(1).toLowerCase()
    : replaced;
}
export function recommendationPresentation(
  action: IntelligenceRecommendation,
  storeCurrency: string,
) {
  const evidence = record(action.evidence);
  const current = record(evidence.current);
  const previous = record(evidence.comparison);
  const inventory = record(evidence.inventory ?? current.inventory);
  const commerce = record(evidence.commerce ?? current.commerce);
  const signal = record(evidence.signal);
  const rule = action.ruleId ?? "";
  const currency =
    typeof evidence.currency === "string" &&
    /^[A-Z]{3}$/.test(evidence.currency)
      ? evidence.currency
      : action.entityType === "PRODUCT"
        ? storeCurrency
        : null;
  const facts: Array<{ label: string; value: string; previous?: string }> = [];
  function fact(
    label: string,
    value: unknown,
    format: "money" | "ratio" | "percent" | "number" = "number",
    prior?: unknown,
  ) {
    const number = numeric(value);
    if (number == null || (format === "money" && !currency)) return;
    const text = (n: number) =>
      format === "money"
        ? formatMoney(n, currency!)
        : format === "ratio"
          ? `${n.toFixed(2)}×`
          : format === "percent"
            ? `${(n * 100).toFixed(2)}%`
            : formatNumber(n);
    const before = numeric(prior);
    facts.push({
      label,
      value: text(number),
      ...(before != null ? { previous: text(before) } : {}),
    });
  }
  let title = merchantWords(action.title || "Review this result");
  let summary = merchantWords(action.summary || "");
  const stock = typeof inventory.state === "string" ? inventory.state : null;
  if (action.category === "INVENTORY_SPEND_CONFLICT") {
    title =
      stock === "SOLD_OUT"
        ? "Ads are running for an out-of-stock product"
        : stock === "OVERSTOCK_WEAK_DEMAND"
          ? "Stock is moving slowly"
          : "Check stock before increasing ad spend";
    summary =
      stock === "OVERSTOCK_WEAK_DEMAND"
        ? "There is stock on hand, but no product sales in this period."
        : "Linked ads are spending while this product is close to selling out. Check remaining stock before increasing the budget.";
    fact("Units available", inventory.available);
    fact("Days at current sales pace", inventory.daysCover);
    fact(
      "Linked ad spend",
      evidence.mappedPaidSpend ?? record(current.advertising).spend,
      "money",
    );
  } else if (rule.includes("cpc_deterioration")) {
    title = "Clicks are getting more expensive";
    summary =
      "The cost of each ad click increased compared with the previous period. Review the audience, creative and offer before increasing spend.";
    fact(
      "Cost per click",
      current.cpc ?? signal.currentCpc,
      "money",
      previous.cpc ?? signal.comparisonCpc,
    );
    fact("Clicks", current.clicks, "number", previous.clicks);
  } else if (rule.includes("ctr_deterioration")) {
    title = "Fewer people are clicking your ads";
    summary =
      "A smaller share of ad impressions turned into clicks. Check whether the creative or offer needs updating.";
    fact(
      "Click-through rate",
      current.ctr ?? signal.currentCtr,
      "percent",
      previous.ctr ?? signal.comparisonCtr,
    );
    fact("Impressions", current.impressions, "number", previous.impressions);
  } else if (rule.includes("spend_up_efficiency_down")) {
    title = "Spending more for a lower return";
    summary =
      "Ad spend increased while the channel-reported return fell. Review performance before raising the budget further.";
    fact("Ad spend", current.spend, "money", previous.spend);
    fact(
      "Channel-reported ROAS",
      current.providerRoas,
      "ratio",
      previous.providerRoas,
    );
  } else if (rule.includes("conversions_down_spend_up")) {
    title = "Spending more with fewer conversions";
    summary =
      "The ad channel reported fewer conversions despite higher spend. Check the campaign before scaling it.";
    fact("Ad spend", current.spend, "money", previous.spend);
    fact(
      "Reported conversions",
      current.providerConversions,
      "number",
      previous.providerConversions,
    );
  } else if (rule.includes("negative_contribution")) {
    title = "Ad costs exceed this product’s contribution";
    summary =
      "This product’s contribution after linked advertising costs is below zero for the period.";
    fact("Contribution after ads", evidence.contributionAfterAds, "money");
    fact("Linked ad spend", evidence.mappedPaidSpend, "money");
    fact("Net product sales", commerce.netProductRevenue, "money");
  } else {
    fact(
      "Channel-reported ROAS",
      current.providerRoas,
      "ratio",
      previous.providerRoas,
    );
    fact(
      "Ad spend",
      current.spend ?? evidence.mappedPaidSpend,
      "money",
      previous.spend,
    );
    fact("Net product sales", commerce.netProductRevenue, "money");
  }
  const entityType =
    (
      {
        PRODUCT: "Product",
        VARIANT: "Variant",
        CAMPAIGN: "Campaign",
        GROUP: "Ad group",
        AD_SET: "Ad group",
        AD: "Ad",
        CREATIVE: "Creative",
        STORE: "Store",
        AD_ACCOUNT: "Ad account",
      } as Record<string, string>
    )[action.entityType] ?? "Store";
  const entityName =
    action.entityName?.trim() ||
    (action.entityType === "STORE"
      ? "Store-wide result"
      : `Selected ${entityType.toLowerCase()}`);
  const related = Array.isArray(evidence.campaignNames)
    ? evidence.campaignNames.filter(
        (n): n is string => typeof n === "string" && Boolean(n.trim()),
      )
    : typeof evidence.campaignName === "string"
      ? [evidence.campaignName]
      : [];
  return {
    title,
    summary,
    facts: facts.slice(0, 3),
    entityType,
    entityName,
    campaigns: [...new Set(related)]
      .filter((name) => name !== entityName)
      .slice(0, 2),
    status:
      stock && states[stock]
        ? states[stock]
        : action.severity === "CRITICAL"
          ? "Urgent"
          : action.severity === "HIGH"
            ? "High priority"
            : "Review",
    tone:
      action.severity === "CRITICAL" || stock === "SOLD_OUT"
        ? "danger"
        : action.severity === "HIGH"
          ? "warning"
          : "info",
    next: merchantWords(
      action.suggestedAction || action.decisionMessage || "Review this result.",
    ),
  };
}
