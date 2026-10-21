import type { IntelligenceRecommendation } from "@/modules/intelligence/intelligence.types";
import type { OverviewDashboardResponse } from "@/modules/overview/overview.api";
import type { PixelBehaviorOverview } from "@/modules/pixel/pixel.types";

export type InsightTone = "positive" | "warning" | "danger" | "info" | "neutral";
export type PixelEvidenceState = "inactive" | "loading" | "error" | "ready";

export type MerchantInsight = {
  id: string;
  tone: InsightTone;
  title: string;
  body: string;
  href?: string;
  actionLabel?: string;
};

export type MerchantAction = {
  id: string;
  priority: number;
  title: string;
  body: string;
  href: string;
  actionLabel: string;
};

export type InsightSource = {
  label: string;
  detail: string;
  state: "ready" | "warning" | "unavailable";
};

export type MerchantBrief = {
  headline: string;
  summary: string;
  period: string;
  changes: MerchantInsight[];
  attention: MerchantInsight[];
  positives: MerchantInsight[];
  actions: MerchantAction[];
  sources: InsightSource[];
};

export type StrideAnswer = {
  topic: "performance" | "economics" | "advertising" | "inventory" | "storefront" | "priority" | "general";
  title: string;
  answer: string;
  details: string[];
  actions: Array<{ label: string; href: string }>;
  sources: string[];
  caveat?: string;
};

export type BriefInput = {
  dashboard: OverviewDashboardResponse;
  pixel?: PixelBehaviorOverview | null;
  pixelState?: PixelEvidenceState;
  pixelError?: string | null;
};

const HIGH_CHANGE = 0.05;
const FLAT_CHANGE = 0.015;

type InventoryRow = Extract<OverviewDashboardResponse["sections"]["inventory"], { available: true }>["data"]["items"][number];

