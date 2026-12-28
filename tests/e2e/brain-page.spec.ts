import { expect, test, type Page } from "@playwright/test";
import { openWorkspaceNavigation } from "./helpers/mock-api";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* The Brain page: how complete it is, the questions only the owner can answer (saved in place), and the section cards. */
const scope = "/v1/stores/store_test_1";
const section = (version = 0, value: Record<string, unknown> = {}) => ({ version, updatedAt: version ? "2026-12-18T10:00:00.000Z" : null, updatedByUserId: null, value });
const brainBody = (goalsVersion = 0) => ({
  currencyCode: "USD", sections: {
    BRAND_VOICE: section(), GOALS: section(goalsVersion, goalsVersion ? { targetMarginPercent: 30, targetCostPerOrder: null, targetRoas: null, monthlyRevenueTarget: null } : {}), RULES: section(), NOTES: section(), SEASONALITY: section(),
    COMPETITORS: section(), AD_POLICY: section(), PERSONAS: section(), PRODUCT_FACTS: section(),
  },
});
const coverage = (answered: boolean) => ({
  score: answered ? 18 : 9, topics: 11, filled: answered ? 2 : 1, summary: answered ? "Brain 18% complete, 1 question" : "Brain 9% complete, 2 questions", costsNotJudged: false,
  items: [{ topic: "TARGET_MARGIN", filled: answered ? 1 : 0 }, { topic: "TARGET_ROAS", filled: 0 }, { topic: "PRODUCT_COSTS", filled: 0.4 }],
  questions: [
    ...(answered ? [] : [{ topic: "TARGET_MARGIN", question: "Set a target margin.", unlocks: "The Advisor can rank findings by how far each is from your goal.", where: "GOALS", weight: 60 }]),
    { topic: "TARGET_ROAS", question: "Set a target ROAS.", unlocks: "Campaigns below your target are flagged.", where: "GOALS", weight: 55 },
  ],
});

async function open(page: Page, role = "OWNER") {
  let answered = false;
  const puts: { slug: string; body: Record<string, unknown> }[] = [];
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ id: "store_test_1", name: "Metrico Test Store", myshopifyDomain: "stride-test-store.myshopify.com", currencyCode: "USD", ianaTimezone: "UTC", role, shopifyConnection: { status: "ACTIVE", lastSyncedAt: "2026-12-18T10:00:00.000Z" }, metaConnection: null, tiktokConnection: null }] } },
    [`GET ${scope}/business-brain`]: () => ({ json: brainBody(answered ? 1 : 0) }),
    [`GET ${scope}/business-brain/coverage`]: () => ({ json: coverage(answered) }),
    [`PUT ${scope}/business-brain/goals`]: (r: { postDataJSON(): Record<string, unknown> }) => { const body = r.postDataJSON(); puts.push({ slug: "goals", body }); answered = true; return { json: { section: "GOALS", slug: "goals", value: body.value, version: 1, updatedAt: "2026-12-18T10:05:00.000Z", updatedByUserId: null, changed: true } }; },
  } as never);
  await page.goto("/app/brain");
  await goLive(page);
  return puts;
}

test("the Brain page shows the score, the topics and the questions, and an answer is saved in place", async ({ page }) => {
  const puts = await open(page);
  await expect(page.getByRole("heading", { level: 1, name: "Brain" })).toBeVisible();
  await expect(page.getByTestId("brain-summary")).toContainText("Brain 9% complete, 2 questions");
  await expect(page.getByTestId("brain-coverage-panel").locator("li[data-topic]")).toHaveCount(3);
  await expect(page.getByTestId("brain-coverage-panel").locator('li[data-topic="PRODUCT_COSTS"]')).toContainText("40%");
  const q = page.getByTestId("brain-question-TARGET_MARGIN");
  await expect(q).toContainText("Unlocks:");
  await q.getByLabel("Target margin (%) (TARGET_MARGIN)").fill("0");
  await q.getByRole("button", { name: "Save answer" }).click();
  await expect(q.getByRole("alert")).toContainText("Enter a margin above 0");
  await q.getByLabel("Target margin (%) (TARGET_MARGIN)").fill("30");
  await q.getByRole("button", { name: "Save answer" }).click();
  await expect(page.getByTestId("brain-question-TARGET_MARGIN")).toHaveCount(0);
  await expect(page.getByTestId("brain-summary")).toContainText("Brain 18% complete, 1 question");
  expect(puts).toHaveLength(1);
  expect(puts[0]!.body).toMatchObject({ expectedVersion: 0, value: { targetMarginPercent: 30 } });
});

test("a viewer-level role can read but not answer", async ({ page }) => {
  await open(page, "MEMBER");
  await expect(page.getByTestId("brain-question-TARGET_ROAS")).toContainText("Only owners and admins can answer.");
  await expect(page.getByRole("button", { name: "Save answer" })).toHaveCount(0);
});

test("on demo data the page shows how it looks, and nothing can be answered", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/brain");
  await expect(page.getByTestId("brain-coverage-panel")).toBeVisible();
  await expect(page.getByTestId("brain-readonly")).toHaveText("Demo data cannot be changed.");
  await expect(page.getByRole("button", { name: "Save answer" })).toHaveCount(0);
});

test("the old Settings link lands on the Brain page and keeps the section", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/settings?tab=brain#brain-goals");
  await expect(page).toHaveURL(/\/app\/brain#brain-goals/);
});

test("the menu has a Brain item", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await openWorkspaceNavigation(page);
  await expect(page.getByRole("navigation", { name: "Application navigation" }).getByRole("link", { name: "Brain" })).toBeVisible();
});

test("the brand voice box has suggestions that fill it in", async ({ page }) => {
  await open(page);
  await page.getByRole("group", { name: "Brand voice suggestions" }).last().getByRole("button", { name: "Warm and friendly" }).click();
  await expect(page.getByLabel("Brand voice", { exact: true })).toHaveValue(/Warm and friendly/);
  await page.getByRole("group", { name: "Tone suggestions" }).getByRole("button", { name: "Confident" }).click();
  await expect(page.getByLabel("Tone", { exact: true })).toHaveValue("Confident");
});

test("the old /app/products route is gone: it lands on Business > Products and keeps the view", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/products?tab=inventory&days=7");
  await expect(page).toHaveURL(/\/app\/business\?.*tab=products/);
  await expect(page).toHaveURL(/view=inventory/);
  await expect(page.getByRole("button", { name: /Export (CSV|Excel)/ })).toHaveCount(0);
});

test("a first-run prompt at the top asks for the missing targets and saves the ones typed into Goals", async ({ page }) => {
  const puts = await open(page);
  const prompt = page.getByTestId("targets-prompt");
  await expect(prompt).toContainText("campaign verdicts say they need a target");
  await prompt.getByRole("button", { name: "Save targets" }).click();
  await expect(prompt).toContainText("Type at least one target.");
  await prompt.getByLabel("Target ROAS").fill("3.5");
  await prompt.getByRole("button", { name: "Save targets" }).click();
  await expect.poll(() => puts.length).toBe(1);
  expect(puts[0]!.slug).toBe("goals");
  expect((puts[0]!.body as { value: { targetRoas: number } }).value.targetRoas).toBe(3.5);
});
