import type { OverviewDashboardResponse } from "@/modules/overview/overview.api";
import type { PixelBehaviorOverview } from "@/modules/pixel/pixel.types";

export type InsightTone = "positive" | "warning" | "danger" | "info" | "neutral";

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

type BriefInput = {
  dashboard: OverviewDashboardResponse;
  pixel?: PixelBehaviorOverview | null;
};

const HIGH_CHANGE = 0.05;
const FLAT_CHANGE = 0.015;

export function buildMerchantBrief({ dashboard, pixel }: BriefInput): MerchantBrief {
  const overview = dashboard.overview;
  const intelligence = dashboard.sections.intelligence;
  const inventory = dashboard.sections.inventory;
  const commerce = overview.commerce;
  const profitability = overview.profitability;
  const meta = overview.advertising.find((row) => row.currency === overview.currency) ?? null;
  const recommendations = intelligence.available ? intelligence.data.recommendations : [];
  const inventoryRows = inventory.available ? inventory.data.items : [];
  const inventoryRisk = inventoryRows
    .filter((row) => row.daysCover != null && row.daysCover <= 14)
    .sort((a, b) => (a.daysCover ?? Number.POSITIVE_INFINITY) - (b.daysCover ?? Number.POSITIVE_INFINITY));

  const revenueChange = commerce.change.netOrderValue;
  const contributionChange = profitability.change.contributionAfterAds;
  const merChange = overview.blended.change.mer;

  const summaryParts: string[] = [];

  if (revenueChange != null) {
    summaryParts.push(
      `Net revenue ${movementWord(revenueChange)} ${formatChangeMagnitude(revenueChange)} to ${money(commerce.current.netOrderValue, overview.currency)}.`,
    );
  } else {
    summaryParts.push(`Net revenue is ${money(commerce.current.netOrderValue, overview.currency)} for the current period.`);
  }

  if (profitability.current.contributionAfterAds != null && contributionChange != null) {
    if ((revenueChange ?? 0) > HIGH_CHANGE && contributionChange < -HIGH_CHANGE) {
      summaryParts.push(
        `Revenue grew, but contribution after ads fell ${formatChangeMagnitude(contributionChange)}, so the extra sales did not translate into healthier post-ad economics.`,
      );
    } else {
      summaryParts.push(
        `Contribution after ads ${movementWord(contributionChange)} ${formatChangeMagnitude(contributionChange)} to ${money(profitability.current.contributionAfterAds, overview.currency)}.`,
      );
    }
  } else if (profitability.current.contributionAfterAds == null) {
    summaryParts.push("Contribution after ads is unavailable because product-cost coverage is not complete enough to calculate it safely.");
  }

  if (intelligence.available && intelligence.data.highPriorityCount > 0) {
    summaryParts.push(
      `Stride has ${intelligence.data.highPriorityCount} high-priority decision${intelligence.data.highPriorityCount === 1 ? "" : "s"} waiting for review.`,
    );
  }

  const changes: MerchantInsight[] = [];
  changes.push({
    id: "commerce",
    tone: toneForChange(revenueChange),
    title: revenueChange == null ? "Commerce performance" : `Revenue ${movementWord(revenueChange)} ${formatChangeMagnitude(revenueChange)}`,
    body: `${money(commerce.current.netOrderValue, overview.currency)} from ${integer(commerce.current.orders)} orders and ${integer(commerce.current.units)} units in the current window.`,
    href: "/app/analytics",
    actionLabel: "Open analytics",
  });

  if (meta) {
    const roasChange = meta.change.providerRoas;
    const spendChange = meta.change.spend;
    const cpaChange = meta.change.cpa;
    const signal = advertisingSignal(meta.current.providerRoas, roasChange, spendChange, cpaChange);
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
      body: "Stride is keeping foreign-currency advertising rows isolated instead of blending them into store-currency economics.",
      href: "/app/ads",
      actionLabel: "Review advertising",
    });
  }

  if (pixel) {
    const conversion = pixel.current.linkedPurchaseRate;
    const conversionChange = pixel.change.linkedPurchaseRate ?? null;
    const understanding = pixel.understanding?.current;
    changes.push({
      id: "storefront",
      tone: toneForChange(conversionChange),
      title: `Storefront conversion ${conversion == null ? "is still forming" : `is ${percent(conversion)}`}`,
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
    changes.push({
      id: "inventory",
      tone: inventoryRisk.length ? "warning" : "positive",
      title: inventoryRisk.length
        ? `${inventoryRisk.length} product${inventoryRisk.length === 1 ? "" : "s"} inside a 14-day stock window`
        : "No tracked products are inside the 14-day stock window",
      body: inventoryRisk.length
        ? `${inventoryRisk.slice(0, 3).map((row) => `${row.product.title} (${row.daysCover?.toFixed(1)}d)`).join(", ")}${inventoryRisk.length > 3 ? ` and ${inventoryRisk.length - 3} more` : ""}.`
        : "Current tracked inventory has more than 14 days of observed cover, or no usable sales velocity is available.",
      href: "/app/inventory",
      actionLabel: "Open inventory",
    });
  }

  const attention: MerchantInsight[] = [];
  for (const recommendation of recommendations.slice(0, 4)) {
    attention.push({
      id: `decision:${recommendation.ruleId}:${recommendation.entityId ?? recommendation.title}`,
      tone: recommendation.severity === "CRITICAL" ? "danger" : recommendation.severity === "HIGH" ? "danger" : recommendation.severity === "MEDIUM" ? "warning" : "info",
      title: recommendation.title,
      body: recommendation.decisionMessage ?? recommendation.suggestedAction,
      href: "/app/intelligence",
      actionLabel: "Review decision",
    });
  }

  if (contributionChange != null && contributionChange < -HIGH_CHANGE && profitability.current.contributionAfterAds != null) {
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
      title: `${first.product.title} is closest to stock pressure`,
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
      body: pixel.dataQuality.limitations[0] ?? "Stride Pixel data is not fully ready for confident storefront interpretation.",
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
      body: `Current net revenue is ${money(commerce.current.netOrderValue, overview.currency)} versus ${money(commerce.comparison.netOrderValue, overview.currency)} in the previous window.`,
      href: "/app/analytics",
      actionLabel: "See performance",
    });
  }
  if (contributionChange != null && contributionChange > HIGH_CHANGE && profitability.current.contributionAfterAds != null) {
    positives.push({
      id: "positive-contribution",
      tone: "positive",
      title: `Contribution after ads improved ${formatChangeMagnitude(contributionChange)}`,
      body: `Current contribution after ads is ${money(profitability.current.contributionAfterAds, overview.currency)} with ${percent(profitability.current.costCoverage)} product-cost coverage.`,
      href: "/app/analytics",
      actionLabel: "Inspect economics",
    });
  }
  if (merChange != null && merChange > HIGH_CHANGE && overview.blended.current.mer != null) {
    positives.push({
      id: "positive-mer",
      tone: "positive",
      title: `Blended MER improved ${formatChangeMagnitude(merChange)}`,
      body: `Shopify net order value is now ${ratio(overview.blended.current.mer)} the same-currency Meta spend in the current period.`,
      href: "/app/analytics",
      actionLabel: "Inspect blended performance",
    });
  }
  if (pixel?.change.linkedPurchaseRate != null && pixel.change.linkedPurchaseRate > HIGH_CHANGE) {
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
      body: "Stride has not found a high-priority decision or obvious stock/data-quality warning in the evidence available to this brief.",
      href: "/app/intelligence",
      actionLabel: "Review all decisions",
    });
  }

  const actions = buildActions(recommendations, inventoryRisk, pixel, contributionChange);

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
    {
      label: "Stride Pixel",
      state: pixel ? (pixel.dataQuality.state === "READY" ? "ready" : "warning") : "unavailable",
      detail: pixel
        ? `First-party storefront evidence is ${pixel.dataQuality.state.toLowerCase().replace("_", " ")}.`
        : "No first-party storefront evidence was included in this brief.",
    },
    {
      label: "Inventory",
      state: overview.availability.inventoryMode === "TRUSTED" ? "ready" : "warning",
      detail: overview.availability.inventoryMode === "TRUSTED"
        ? "Shopify inventory is trusted for deterministic stock-risk decisions."
        : "Inventory is visible but not currently trusted for decision rules.",
    },
  ];

  return {
    headline: briefHeadline(revenueChange, contributionChange, recommendations.length, inventoryRisk.length),
    summary: summaryParts.join(" "),
    period: `${overview.window.current.from} → ${overview.window.current.to} vs ${overview.window.comparison.from} → ${overview.window.comparison.to}`,
    changes,
    attention,
    positives: positives.slice(0, 4),
    actions,
    sources,
  };
}