export function buildMerchantBrief(input: BriefInput): MerchantBrief {
  const { dashboard, pixel } = input;
  const overview = dashboard.overview;
  const intelligence = dashboard.sections.intelligence;
  const inventory = dashboard.sections.inventory;
  const recommendations = intelligence.available ? intelligence.data.recommendations : [];
  const inventoryRows = inventory.available ? inventory.data.items : [];
  const diagnosticInventoryRisk = lowCoverRows(inventoryRows);
  const inventoryTrusted = overview.availability.inventoryMode === "TRUSTED";
  const inventoryRisk = inventoryTrusted ? diagnosticInventoryRisk : [];
  const meta = overview.advertising.find((row) => row.currency === overview.currency) ?? null;
  const revenueChange = overview.commerce.change.netOrderValue;
  const contributionChange = overview.profitability.change.contributionAfterAds;

  const summaryParts = [
    revenueChange == null
      ? `Net revenue is ${money(overview.commerce.current.netOrderValue, overview.currency)} for the current period.`
      : `Net revenue ${movementWord(revenueChange)} ${formatChangeMagnitude(revenueChange)} to ${money(overview.commerce.current.netOrderValue, overview.currency)}.`,
  ];

  if (overview.profitability.current.contributionAfterAds == null) {
    summaryParts.push("Contribution after ads is unavailable because product-cost coverage is not complete enough to calculate it safely.");
  } else if ((revenueChange ?? 0) > HIGH_CHANGE && (contributionChange ?? 0) < -HIGH_CHANGE) {
    summaryParts.push(`Revenue grew, but contribution after ads fell ${formatChangeMagnitude(contributionChange)}, so the extra sales did not translate into healthier post-ad economics.`);
  } else if (contributionChange != null) {
    summaryParts.push(`Contribution after ads ${movementWord(contributionChange)} ${formatChangeMagnitude(contributionChange)} to ${money(overview.profitability.current.contributionAfterAds, overview.currency)}.`);
  }

  if (intelligence.available && intelligence.data.highPriorityCount > 0) {
    summaryParts.push(`Metrico has ${intelligence.data.highPriorityCount} high-priority decision${intelligence.data.highPriorityCount === 1 ? "" : "s"} waiting for review.`);
  }

  const changes: MerchantInsight[] = [
    {
      id: "commerce",
      tone: toneForChange(revenueChange),
      title: revenueChange == null ? "Commerce performance" : `Revenue ${movementWord(revenueChange)} ${formatChangeMagnitude(revenueChange)}`,
      body: `${money(overview.commerce.current.netOrderValue, overview.currency)} from ${integer(overview.commerce.current.orders)} orders and ${integer(overview.commerce.current.units)} units in the current window.`,
      href: "/app/analytics",
      actionLabel: "Open analytics",
    },
  ];

  if (meta) {
    const signal = advertisingSignal(meta.current.providerRoas, meta.change.providerRoas, meta.change.spend, meta.change.cpa);
    changes.push({
      id: "advertising",
      tone: signal.tone,
      title: signal.title,
      body: `${money(meta.current.spend, meta.currency)} spend · ${ratio(meta.current.providerRoas)} provider ROAS${meta.current.cpa == null ? "" : ` · ${money(meta.current.cpa, meta.currency)} CPA`}. ${signal.body}`,
      href: "/app/ads",
      actionLabel: "Open advertising",
    });
  } else if (overview.availability.meta.connected) {
    changes.push({
      id: "advertising-currency",
      tone: "warning",
      title: `No ${overview.currency} Meta evidence in this window`,
      body: "Metrico is keeping foreign-currency advertising rows isolated instead of blending them into store-currency economics.",
      href: "/app/ads",
      actionLabel: "Review advertising",
    });
  }

  if (pixel) {
    const understanding = pixel.understanding?.current;
    changes.push({
      id: "storefront",
      tone: toneForChange(pixel.change.linkedPurchaseRate ?? null),
      title: `Storefront conversion ${pixel.current.linkedPurchaseRate == null ? "is still forming" : `is ${percent(pixel.current.linkedPurchaseRate)}`}`,
      body: storefrontSummary(pixel),
      href: "/app/behavior",
      actionLabel: "Open storefront",
    });
    if (understanding?.largestFunnelDropStage && understanding.largestFunnelDropRate != null) {
      changes.push({
        id: "funnel-drop",
        tone: understanding.largestFunnelDropRate >= 0.5 ? "warning" : "info",
        title: `Largest funnel drop: ${funnelStageLabel(understanding.largestFunnelDropStage)}`,
        body: `${percent(understanding.largestFunnelDropRate)} of the relevant observed sessions drop at this stage. This identifies where the loss occurs; it does not by itself prove the cause.`,
        href: "/app/behavior",
        actionLabel: "Inspect funnel",
      });
    }
  }

  if (inventory.available) {
    if (inventoryTrusted) {
      changes.push({
        id: "inventory",
        tone: inventoryRisk.length ? "warning" : "positive",
        title: inventoryRisk.length
          ? `${inventoryRisk.length} inventory variant${inventoryRisk.length === 1 ? "" : "s"} inside a 14-day stock window`
          : "No trusted inventory variants are inside the 14-day stock window",
        body: inventoryRisk.length
          ? `${inventoryRisk.slice(0, 3).map((row) => `${variantLabel(row)} (${row.daysCover?.toFixed(1)}d)`).join(", ")}${inventoryRisk.length > 3 ? ` and ${inventoryRisk.length - 3} more` : ""}.`
          : "Current trusted inventory has more than 14 days of observed cover, or no usable sales velocity is available.",
        href: "/app/inventory",
        actionLabel: "Open inventory",
      });
    } else if (diagnosticInventoryRisk.length) {
      changes.push({
        id: "inventory-diagnostic",
        tone: "neutral",
        title: `${diagnosticInventoryRisk.length} low-cover variant${diagnosticInventoryRisk.length === 1 ? "" : "s"} are visible diagnostically`,
        body: `Inventory mode is ${overview.availability.inventoryMode.toLowerCase()}. Metrico will show the low-cover rows, but it will not turn them into restock recommendations until inventory is trusted.`,
        href: "/app/settings/inventory",
        actionLabel: "Review inventory trust",
      });
    }
  }

  const attention: MerchantInsight[] = recommendations.slice(0, 4).map((recommendation) => ({
    id: `decision:${recommendation.ruleId}:${recommendation.entityId ?? recommendation.title}`,
    tone: recommendation.severity === "CRITICAL" || recommendation.severity === "HIGH" ? "danger" : recommendation.severity === "MEDIUM" ? "warning" : "info",
    title: recommendation.title,
    body: recommendation.decisionMessage ?? recommendation.suggestedAction,
    href: "/app/intelligence",
    actionLabel: "Review decision",
  }));

  if (contributionChange != null && contributionChange < -HIGH_CHANGE && overview.profitability.current.contributionAfterAds != null) {
    attention.push({
      id: "contribution-pressure",
      tone: "danger",
      title: `Contribution after ads fell ${formatChangeMagnitude(contributionChange)}`,
      body: "Post-ad economics weakened versus the previous period. Review product economics and paid-media pressure before treating topline growth as healthy growth.",
      href: "/app/analytics",
      actionLabel: "Inspect economics",
    });
  }

  if (inventoryRisk.length) {
    const first = inventoryRisk[0];
    attention.push({
      id: "stock-pressure",
      tone: first.daysCover != null && first.daysCover <= 7 ? "danger" : "warning",
      title: `${variantLabel(first)} is closest to stock pressure`,
      body: `${integer(first.available)} units available at ${first.unitsPerDay.toFixed(2)} observed units/day, or about ${first.daysCover?.toFixed(1)} days of cover.`,
      href: "/app/inventory",
      actionLabel: "Review stock",
    });
  }

  if (pixel?.dataQuality.state === "DEGRADED" || pixel?.dataQuality.state === "NOT_READY") {
    attention.push({
      id: "pixel-quality",
      tone: "warning",
      title: "Storefront evidence has a data-quality limitation",
      body: pixel.dataQuality.limitations[0] ?? "Metrico Pixel data is not fully ready for confident storefront interpretation.",
      href: "/app/settings/data-quality",
      actionLabel: "Review data health",
    });
  }

  const positives: MerchantInsight[] = [];
  if (revenueChange != null && revenueChange > HIGH_CHANGE) {
    positives.push({
      id: "positive-revenue",
      tone: "positive",
      title: `Revenue improved ${formatChangeMagnitude(revenueChange)}`,
      body: `Current net revenue is ${money(overview.commerce.current.netOrderValue, overview.currency)} versus ${money(overview.commerce.comparison.netOrderValue, overview.currency)} in the previous window.`,
      href: "/app/analytics",
      actionLabel: "See performance",
    });
  }
  if (contributionChange != null && contributionChange > HIGH_CHANGE && overview.profitability.current.contributionAfterAds != null) {
    positives.push({
      id: "positive-contribution",
      tone: "positive",
      title: `Contribution after ads improved ${formatChangeMagnitude(contributionChange)}`,
      body: `Current contribution after ads is ${money(overview.profitability.current.contributionAfterAds, overview.currency)} with ${percent(overview.profitability.current.costCoverage)} product-cost coverage.`,
      href: "/app/analytics",
      actionLabel: "Inspect economics",
    });
  }
  if ((overview.blended.change.mer ?? 0) > HIGH_CHANGE && overview.blended.current.mer != null) {
    positives.push({
      id: "positive-mer",
      tone: "positive",
      title: `Blended MER improved ${formatChangeMagnitude(overview.blended.change.mer)}`,
      body: `Shopify net order value is now ${ratio(overview.blended.current.mer)} the same-currency Meta spend in the current period.`,
      href: "/app/analytics",
      actionLabel: "Inspect blended performance",
    });
  }
  if ((pixel?.change.linkedPurchaseRate ?? 0) > HIGH_CHANGE && pixel) {
    positives.push({
      id: "positive-conversion",
      tone: "positive",
      title: `Observed storefront conversion improved ${formatChangeMagnitude(pixel.change.linkedPurchaseRate)}`,
      body: `${integer(pixel.current.linkedPurchaseSessions)} observed sessions linked to a Shopify purchase in the current window.`,
      href: "/app/behavior",
      actionLabel: "Open storefront",
    });
  }
  if (!attention.length) {
    positives.push({
      id: "positive-no-urgent",
      tone: "positive",
      title: "No urgent deterministic issue is currently surfaced",
      body: "Metrico has not found a high-priority decision or trusted stock/data-quality warning in the evidence available to this brief.",
      href: "/app/intelligence",
      actionLabel: "Review all decisions",
    });
  }

  const pixelState = resolvedPixelState(input);
  const sources: InsightSource[] = [
    {
      label: "Shopify commerce",
      state: overview.availability.shopify.orderHistory.syncReady ? "ready" : "warning",
      detail: overview.availability.shopify.orderHistory.syncReady
        ? "Orders, refunds and product economics are available as commerce truth."
        : "Order-history coverage still needs attention before long-window commerce conclusions are treated as complete.",
    },
    {
      label: "Meta Ads",
      state: overview.availability.meta.connected ? "ready" : "unavailable",
      detail: overview.availability.meta.connected
        ? `${overview.availability.meta.selectedAdAccounts} selected account${overview.availability.meta.selectedAdAccounts === 1 ? "" : "s"}; provider attribution stays separate from Shopify truth.`
        : "Meta is not connected, so paid-media explanations are limited.",
    },
    pixelSource(pixel, pixelState, input.pixelError),
    {
      label: "Inventory",
      state: inventoryTrusted ? "ready" : "warning",
      detail: inventoryTrusted
        ? "Shopify inventory is trusted for deterministic stock-risk decisions."
        : `Inventory is ${overview.availability.inventoryMode.toLowerCase()} and remains diagnostic only; it cannot create restock actions.`,
    },
  ];

  return {
    headline: briefHeadline(revenueChange, contributionChange, recommendations.length, inventoryRisk.length),
    summary: summaryParts.join(" "),
    period: `${overview.window.current.from} → ${overview.window.current.to} vs ${overview.window.comparison.from} → ${overview.window.comparison.to}`,
    changes,
    attention,
    positives: positives.slice(0, 4),
    actions: buildActions(recommendations, inventoryRisk, pixel, contributionChange),
    sources,
  };
}

