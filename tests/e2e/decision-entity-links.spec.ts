import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const campaignRecommendation = {
  ruleId: "campaign_efficiency_deterioration",
  ruleVersion: "2",
  category: "CAMPAIGN_EFFICIENCY",
  severity: "HIGH",
  entityType: "CAMPAIGN",
  entityId: "campaign-internal-1",
  externalEntityId: "meta-campaign-1",
  entityName: "Prospecting · Cairo · September",
  title: "Campaign efficiency weakened while spend increased",
  summary: "Observed spend increased while provider-reported efficiency weakened.",
  suggestedAction: "Review campaign delivery before increasing spend further.",
  impactScore: 0.8,
  confidenceScore: 0.92,
  urgencyScore: 0.8,
  evidenceQuality: "HIGH",
  attributionPrecision: "META_PROVIDER",
  limitations: [],
  observationStart: "2026-09-11T00:00:00.000Z",
  observationEnd: "2026-09-17T00:00:00.000Z",
  comparisonStart: "2026-09-04T00:00:00.000Z",
  comparisonEnd: "2026-09-10T00:00:00.000Z",
  evidence: { current: { spend: 500 }, comparison: { spend: 300 } },
  priority: 0.5888,
  decisionAction: "HOLD",
  decisionConfidence: "HIGH",
  decisionBasis: "DETERMINISTIC_RULE",
  decisionMessage: "Hold further scaling and inspect campaign delivery.",
  occurrenceKey: "campaign_efficiency_deterioration:2:CAMPAIGN:campaign-internal-1:2026-09-11T00:00:00.000Z:2026-09-17T00:00:00.000Z",
  lifecycleState: "OPEN",
  lifecycleUpdatedAt: null,
};

const snapshot = {
  evaluatedAt: "2026-09-18T12:00:00.000Z",
  windows: {
    decision: { from: "2026-09-11", to: "2026-09-17" },
    comparison: { from: "2026-09-04", to: "2026-09-10" },
    product: { from: "2026-08-21", to: "2026-09-17" },
  },
  evidence: {
    campaigns: 6,
    ads: 24,
    creatives: 24,
    products: 8,
    sharedExposures: 0,
    storefrontDimensions: 4,
    metaRows: 672,
    commerceRows: 11,
    storefrontRows: 4,
    shopifyCommerceUsable: true,
    mappingCoverage: 0.747,
    costCoverage: 0,
  },
  recommendationAccess: { returned: 1, totalComputed: 1, limit: 50, effectivePlan: "PRO" },
  recommendations: [campaignRecommendation],
  dataQuality: [],
};

test("decision feed identifies the exact campaign and deep-links to its evidence", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/intelligence/snapshot": { json: snapshot },
  });

  await page.goto("/app/recommendations");

  await expect(page.getByText("Campaign efficiency weakened while spend increased", { exact: true })).toBeVisible();
  const entityLink = page.getByRole("link", { name: "Prospecting · Cairo · September", exact: true });
  await expect(entityLink).toBeVisible();
  await expect(entityLink).toHaveAttribute("href", "/app/ads/campaigns/campaign-internal-1");
  await expect(page.getByRole("link", { name: "Inspect Prospecting · Cairo · September →", exact: true })).toHaveAttribute(
    "href",
    "/app/ads/campaigns/campaign-internal-1",
  );
});

test("storefront findings point to the existing behavior workspace", async ({ page }) => {
  const storeRecommendation = {
    ...campaignRecommendation,
    ruleId: "storefront_funnel_leak",
    category: "STOREFRONT_BEHAVIOR",
    entityType: "STORE",
    entityId: null,
    externalEntityId: null,
    entityName: null,
    title: "Checkout abandonment increased",
    summary: "Observed checkout abandonment increased in the current period.",
    attributionPrecision: "FIRST_PARTY_OBSERVED",
    occurrenceKey: "storefront_funnel_leak:2:STORE:store:2026-09-11T00:00:00.000Z:2026-09-17T00:00:00.000Z",
  };

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/intelligence/snapshot": {
      json: {
        ...snapshot,
        recommendationAccess: { ...snapshot.recommendationAccess, returned: 1, totalComputed: 1 },
        recommendations: [storeRecommendation],
      },
    },
  });

  await page.goto("/app/recommendations");
  await expect(page.getByRole("link", { name: "Store-wide finding", exact: true })).toHaveAttribute("href", "/app/behavior");
  await expect(page.getByRole("link", { name: "Inspect Store-wide finding →", exact: true })).toHaveAttribute("href", "/app/behavior");
});
