import type { IntelligenceRecommendation } from "./intelligence.types";

const observationStart = "2026-09-01T00:00:00.000Z";
const observationEnd = "2026-09-07T23:59:59.999Z";
const comparisonStart = "2026-08-25T00:00:00.000Z";
const comparisonEnd = "2026-08-31T23:59:59.999Z";

function recommendation(
  overrides: Partial<IntelligenceRecommendation> &
    Pick<
      IntelligenceRecommendation,
      | "ruleId"
      | "category"
      | "severity"
      | "entityType"
      | "title"
      | "summary"
      | "suggestedAction"
      | "decisionAction"
      | "decisionConfidence"
      | "decisionMessage"
      | "evidenceQuality"
      | "attributionPrecision"
      | "evidence"
    >,
): IntelligenceRecommendation {
  const impactScore = overrides.impactScore ?? 0.8;
  const confidenceScore = overrides.confidenceScore ?? 0.9;
  const urgencyScore = overrides.urgencyScore ?? 0.8;
  const entityId = overrides.entityId ?? `scenario:${overrides.ruleId}`;

  return {
    ruleId: overrides.ruleId,
    ruleVersion: overrides.ruleVersion ?? "2",
    category: overrides.category,
    severity: overrides.severity,
    entityType: overrides.entityType,
    entityId,
    externalEntityId: overrides.externalEntityId ?? null,
    title: overrides.title,
    summary: overrides.summary,
    suggestedAction: overrides.suggestedAction,
    impactScore,
    confidenceScore,
    urgencyScore,
    evidenceQuality: overrides.evidenceQuality,
    attributionPrecision: overrides.attributionPrecision,
    limitations: overrides.limitations ?? [],
    observationStart: overrides.observationStart ?? observationStart,
    observationEnd: overrides.observationEnd ?? observationEnd,
    comparisonStart: overrides.comparisonStart ?? comparisonStart,
    comparisonEnd: overrides.comparisonEnd ?? comparisonEnd,
    evidence: overrides.evidence,
    blockers: overrides.blockers,
    priority: overrides.priority ?? impactScore * confidenceScore * urgencyScore,
    decisionAction: overrides.decisionAction,
    decisionConfidence: overrides.decisionConfidence,
    decisionBasis: "DETERMINISTIC_RULE",
    decisionMessage: overrides.decisionMessage,
    occurrenceKey: overrides.occurrenceKey ?? `scenario:${overrides.ruleId}:${entityId}`,
    lifecycleState: overrides.lifecycleState ?? "OPEN",
    lifecycleUpdatedAt: overrides.lifecycleUpdatedAt ?? null,
  };
}