export function answerStrideQuestion(question: string, input: BriefInput): StrideAnswer {
  const topic = classifyQuestion(question.trim().toLowerCase());
  const { dashboard, pixel } = input;
  const overview = dashboard.overview;
  const intelligence = dashboard.sections.intelligence;
  const inventory = dashboard.sections.inventory;
  const recommendations = intelligence.available ? intelligence.data.recommendations : [];
  const meta = overview.advertising.find((row) => row.currency === overview.currency) ?? null;
  const inventoryTrusted = overview.availability.inventoryMode === "TRUSTED";
  const diagnosticRisk = inventory.available ? lowCoverRows(inventory.data.items) : [];
  const riskRows = inventoryTrusted ? diagnosticRisk : [];

  if (topic === "economics") {
    const contribution = overview.profitability.current.contributionAfterAds;
    const contributionChange = overview.profitability.change.contributionAfterAds;
    const revenueChange = overview.commerce.change.netOrderValue;
    return {
      topic,
      title: "Your post-ad economics",
      answer: contribution == null
        ? "Metrico can explain revenue and ad pressure, but it cannot make a reliable profit-style conclusion until product-cost coverage is stronger."
        : (revenueChange ?? 0) > HIGH_CHANGE && (contributionChange ?? 0) < -HIGH_CHANGE
          ? "Revenue increased, but contribution after ads decreased. That means topline growth did not translate into healthier post-ad economics in this period."
          : `Contribution after ads ${movementWord(contributionChange)} ${formatChangeMagnitude(contributionChange)} while revenue ${movementWord(revenueChange)} ${formatChangeMagnitude(revenueChange)}.`,
      details: [
        `Net revenue is ${money(overview.commerce.current.netOrderValue, overview.currency)} (${changePhrase(revenueChange)} versus the previous period).`,
        contribution == null
          ? `Contribution after ads cannot be calculated safely because product-cost coverage is ${percent(overview.profitability.current.costCoverage)}.`
          : `Contribution after ads is ${money(contribution, overview.currency)} (${changePhrase(contributionChange)} versus the previous period).`,
        `Same-currency Meta spend included in blended economics is ${money(overview.blended.current.metaSpend, overview.currency)}.`,
      ],
      actions: [{ label: "Open analytics", href: "/app/analytics" }, { label: "Review decisions", href: "/app/intelligence" }],
      sources: ["Shopify orders/refunds", "Product cost coverage", "Same-currency Meta spend"],
      caveat: "Metrico labels this as contribution after ads rather than accounting profit. Taxes, operating expenses and unmodeled costs are not silently inferred.",
    };
  }

  if (topic === "advertising") {
    if (!meta) {
      return {
        topic,
        title: "Paid-media evidence is limited",
        answer: overview.availability.meta.connected
          ? `Meta is connected, but there is no ${overview.currency} provider row to combine with store-currency economics in this window.`
          : "Meta is not connected, so Metrico cannot explain paid-media performance yet.",
        details: ["Metrico does not combine foreign currencies into a fake blended total."],
        actions: [{ label: "Open advertising", href: "/app/ads" }, { label: "Review integrations", href: "/app/integrations" }],
        sources: ["Meta provider connection state"],
      };
    }
    const weakEfficiency = (meta.change.spend ?? 0) > HIGH_CHANGE && (meta.change.providerRoas ?? 0) < -HIGH_CHANGE;
    return {
      topic,
      title: weakEfficiency ? "Paid efficiency weakened while spend increased" : "Paid-media performance summary",
      answer: weakEfficiency
        ? `Meta spend increased ${formatChangeMagnitude(meta.change.spend)}, while provider ROAS fell ${formatChangeMagnitude(meta.change.providerRoas)}. That is the clearest paid-efficiency warning in the current period.`
        : `Meta spend is ${money(meta.current.spend, meta.currency)} with ${ratio(meta.current.providerRoas)} provider ROAS. ${advertisingSignal(meta.current.providerRoas, meta.change.providerRoas, meta.change.spend, meta.change.cpa).body}`,
      details: [
        `Spend is ${money(meta.current.spend, meta.currency)} (${changePhrase(meta.change.spend)}).`,
        `Provider ROAS is ${ratio(meta.current.providerRoas)} (${changePhrase(meta.change.providerRoas)}).`,
        `CPA is ${meta.current.cpa == null ? "unavailable" : money(meta.current.cpa, meta.currency)} (${changePhrase(meta.change.cpa)}).`,
        `CTR is ${percent(meta.current.ctr)} and CPM is ${meta.current.cpm == null ? "unavailable" : money(meta.current.cpm, meta.currency)}.`,
      ],
      actions: [{ label: "Open advertising", href: "/app/ads" }, { label: "Review decisions", href: "/app/intelligence" }],
      sources: ["Meta provider attribution", "Selected Meta accounts"],
      caveat: "Meta-attributed purchases and ROAS are provider evidence, not Shopify order truth. Metric movement can identify where efficiency changed, but does not prove the underlying cause by itself.",
    };
  }

  if (topic === "inventory") {
    if (!inventory.available) {
      return {
        topic,
        title: "Inventory context is unavailable",
        answer: "Metrico does not currently have the inventory read model needed to explain stock pressure.",
        details: [],
        actions: [{ label: "Open inventory", href: "/app/inventory" }],
        sources: ["Shopify inventory"],
      };
    }
    if (!inventoryTrusted) {
      return {
        topic,
        title: "Inventory is visible, but not trusted for decisions",
        answer: diagnosticRisk.length
          ? `Metrico can see ${diagnosticRisk.length} low-cover variant${diagnosticRisk.length === 1 ? "" : "s"}, but inventory mode is ${overview.availability.inventoryMode.toLowerCase()}, so it will not recommend restocking from those rows.`
          : `Inventory mode is ${overview.availability.inventoryMode.toLowerCase()}, so Metrico is keeping stock data diagnostic instead of turning it into actions.`,
        details: diagnosticRisk.slice(0, 5).map((row) => `${variantLabel(row)}: ${row.daysCover?.toFixed(1)} days cover, ${integer(row.available)} available.`),
        actions: [{ label: "Review inventory trust", href: "/app/settings/inventory" }, { label: "Open inventory", href: "/app/inventory" }],
        sources: ["Shopify inventory diagnostic view"],
        caveat: "No restock action is generated until the merchant explicitly marks inventory trusted.",
      };
    }
    const nearest = riskRows[0];
    return {
      topic,
      title: riskRows.length ? `${riskRows.length} inventory variant${riskRows.length === 1 ? "" : "s"} need stock attention` : "No immediate trusted stock pressure",
      answer: nearest
        ? `${variantLabel(nearest)} is the closest tracked variant to stock pressure at about ${nearest.daysCover?.toFixed(1)} days of cover, based on ${nearest.unitsPerDay.toFixed(2)} observed units/day.`
        : "No trusted inventory row with usable velocity is currently inside a 14-day cover window.",
      details: riskRows.slice(0, 5).map((row) => `${variantLabel(row)}: ${row.daysCover?.toFixed(1)} days cover, ${integer(row.available)} available, ${row.unitsPerDay.toFixed(2)} observed units/day.`),
      actions: [{ label: "Open inventory", href: "/app/inventory" }],
      sources: ["Shopify inventory", "Observed sales velocity"],
    };
  }

  if (topic === "storefront") {
    const state = resolvedPixelState(input);
    if (state === "loading") {
      return {
        topic,
        title: "Storefront evidence is still loading",
        answer: "Metrico Pixel is active, but the current behavior read has not finished yet. I will update this explanation when the evidence arrives.",
        details: [],
        actions: [{ label: "Open Storefront", href: "/app/behavior" }],
        sources: ["Metrico Pixel request in progress"],
      };
    }
    if (state === "error") {
      return {
        topic,
        title: "Storefront evidence could not be loaded",
        answer: input.pixelError ?? "Metrico Pixel is active, but its current behavior evidence failed to load. This is a data-access problem, not evidence that the Pixel is inactive.",
        details: [],
        actions: [{ label: "Open Storefront", href: "/app/behavior" }, { label: "Review data health", href: "/app/settings/data-quality" }],
        sources: ["Metrico Pixel connection state"],
      };
    }
    if (!pixel || state === "inactive") {
      return {
        topic,
        title: "Storefront behavior is not available in this brief",
        answer: "Activate and collect Metrico Pixel evidence before asking Metrico to explain conversion and funnel behavior.",
        details: [],
        actions: [{ label: "Open Storefront", href: "/app/behavior" }, { label: "Review integrations", href: "/app/integrations" }],
        sources: ["Metrico Pixel"],
      };
    }
    const understanding = pixel.understanding?.current;
    const details = [
      `${integer(pixel.current.sessions)} observed sessions with ${percent(pixel.current.linkedPurchaseRate)} linked-purchase conversion.`,
      `${percent(pixel.current.addToCartRate)} add-to-cart session rate and ${percent(pixel.current.checkoutStartRate)} checkout-start session rate.`,
    ];
    if (understanding?.cartAbandonmentRate != null) details.push(`Observed cart abandonment is ${percent(understanding.cartAbandonmentRate)}.`);
    if (understanding?.checkoutAbandonmentRate != null) details.push(`Observed checkout abandonment is ${percent(understanding.checkoutAbandonmentRate)}.`);
    return {
      topic,
      title: understanding?.largestFunnelDropStage ? `The largest observed funnel drop is ${funnelStageLabel(understanding.largestFunnelDropStage)}` : "Storefront conversion summary",
      answer: storefrontSummary(pixel),
      details,
      actions: [{ label: "Open Storefront", href: "/app/behavior" }, { label: "Inspect sessions", href: "/app/behavior/sessions" }],
      sources: ["Metrico Pixel first-party events", "Shopify-linked purchase truth"],
      caveat: "Funnel evidence shows where users drop. It does not prove why they dropped without additional qualitative evidence or experimentation.",
    };
  }

  if (topic === "priority") {
    const top = recommendations[0];
    const brief = buildMerchantBrief(input);
    return {
      topic,
      title: top ? `Start with: ${top.title}` : brief.actions[0]?.title ?? "No urgent action is currently surfaced",
      answer: top
        ? `${top.decisionMessage ?? top.suggestedAction} This is the highest-ranked deterministic recommendation currently returned by Metrico.`
        : brief.actions[0]?.body ?? "The available evidence does not currently contain a high-priority deterministic recommendation.",
      details: brief.attention.slice(0, 4).map((item) => `${item.title}: ${item.body}`),
      actions: top
        ? [{ label: "Review decision", href: "/app/intelligence" }, ...brief.actions.slice(1, 3).map((item) => ({ label: item.actionLabel, href: item.href }))]
        : brief.actions.slice(0, 3).map((item) => ({ label: item.actionLabel, href: item.href })),
      sources: ["Metrico deterministic decision engine", "Commerce and provider evidence"],
    };
  }

  if (topic === "performance") {
    return {
      topic,
      title: "Business performance summary",
      answer: `Net revenue is ${money(overview.commerce.current.netOrderValue, overview.currency)}, ${changePhrase(overview.commerce.change.netOrderValue)} versus the previous period. Orders are ${integer(overview.commerce.current.orders)}, ${changePhrase(overview.commerce.change.orders)}.`,
      details: [
        `Blended MER is ${ratio(overview.blended.current.mer)} (${changePhrase(overview.blended.change.mer)}).`,
        `Contribution after ads is ${overview.profitability.current.contributionAfterAds == null ? "unavailable" : money(overview.profitability.current.contributionAfterAds, overview.currency)} (${changePhrase(overview.profitability.change.contributionAfterAds)}).`,
      ],
      actions: [{ label: "Open analytics", href: "/app/analytics" }, { label: "Open Overview", href: "/app/overview" }],
      sources: ["Shopify commerce truth", "Same-currency blended metrics"],
    };
  }

  const brief = buildMerchantBrief(input);
  return {
    topic: "general",
    title: brief.headline,
    answer: brief.summary,
    details: [...brief.attention.slice(0, 2), ...brief.positives.slice(0, 2)].map((item) => `${item.title}: ${item.body}`),
    actions: brief.actions.slice(0, 3).map((item) => ({ label: item.actionLabel, href: item.href })),
    sources: brief.sources.filter((source) => source.state !== "unavailable").map((source) => source.label),
  };
}

