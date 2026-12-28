import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { feed, finding } from "./helpers/home-live-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* What the advice is worth: one amount for the next 30 days, added up by the server, because a finding may be for a week, for one loss, or not a loss at all. The rows are never added here. */
const path = "/v1/stores/store_test_1/findings";
const impactSummary = {
  days: 30, currency: "USD", low: 9000, expected: 12857, high: 15000, counted: 2,
  byArea: [{ area: "ADS", expected: 9857, counted: 1 }, { area: "PRODUCTS", expected: 3000, counted: 1 }],
  notCounted: [{ reason: "SAME_MONEY", count: 1 }, { reason: "CASH", count: 2 }, { reason: "NO_AMOUNT", count: 1 }],
  basis: "Worked out from your own sales, ads, costs and stock of the last weeks.",
};
const priced = (n: number, amount: number, kind: string, period: string) => finding(n, { impact: { amount, currency: "USD", state: "KNOWN", score: 0.5, kind, period, basis: `Basis of ${n}.` } });
const items = [priced(1, 2300, "EVERY_WEEK", "a week"), priced(2, 3000, "ONE_TIME", "once, over the next 14 days"), priced(3, 5000, "CASH", "cash, not a loss")];
async function open(page: Page, over: Record<string, unknown>, role = "OWNER") {
  await setupApproved(page, { "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "USD" }] } }, [`GET ${path}`]: { json: { ...feed(items), ...over } }, [`GET ${path}/${items[0]!.id}`]: { json: { ...items[0], evidence: [], history: [], context: { goals: null, rules: [], seasons: [] } } } } as never);
  await page.goto("/app/advisor");
  await goLive(page);
  await expect(page.getByTestId("advisor-summary")).toBeVisible();
}

test("the amount is the server's for the next 30 days, from low to high, and never the rows added up", async ({ page }) => {
  await open(page, { impactSummary, trackRecord: { done: 3, waiting: 1, worked: 1, didNotWork: 1, unclear: 0 } });
  const card = page.getByTestId("advisor-summary");
  await expect(card).toContainText("Estimated impact, next 30 days");
  await expect(card).not.toContainText("a month");
  await expect(page.getByTestId("advisor-impact")).toHaveText("USD 9,000 to 15,000");
  await expect(card).toContainText("USD 9,857");
  await expect(page.getByTestId("advisor-track-record")).toHaveText("Advice you followed: 1 worked, 1 did not, 1 waiting.");
  const how = page.getByTestId("advisor-impact-how");
  await expect(how.getByText(impactSummary.basis)).toBeHidden();
  await how.getByText("How is this worked out?").click();
  await expect(how.getByText(impactSummary.basis)).toBeVisible();
  await expect(how.getByRole("listitem")).toHaveText(["1 finding is the same money as a finding already counted.", "2 findings are cash to pay or tied up in stock, not a loss.", "1 finding has no known amount yet."]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("each amount says what it is for, and its panel how it was worked out", async ({ page }) => {
  await open(page, { impactSummary });
  await expect(page.getByTestId(`impact-${items[0]!.id}`)).toHaveText("USD 2,300 a week");
  await expect(page.getByTestId(`impact-${items[2]!.id}`)).toHaveText("USD 5,000 cash, not a loss");
  await page.getByTestId(`finding-${items[0]!.id}`).getByRole("button", { name: "View evidence" }).click();
  const panel = page.getByTestId("evidence-drawer");
  await expect(panel).toContainText("USD 2,300 a week");
  await expect(panel.getByTestId("impact-basis")).toHaveText("Basis of 1.");
});

test("nothing with an amount is Unknown, not 0; nothing followed yet says nothing", async ({ page }) => {
  await open(page, { impactSummary: { ...impactSummary, low: null, expected: null, high: null, counted: 0, byArea: [], notCounted: [{ reason: "NO_AMOUNT", count: 3 }] }, trackRecord: { done: 0, waiting: 0, worked: 0, didNotWork: 0, unclear: 0 } });
  await expect(page.getByTestId("advisor-impact")).toHaveText("Unknown");
  await expect(page.getByTestId("advisor-track-record")).toHaveCount(0);
});

for (const [name, over] of [["a server that does not send the total", {}], ["someone who may not see money", { impactSummary: null }]] as const) {
  test(`${name}: the counts stay and no amount is made up`, async ({ page }) => {
    await open(page, over);
    await expect(page.getByTestId("advisor-summary").locator(".mx-gauge-legend li")).toHaveCount(3);
    await expect(page.getByTestId("advisor-impact")).toHaveCount(0);
  });
}