export function answerStrideQuestion(question: string, input: BriefInput): StrideAnswer {
  const normalized = question.trim().toLowerCase();
  const topic = classifyQuestion(normalized);
  const { dashboard, pixel } = input;
  const overview = dashboard.overview;
  const intelligence = dashboard.sections.intelligence;
  const inventory = dashboard.sections.inventory;
  const meta = overview.advertising.find((row) => row.currency === overview.currency) ?? null;
  const recommendations = intelligence.available ? intelligence.data.recommendations : [];
  const inventoryRows = inventory.available ? inventory.data.items : [];
  const riskRows = inventoryRows.filter((row) => row.daysCover != null && row.daysCover <= 14).sort((a, b) => (a.daysCover ?? 9999) - (b.daysCover ?? 9999));

  if (topic === "economics") {
    const contribution = overview.profitability.current.contributionAfterAds;
    const change = overview.profitability.change.contributionAfterAds;
    const revenueChange = overview.commerce.change.netOrderValue;
    const details: string[] = [
      `Net revenue is ${money(overview.commerce.current.netOrderValue, overview.currency)} (${changePhrase(revenueChange)} versus the previous period).`,
    ];
    if (contribution == null) {
      details.push(`Contribution after ads cannot be calculated safely because product-cost coverage is ${percent(overview.profitability.current.costCoverage)}.`);
    } else {
      details.push(`Contribution after ads is ${money(contribution, overview.currency)} (${changePhrase(change)} versus the previous period).`);
    }
    details.push(`Same-currency Meta spend included in blended economics is ${money(overview.blended.current.metaSpend, overview.currency)}.`);
    return {
      topic,
      title: "Your post-ad economics",
      answer: contribution == null
        ? "Stride can explain revenue and ad pressure, but it cannot make a reliable profit-style conclusion until product-cost coverage is stronger."
        : (revenueChange ?? 0) > HIGH_CHANGE && (change ?? 0) < -HIGH_CHANGE
          ? "Revenue increased, but contribution after ads decreased. That means topline growth did not translate into healthier post-ad economics in this period."
          : `Contribution after ads ${movementWord(change)} ${formatChangeMagnitude(change)} while revenue ${movementWord(revenueChange)} ${formatChangeMagnitude(revenueChange)}.`,
      details,
      actions: [
        { label: "Open analytics", href: "/app/analytics" },
        { label: "Review decisions", href: "/app/intelligence" },
      ],
      sources: ["Shopify orders/refunds", "Product cost coverage", "Same-currency Meta spend"],
      caveat: "Stride labels this as contribution after ads rather than accounting profit. Taxes, operating expenses and unmodeled costs are not silently inferred.",
    };
  }

  if (topic === "advertising") {
    if (!meta) {
      return {
        topic,
        title: "Paid-media evidence is limited",
        answer: overview.availability.meta.connected
          ? `Meta is connected, but there is no ${overview.currency} provider row to combine with store-currency economics in this window.`
          : "Meta is not connected, so Stride cannot explain paid-media performance yet.",
        details: ["Stride does not combine foreign currencies into a fake blended total."],
        actions: [{ label: "Open advertising", href: "/app/ads" }, { label: "Review integrations", href: "/app/integrations" }],
        sources: ["Meta provider connection state"],
      };
    }
    const details = [
      `Spend is ${money(meta.current.spend, meta.currency)} (${changePhrase(meta.change.spend)}).`,
      `Provider ROAS is ${ratio(meta.current.providerRoas)} (${changePhrase(meta.change.providerRoas)}).`,
      `CPA is ${meta.current.cpa == null ? "unavailable" : money(meta.current.cpa, meta.currency)} (${changePhrase(meta.change.cpa)}).`,
      `CTR is ${percent(meta.current.ctr)} and CPM is ${meta.current.cpm == null ? "unavailable" : money(meta.current.cpm, meta.currency)}.`,
    ];
    const weakEfficiency = (meta.change.spend ?? 0) > HIGH_CHANGE && (meta.change.providerRoas ?? 0) < -HIGH_CHANGE;
    return {
      topic,
      title: weakEfficiency ? "Paid efficiency weakened while spend increased" : "Paid-media performance summary",
      answer: weakEfficiency
        ? `Meta spend increased ${formatChangeMagnitude(meta.change.spend)}, while provider ROAS fell ${formatChangeMagnitude(meta.change.providerRoas)}. That is the clearest paid-efficiency warning in the current period.`
        : `Meta spend is ${money(meta.current.spend, meta.currency)} with ${ratio(meta.current.providerRoas)} provider ROAS. ${advertisingSignal(meta.current.providerRoas, meta.change.providerRoas, meta.change.spend, meta.change.cpa).body}`,
      details,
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
        answer: "Stride does not currently have the inventory read model needed to explain stock pressure.",
        details: [],
        actions: [{ label: "Open inventory", href: "/app/inventory" }],
        sources: ["Shopify inventory"],
      };
    }
    const nearest = riskRows[0];
    return {
      topic,
      title: riskRows.length ? `${riskRows.length} product${riskRows.length === 1 ? "" : "s"} need stock attention` : "No immediate tracked stock pressure",
      answer: nearest
        ? `${nearest.product.title} is the closest tracked item to stock pressure at about ${nearest.daysCover?.toFixed(1)} days of cover, based on ${nearest.unitsPerDay.toFixed(2)} observed units/day.`
        : "No tracked inventory row with usable velocity is currently inside a 14-day cover window.",
      details: riskRows.slice(0, 5).map((row) => `${row.product.title}: ${row.daysCover?.toFixed(1)} days cover, ${integer(row.available)} available, ${row.unitsPerDay.toFixed(2)} observed units/day.`),
      actions: [{ label: "Open inventory", href: "/app/inventory" }],
      sources: ["Shopify inventory", "Observed sales velocity"],
      caveat: overview.availability.inventoryMode === "TRUSTED" ? undefined : "Inventory is not currently marked trusted for automated decision rules, so treat this as visibility rather than a trusted decision signal.",
    };
  }

  if (topic === "storefront") {
    if (!pixel) {
      return {
        topic,
        title: "Storefront behavior is not available in this brief",
        answer: "Activate and collect Stride Pixel evidence before asking Stride to explain conversion and funnel behavior.",
        details: [],
        actions: [{ label: "Open Storefront", href: "/app/behavior" }, { label: "Review integrations", href: "/app/integrations" }],
        sources: ["Stride Pixel"],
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
      sources: ["Stride Pixel first-party events", "Shopify-linked purchase truth"],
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
        ? `${top.decisionMessage ?? top.suggestedAction} This is the highest-ranked deterministic recommendation currently returned by Stride.`
        : brief.actions[0]?.body ?? "The available evidence does not currently contain a high-priority deterministic recommendation.",
      details: brief.attention.slice(0, 4).map((item) => `${item.title}: ${item.body}`),
      actions: top
        ? [{ label: "Review decision", href: "/app/intelligence" }, ...brief.actions.slice(1, 3).map((item) => ({ label: item.actionLabel, href: item.href }))]
        : brief.actions.slice(0, 3).map((item) => ({ label: item.actionLabel, href: item.href })),
      sources: ["Stride deterministic decision engine", "Commerce and provider evidence"],
    };
  }

  if (topic === "performance") {
    const revenueChange = overview.commerce.change.netOrderValue;
    const orderChange = overview.commerce.change.orders;
    const merChange = overview.blended.change.mer;
    return {
      topic,
      title: "Business performance summary",
      answer: `Net revenue is ${money(overview.commerce.current.netOrderValue, overview.currency)}, ${changePhrase(revenueChange)} versus the previous period. Orders are ${integer(overview.commerce.current.orders)}, ${changePhrase(orderChange)}.`,
      details: [
        `Blended MER is ${ratio(overview.blended.current.mer)} (${changePhrase(merChange)}).`,
        `Contribution after ads is ${overview.profitability.current.contributionAfterAds == null ? "unavailable" : money(overview.profitability.current.contributionAfterAds, overview.currency)} (${changePhrase(overview.profitability.change.contributionAfterAds)}).`,
      ],
      actions: [{ label: "Open analytics", href: "/app/analytics" }, { label: "Open Home", href: "/app/overview" }],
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
  recommendations: OverviewDashboardResponse["sections"]["intelligence"] extends infer _T ? Array<{
    title: string;
    suggestedAction: string;
    decisionMessage?: string | null;
  }> : never,
  inventoryRisk: Array<{ product: { title: string }; daysCover: number | null }>,
  pixel: PixelBehaviorOverview | null | undefined,
  contributionChange: number | null,
): MerchantAction[] {
  const actions: MerchantAction[] = [];
  recommendations.slice(0, 3).forEach((recommendation, index) => {
    actions.push({
      id: `recommendation-${index}`,
      priority: index + 1,
      title: recommendation.title,
      body: recommendation.decisionMessage ?? recommendation.suggestedAction,
      href: "/app/intelligence",
      actionLabel: "Review decision",
    });
  });

  if (inventoryRisk.length) {
    actions.push({
      id: "action-inventory",
      priority: 20,
      title: `Review ${inventoryRisk[0].product.title} before stock pressure gets worse`,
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

function briefHeadline(revenueChange: number | null, contributionChange: number | null, recommendationCount: number, inventoryRiskCount: number) {
  if ((revenueChange ?? 0) > HIGH_CHANGE && (contributionChange ?? 0) < -HIGH_CHANGE) return "Revenue is growing, but the economics underneath it weakened";
  if ((revenueChange ?? 0) < -HIGH_CHANGE) return "Revenue weakened versus the previous period";
  if ((contributionChange ?? 0) > HIGH_CHANGE && (revenueChange ?? 0) > 0) return "Growth and post-ad economics both improved";
  if (recommendationCount > 0) return "The business is stable enough to read, but Stride found decisions worth attention";
  if (inventoryRiskCount > 0) return "Performance is readable, with supply pressure emerging in inventory";
  return "Your current business picture is stable across the evidence Stride can verify";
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
    return {
      tone: "positive" as const,
      title: `Provider ROAS improved ${formatChangeMagnitude(roasChange)}`,
      body: `The current provider return is ${ratio(currentRoas)}.`,
    };
  }
  return {
    tone: "info" as const,
    title: "Paid-media efficiency is broadly stable",
    body: `Provider ROAS movement is ${changePhrase(roasChange)} versus the previous period.`,
  };
}

function storefrontSummary(pixel: PixelBehaviorOverview) {
  const current = pixel.current;
  const understanding = pixel.understanding?.current;
  const conversionText = current.linkedPurchaseRate == null
    ? "Purchase conversion is not yet measurable from the observed cohort."
    : `${percent(current.linkedPurchaseRate)} of observed sessions linked to a Shopify purchase.`;
  if (understanding?.largestFunnelDropStage && understanding.largestFunnelDropRate != null) {
    return `${conversionText} The largest measured drop is ${funnelStageLabel(understanding.largestFunnelDropStage)} at ${percent(understanding.largestFunnelDropRate)}.`;
  }
  return `${conversionText} ${integer(current.sessions)} sessions are included in the current observed cohort.`;
}

function classifyQuestion(question: string): StrideAnswer["topic"] {
  if (/profit|margin|contribution|cogs|economics|making money|earn/.test(question)) return "economics";
  if (/ads|advert|meta|campaign|roas|cpa|ctr|cpm|spend|creative/.test(question)) return "advertising";
  if (/inventory|stock|restock|reorder|sku|sold out|out of stock/.test(question)) return "inventory";
  if (/conversion|checkout|cart|storefront|pixel|funnel|abandon|session/.test(question)) return "storefront";
  if (/what should|what do i|fix first|priority|prioritize|action|do next|focus on/.test(question)) return "priority";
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
  const value = Math.abs(change * 100);
  return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 1)}%`;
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