function buildActions(
  recommendations: IntelligenceRecommendation[],
  inventoryRisk: InventoryRow[],
  pixel: PixelBehaviorOverview | null | undefined,
  contributionChange: number | null,
): MerchantAction[] {
  const actions: MerchantAction[] = recommendations.slice(0, 3).map((recommendation, index) => ({
    id: `recommendation-${index}`,
    priority: index + 1,
    title: recommendation.title,
    body: recommendation.decisionMessage ?? recommendation.suggestedAction,
    href: "/app/intelligence",
    actionLabel: "Review decision",
  }));

  if (inventoryRisk.length) {
    actions.push({
      id: "action-inventory",
      priority: 20,
      title: `Review ${variantLabel(inventoryRisk[0])} before stock pressure gets worse`,
      body: `It has about ${inventoryRisk[0].daysCover?.toFixed(1)} days of observed cover remaining.`,
      href: "/app/inventory",
      actionLabel: "Review inventory",
    });
  }
  if (pixel?.understanding?.current.largestFunnelDropStage) {
    actions.push({
      id: "action-funnel",
      priority: 30,
      title: `Inspect ${funnelStageLabel(pixel.understanding.current.largestFunnelDropStage)}`,
      body: "This is currently the largest deterministic storefront funnel drop identified from first-party sessions.",
      href: "/app/behavior",
      actionLabel: "Inspect funnel",
    });
  }
  if (contributionChange != null && contributionChange < -HIGH_CHANGE) {
    actions.push({
      id: "action-economics",
      priority: 15,
      title: "Review post-ad economics",
      body: `Contribution after ads fell ${formatChangeMagnitude(contributionChange)} versus the previous period.`,
      href: "/app/analytics",
      actionLabel: "Inspect economics",
    });
  }
  return actions.sort((a, b) => a.priority - b.priority).slice(0, 6);
}