export const intelligenceScenarioRecommendations: IntelligenceRecommendation[] = [
  recommendation({
    ruleId: "campaign_efficiency_deterioration",
    category: "CAMPAIGN_EFFICIENCY",
    severity: "HIGH",
    entityType: "CAMPAIGN",
    entityId: "scenario:campaign:high",
    externalEntityId: "meta-campaign-high",
    title: "Spend increased while efficiency deteriorated",
    summary:
      "Spend rose 25.7% while ROAS fell 31.6%, CPA increased 39.6% and CTR declined 24.7% versus the previous 7-day period.",
    suggestedAction: "Review delivery, audiences and creatives before increasing spend further.",
    impactScore: 0.94,
    confidenceScore: 0.96,
    urgencyScore: 0.9,
    evidenceQuality: "HIGH",
    attributionPrecision: "META_PROVIDER",
    decisionAction: "REDUCE",
    decisionConfidence: "HIGH",
    decisionMessage:
      "Reduce or cap further spend while you investigate the efficiency deterioration.",
    evidence: {
      previousSpend: 3899,
      currentSpend: 4900,
      previousRoas: 1.88,
      currentRoas: 1.29,
      previousCpa: 38.99,
      currentCpa: 54.44,
      previousCtr: 0.0239,
      currentCtr: 0.018,
      currentImpressions: 280000,
      comparisonImpressions: 258898,
    },
  }),
  recommendation({
    ruleId: "campaign_efficiency_deterioration",
    category: "CAMPAIGN_EFFICIENCY",
    severity: "MEDIUM",
    entityType: "CAMPAIGN",
    entityId: "scenario:campaign:medium",
    externalEntityId: "meta-campaign-medium",
    title: "Efficiency softened after budget expansion",
    summary:
      "Spend increased 18% while ROAS declined 22%. The deterioration crossed the rule threshold but is not severe enough for a REDUCE action.",
    suggestedAction: "Review campaign delivery before scaling again.",
    impactScore: 0.68,
    confidenceScore: 0.9,
    urgencyScore: 0.58,
    evidenceQuality: "HIGH",
    attributionPrecision: "META_PROVIDER",
    decisionAction: "HOLD",
    decisionConfidence: "HIGH",
    decisionMessage:
      "Hold the current budget and investigate the efficiency deterioration before scaling further.",
    evidence: {
      spendChangePct: 0.18,
      roasChangePct: -0.22,
      cpaChangePct: 0.12,
      currentImpressions: 14500,
      comparisonImpressions: 13200,
    },
  }),
  recommendation({
    ruleId: "creative_fatigue_symptoms",
    category: "CREATIVE_FATIGUE",
    severity: "HIGH",
    entityType: "CREATIVE",
    entityId: "scenario:creative:fatigue",
    externalEntityId: "meta-creative-fatigue",
    title: "Creative is showing fatigue symptoms",
    summary:
      "Frequency increased 53%, CTR fell 33% and CPA worsened 44% while the creative continued receiving meaningful delivery.",
    suggestedAction: "Inspect the creative and test a replacement.",
    impactScore: 0.84,
    confidenceScore: 0.93,
    urgencyScore: 0.78,
    evidenceQuality: "HIGH",
    attributionPrecision: "META_PROVIDER",
    decisionAction: "TEST",
    decisionConfidence: "HIGH",
    decisionMessage:
      "Prepare and test a replacement creative before the current fatigue symptoms worsen.",
    evidence: {
      previousFrequency: 1.5,
      currentFrequency: 2.3,
      previousCtr: 0.03,
      currentCtr: 0.02,
      previousCpa: 25,
      currentCpa: 36,
      interpretation: "OBSERVATIONAL_SYMPTOMS_NOT_PREDICTION",
    },
  }),
  recommendation({
    ruleId: "underexposed_commerce_winner",
    category: "UNDEREXPOSED_PRODUCT",
    severity: "HIGH",
    entityType: "PRODUCT",
    entityId: "scenario:product:underexposed",
    externalEntityId: "gid://shopify/Product/SCENARIO_WINNER",
    title: "Strong commerce product has relatively low paid exposure",
    summary:
      "This product contributes 35% of Shopify revenue but receives only 8% of mapped Meta spend, with strong mapping confidence and enough order volume to support the signal.",
    suggestedAction: "Consider a controlled paid-traffic test.",
    impactScore: 0.86,
    confidenceScore: 0.91,
    urgencyScore: 0.63,
    evidenceQuality: "HIGH",
    attributionPrecision: "EXACT_PRODUCT",
    decisionAction: "TEST",
    decisionConfidence: "HIGH",
    decisionMessage:
      "Run a controlled paid-traffic test; do not treat this signal as an automatic budget increase.",
    evidence: {
      shopifyRevenue: 35000,
      revenueShare: 0.35,
      mappedMetaSpend: 8000,
      mappedSpendShare: 0.08,
      mappingConfidence: 0.95,
      units: 140,
      contributionAfterAds: 14200,
    },
  }),
  recommendation({
    ruleId: "paid_commerce_exposure_mismatch",
    category: "PAID_COMMERCE_MISMATCH",
    severity: "HIGH",
    entityType: "PRODUCT",
    entityId: "scenario:product:mismatch",
    externalEntityId: "gid://shopify/Product/SCENARIO_MISMATCH",
    title: "Paid exposure is high relative to commerce contribution",
    summary:
      "The product receives 30% of mapped Meta spend but contributes only 5% of Shopify revenue, despite sufficient impressions and strong exact-product mapping.",
    suggestedAction: "Investigate the paid-to-commerce mismatch before increasing spend.",
    impactScore: 0.82,
    confidenceScore: 0.9,
    urgencyScore: 0.75,
    evidenceQuality: "HIGH",
    attributionPrecision: "EXACT_PRODUCT",
    decisionAction: "INVESTIGATE",
    decisionConfidence: "HIGH",
    decisionMessage:
      "Investigate traffic fit, product offer and landing experience before increasing exposure.",
    evidence: {
      shopifyRevenue: 5000,
      revenueShare: 0.05,
      mappedMetaSpend: 30000,
      mappedSpendShare: 0.3,
      mappedImpressions: 25000,
      mappingConfidence: 0.95,
    },
  }),
  recommendation({
    ruleId: "provider_roas_margin_trap",
    category: "MARGIN_TRAP",
    severity: "HIGH",
    entityType: "PRODUCT",
    entityId: "scenario:product:margin-trap",
    externalEntityId: "gid://shopify/Product/SCENARIO_MARGIN",
    title: "Provider ROAS looks healthy but contribution is negative",
    summary:
      "Meta reports 3.2x ROAS, but product costs and paid spend leave contribution after ads below zero with complete cost coverage.",
    suggestedAction: "Review economics before trusting provider ROAS as a growth signal.",
    impactScore: 0.96,
    confidenceScore: 0.95,
    urgencyScore: 0.88,
    evidenceQuality: "HIGH",
    attributionPrecision: "EXACT_PRODUCT",
    decisionAction: "REDUCE",
    decisionConfidence: "HIGH",
    decisionMessage:
      "Reduce further scaling pressure and review product economics before trusting provider ROAS as a growth signal.",
    evidence: {
      providerRoas: 3.2,
      mappedProviderValue: 19200,
      mappedMetaSpend: 6000,
      contributionBeforeAds: 3000,
      contributionAfterAds: -3000,
      costCoverage: 1,
    },
  }),
  recommendation({
    ruleId: "inventory_spend_conflict",
    category: "INVENTORY_SPEND_CONFLICT",
    severity: "CRITICAL",
    entityType: "PRODUCT",
    entityId: "scenario:product:low-stock",
    externalEntityId: "gid://shopify/Product/SCENARIO_LOW_STOCK",
    title: "Paid spend is pushing a low-stock product",
    summary:
      "Trusted inventory shows 20 units remaining while recent observed depletion is 5 units/day, leaving about 4 days of current stock cover.",
    suggestedAction: "Protect inventory or confirm replenishment before scaling paid exposure.",
    impactScore: 0.98,
    confidenceScore: 0.82,
    urgencyScore: 1,
    evidenceQuality: "MEDIUM",
    attributionPrecision: "EXACT_PRODUCT",
    decisionAction: "HOLD",
    decisionConfidence: "MEDIUM",
    decisionMessage:
      "Hold aggressive paid scaling until replenishment or inventory protection is confirmed.",
    evidence: {
      mappedMetaSpend: 1500,
      stockAvailable: 20,
      recentUnitsPerDay: 5,
      daysCover: 4,
      inventoryTrusted: true,
      inventoryInterpretation: "CURRENT_VELOCITY_RUNWAY_NOT_FORECAST",
    },
  }),
  recommendation({
    ruleId: "shared_exposure_inventory_conflict",
    category: "INVENTORY_SPEND_CONFLICT",
    severity: "CRITICAL",
    entityType: "AD",
    entityId: "scenario:ad:shared-low-stock",
    externalEntityId: "meta-ad-shared-low-stock",
    title: "Shared ad exposes at least one low-stock product",
    summary:
      "A multi-product ad is spending against a group that contains a product with roughly 4 days of trusted stock cover. Shared spend is intentionally not allocated to individual products.",
    suggestedAction: "Protect low-stock products before increasing shared-ad delivery.",
    impactScore: 0.9,
    confidenceScore: 0.78,
    urgencyScore: 0.94,
    evidenceQuality: "MEDIUM",
    attributionPrecision: "SHARED_MULTI_PRODUCT",
    decisionAction: "HOLD",
    decisionConfidence: "MEDIUM",
    decisionMessage:
      "Hold aggressive paid scaling until replenishment or inventory protection is confirmed.",
    limitations: [
      {
        code: "SHARED_SPEND_NOT_ALLOCATED",
        message: "Meta spend remains at the shared-ad level and is not invented per product.",
      },
    ],
    evidence: {
      sharedAdSpend: 5000,
      impressions: 25000,
      targetScope: "MULTI_PRODUCT",
      scopeConfidence: 0.95,
      lowStockProducts: [
        { name: "SCN Low Stock Product", stockAvailable: 12, recentUnitsPerDay: 3, daysCover: 4 },
      ],
      healthyProducts: [
        { name: "SCN Healthy Stock Product", stockAvailable: 200, recentUnitsPerDay: 4, daysCover: 50 },
      ],
    },
  }),
];
