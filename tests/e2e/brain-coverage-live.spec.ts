import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, channel, creative, creatives, delivery, feed, finding, money } from "./helpers/home-live-fixture";
import { openAdsMore } from "./helpers/ads-more";

/* AHM-291 Brain coverage on Home and AHM-305 competitor fields + Meta Ad Library link. */
const scope = "/v1/stores/store_test_1";
const coverage = {
  score: 60, topics: 9, filled: 5, items: [{ topic: "Goals", filled: 1 }], costsNotJudged: false, summary: "Brain 60% complete, 3 questions",
  questions: [
    { topic: "Goals", question: "What is your profit goal this month?", unlocks: "Month pace against a goal", where: "GOALS", weight: 3 },
    { topic: "Costs", question: "What does a product cost you?", unlocks: "Profit figures", where: "COSTS", weight: 2 },
  ],
};
const brain = {
  sections: {
    COMPETITORS: { slug: "competitors", version: 2, updatedAt: null, updatedByUserId: null, value: { items: [{ id: "c1", name: "Rival Co", priceNotes: [{ date: "2026-12-01", text: "Cut linen shirt to 900" }], facebookPage: "https://facebook.com/rival", facebookPageId: "12345" }] }, adLibraryLinks: [{ id: "c1", name: "Rival Co", url: "https://www.facebook.com/ads/library/?view_all_page_id=12345" }] },
  },
};

async function open(page: Page, path: string, extra: Record<string, unknown> = {}) {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
    [`GET ${scope}/findings`]: { json: feed([finding(1)]) }, [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta")]) },
    [`GET ${scope}/creatives/top`]: { json: creatives([creative(1)]) }, [`GET ${scope}/setup`]: { json: { complete: true, outstanding: [], steps: [] } },
    [`GET ${scope}/business-brain/coverage`]: { json: coverage }, [`GET ${scope}/business-brain`]: { json: brain },
    ...extra,
  } as never);
  await page.goto(path);
  await goLive(page);
}

test.beforeEach(({ page }) => openAdsMore(page));

test("Home shows the coverage summary and links each question to its Brain section", async ({ page }) => {
  await open(page, "/app");
  const card = page.getByTestId("brain-coverage");
  await expect(card.getByTestId("brain-coverage-summary")).toHaveText("Brain 60% complete, 3 questions");
  await expect(card.getByRole("link", { name: "What is your profit goal this month?" })).toHaveAttribute("href", /\/app\/brain#brain-goals/);
  await expect(card.getByRole("link", { name: "What does a product cost you?" })).toHaveAttribute("href", /tab=costs/);
});

test("Ads shows competitors with an Ad Library link that opens in a new tab", async ({ page }) => {
  await open(page, "/app/ads");
  const card = page.getByTestId("ads-competitors");
  await expect(card).toContainText("Rival Co");
  await expect(card).toContainText("Cut linen shirt to 900");
  const link = card.getByRole("link", { name: "Open in Meta Ad Library" });
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);
  await expect(link).toHaveAttribute("href", /ads\/library/);
});