function lowCoverRows(rows: InventoryRow[]) {
  return rows
    .filter((row) => row.daysCover != null && row.daysCover <= 14)
    .sort((a, b) => (a.daysCover ?? Number.POSITIVE_INFINITY) - (b.daysCover ?? Number.POSITIVE_INFINITY));
}

function variantLabel(row: InventoryRow) {
  return `${row.product.title} · ${row.variant.displayName ?? row.variant.title}`;
}

function resolvedPixelState(input: BriefInput): PixelEvidenceState {
  if (input.pixelState) return input.pixelState;
  if (input.pixel) return "ready";
  return "inactive";
}

function pixelSource(pixel: PixelBehaviorOverview | null | undefined, state: PixelEvidenceState, error?: string | null): InsightSource {
  if (state === "loading") return { label: "Metrico Pixel", state: "warning", detail: "First-party storefront evidence is still loading." };
  if (state === "error") return { label: "Metrico Pixel", state: "warning", detail: error ?? "First-party storefront evidence could not be loaded." };
  if (!pixel || state === "inactive") return { label: "Metrico Pixel", state: "unavailable", detail: "No active first-party storefront evidence was included in this brief." };
  return {
    label: "Metrico Pixel",
    state: pixel.dataQuality.state === "READY" ? "ready" : "warning",
    detail: `First-party storefront evidence is ${pixel.dataQuality.state.toLowerCase().replace("_", " ")}.`,
  };
}

