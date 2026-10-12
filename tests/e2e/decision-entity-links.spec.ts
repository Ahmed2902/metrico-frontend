import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";
import { unifiedDecisionResponse, unifiedOverviewFixture, unifiedRecommendationFixture } from "./helpers/unified-intelligence";

test("decision feed identifies the exact Meta campaign and deep-links to its evidence with the active scope", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-12T12:00:00Z") });
  const campaignRecommendation = unifiedRecommendationFixture({
    ruleId: "campaign_efficiency_deterioration",
    category: "CAMPAIGN_EFFICIENCY",
    entityId: "campaign-internal-1",
    externalEntityId: "meta-campaign-1",
    entityName: "Prospecting · Cairo · September",
    title: "Campaign efficiency weakened while spend increased",
    attributionPrecision: "META_PROVIDER",
    evidence: { provider: "META", currency: "USD", current: { spend: 500 }, comparison: { spend: 300 } },
  });

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedOverviewFixture },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: unifiedDecisionResponse([campaignRecommendation]) },
  });

  await page.goto("/app/recommendations");
  await expect(page.getByText("Campaign efficiency weakened while spend increased", { exact: true })).toBeVisible();
  const entityLink = page.getByRole("link", { name: "Prospecting · Cairo · September", exact: true });
  await expect(entityLink).toBeVisible();
  await expect(entityLink).toHaveAttribute("href", "/app/ads/campaigns/campaign-internal-1?from=2026-09-13&to=2026-10-12&days=30&provider=META");
  await expect(page.getByRole("link", { name: "Inspect Prospecting · Cairo · September →", exact: true })).toHaveAttribute("href", "/app/ads/campaigns/campaign-internal-1?from=2026-09-13&to=2026-10-12&days=30&provider=META");
});

test("storefront findings preserve the active date scope when opening behavior", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-12T12:00:00Z") });
  const storeRecommendation = unifiedRecommendationFixture({
    ruleId: "storefront_funnel_leak",
    category: "STOREFRONT_FUNNEL",
    entityType: "STORE",
    entityId: null,
    externalEntityId: null,
    entityName: null,
    title: "Checkout abandonment increased",
    summary: "Observed checkout abandonment increased in the current period.",
    attributionPrecision: "FIRST_PARTY_OBSERVED",
    evidence: { current: { checkoutAbandonmentRate: 0.6 }, comparison: { checkoutAbandonmentRate: 0.45 } },
    occurrenceKey: "storefront_funnel_leak:2:STORE:store:2026-09-01:2026-09-23",
  });

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedOverviewFixture },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: unifiedDecisionResponse([storeRecommendation]) },
  });

  await page.goto("/app/recommendations");
  await expect(page.getByRole("link", { name: "Store-wide finding", exact: true })).toHaveAttribute("href", "/app/behavior?from=2026-09-13&to=2026-10-12&days=30");
  await expect(page.getByRole("link", { name: "Inspect Store-wide finding →", exact: true })).toHaveAttribute("href", "/app/behavior?from=2026-09-13&to=2026-10-12&days=30");
});