function briefHeadline(revenueChange: number | null, contributionChange: number | null, recommendationCount: number, inventoryRiskCount: number) {
  if (revenueChange == null && contributionChange == null) return "Current results are available, but the comparison period is not ready yet";
  if ((revenueChange ?? 0) > HIGH_CHANGE && (contributionChange ?? 0) < -HIGH_CHANGE) return "Revenue is growing, but the economics underneath it weakened";
  if ((revenueChange ?? 0) < -HIGH_CHANGE) return "Revenue weakened versus the previous period";
  if ((contributionChange ?? 0) > HIGH_CHANGE && (revenueChange ?? 0) > 0) return "Growth and post-ad economics both improved";
  if (recommendationCount > 0) return "The business is stable enough to read, but Metrico found decisions worth attention";
  if (inventoryRiskCount > 0) return "Performance is readable, with trusted supply pressure emerging in inventory";
  return "Your current business picture is stable across the evidence Metrico can verify";
}

function advertisingSignal(currentRoas: number | null, roasChange: number | null, spendChange: number | null, cpaChange: number | null) {
  if ((spendChange ?? 0) > HIGH_CHANGE && (roasChange ?? 0) < -HIGH_CHANGE) {
    return {
      tone: "danger" as const,
      title: "Paid efficiency weakened while spend increased",
      body: `Spend increased ${formatChangeMagnitude(spendChange)} while provider ROAS fell ${formatChangeMagnitude(roasChange)}${cpaChange != null && cpaChange > HIGH_CHANGE ? ` and CPA rose ${formatChangeMagnitude(cpaChange)}` : ""}.`,
    };
  }
  if ((roasChange ?? 0) > HIGH_CHANGE) {
    return { tone: "positive" as const, title: `Provider ROAS improved ${formatChangeMagnitude(roasChange)}`, body: `The current provider return is ${ratio(currentRoas)}.` };
  }
  return { tone: "info" as const, title: "Paid-media efficiency is broadly stable", body: `Provider ROAS movement is ${changePhrase(roasChange)} versus the previous period.` };
}

function storefrontSummary(pixel: PixelBehaviorOverview) {
  const understanding = pixel.understanding?.current;
  const conversionText = pixel.current.linkedPurchaseRate == null
    ? "Purchase conversion is not yet measurable from the observed cohort."
    : `${percent(pixel.current.linkedPurchaseRate)} of observed sessions linked to a Shopify purchase.`;
  if (understanding?.largestFunnelDropStage && understanding.largestFunnelDropRate != null) {
    return `${conversionText} The largest measured drop is ${funnelStageLabel(understanding.largestFunnelDropStage)} at ${percent(understanding.largestFunnelDropRate)}.`;
  }
  return `${conversionText} ${integer(pixel.current.sessions)} sessions are included in the current observed cohort.`;
}

function classifyQuestion(question: string): StrideAnswer["topic"] {
  if (/profit|margin|contribution|cogs|economics|making money|earn/.test(question)) return "economics";
  if (/ads|advert|meta|campaign|roas|cpa|ctr|cpm|spend|creative/.test(question)) return "advertising";
  if (/inventory|stock|restock|reorder|sku|sold out|out of stock/.test(question)) return "inventory";
  if (/conversion|checkout|cart|storefront|pixel|funnel|abandon|session/.test(question)) return "storefront";
  if (/what should|what do i|fix first|focus on first|priority|prioritize|action|do next/.test(question)) return "priority";
  if (/revenue|sales|orders|performance|doing|business/.test(question)) return "performance";
  return "general";
}

function toneForChange(change: number | null | undefined): InsightTone {
  if (change == null || Math.abs(change) < FLAT_CHANGE) return "neutral";
  return change > 0 ? "positive" : "warning";
}

function movementWord(change: number | null | undefined) {
  if (change == null) return "changed";
  if (Math.abs(change) < FLAT_CHANGE) return "held roughly flat at";
  return change > 0 ? "increased" : "decreased";
}

function changePhrase(change: number | null | undefined) {
  if (change == null) return "with no reliable comparison available";
  if (Math.abs(change) < FLAT_CHANGE) return "roughly flat";
  return `${change > 0 ? "up" : "down"} ${formatChangeMagnitude(change)}`;
}

function formatChangeMagnitude(change: number | null | undefined) {
  if (change == null) return "an unknown amount";
  return `${Math.abs(change * 100).toFixed(1)}%`;
}

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${value.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${currency}`;
  }
}

function integer(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function percent(value: number | null | undefined) {
  return value == null ? "unavailable" : `${(value * 100).toFixed(Math.abs(value) >= 0.1 ? 1 : 2)}%`;
}

function ratio(value: number | null | undefined) {
  return value == null ? "unavailable" : `${value.toFixed(2)}×`;
}

function funnelStageLabel(stage: string) {
  switch (stage) {
    case "SESSION_TO_PRODUCT": return "session → product view";
    case "PRODUCT_TO_CART": return "product view → add to cart";
    case "CART_TO_CHECKOUT": return "cart → checkout";
    case "CHECKOUT_TO_PURCHASE": return "checkout → purchase";
    default: return stage.toLowerCase().replaceAll("_", " ");
  }
}