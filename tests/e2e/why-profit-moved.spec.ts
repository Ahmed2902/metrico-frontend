import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { money } from "./helpers/home-live-fixture";

/* An older server compares with the period before whatever it is asked: last-year-live.spec.ts covers one that can compare with last year. */
/* "Why profit moved" on Money and Home: the server's sentences, as they come, for the two periods they are about. */
const LINES = ["Net profit fell by 3,100 USD against the period before.", "Ad spend rose by 2,500 USD.", "Product cost fell by 400 USD, which made up for some of it."];
const metric = (value: number) => ({ value, knownValue: value, state: "MEASURED", previous: value * 0.8, change: { absolute: value * 0.2, percent: 25 }, goodWhen: "up", series: null, share: null, sources: ["SHOPIFY"], coverage: null });
const metrics = { netRevenue: metric(9200), adSpend: metric(1200), netProfit: metric(2900), orders: metric(40) };
const day = (iso: string, by: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
async function open(page: Page, to: string, why: string[] | undefined, role = "OWNER") {
  const compared: (string | null)[] = [];
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "USD" }] } },
    "GET /v1/stores/store_test_1/business-performance/money": (r: { url(): string }) => {
      const q = new URL(r.url()).searchParams, from = q.get("from")!, until = q.get("to")!, length = (Date.parse(until) - Date.parse(from)) / 86_400_000 + 1;
      compared.push(q.get("compare"));
      const answer = money();
      return { json: { ...answer, metrics, comparison: q.get("compare") === "true" ? { range: { from: day(from, -length), to: day(from, -1) }, total: answer.total, changes: {}, ...(why ? { why } : {}) } : null } };
    },
  } as never);
  await page.goto(to);
  await goLive(page);
  return compared;
}

for (const [name, to, screen] of [["Money", "/app/finance?tab=money", "finance-screen"], ["Home", "/app", "home-screen"]] as const) {
  test(`${name} says why profit moved, in the server's words and order`, async ({ page }) => {
    const compared = await open(page, to, LINES);
    await expect(page.getByTestId(screen)).toBeVisible();
    await expect(page.getByTestId("why-moved").getByRole("listitem")).toHaveText(LINES);
    expect(compared).toContain("true");
  });
}

test("the sentences go when the page compares with other dates, or with none", async ({ page }) => {
  await open(page, "/app/finance?tab=money&compare=year", LINES);
  await expect(page.getByTestId("money-kpis")).toBeVisible();
  await expect(page.getByTestId("why-moved")).toHaveCount(0);
  await page.goto("/app/finance?tab=money&compare=none");
  await expect(page.getByTestId("money-kpis")).toBeVisible();
  await expect(page.getByTestId("why-moved")).toHaveCount(0);
});

for (const [name, why] of [["an older server", undefined], ["nothing to say", []]] as const) {
  test(`${name}: no card`, async ({ page }) => {
    await open(page, "/app/finance?tab=money", why as string[] | undefined);
    await expect(page.getByTestId("money-kpis")).toBeVisible();
    await expect(page.getByTestId("why-moved")).toHaveCount(0);
  });
}

for (const [name, to, box] of [["Money", "/app/finance?tab=money", "money-kpis"], ["Home", "/app?", "home-kpis"]] as const) {
  test(`${name} never puts a change against last month under a last-year date`, async ({ page }) => {
    await open(page, to, LINES);
    await expect(page.getByTestId(box)).toContainText("25%");
    await expect(page.getByTestId("last-year-note")).toHaveCount(0);
    await page.goto(`${to}&compare=year`);
    await expect(page.getByTestId("last-year-note")).toContainText("Changes against last year are not available here yet.");
    await expect(page.getByTestId(box)).toBeVisible();
    await expect(page.getByTestId(box)).not.toContainText("25%");
    // Comparing turned off is the merchant's own choice: no changes, and nothing to explain.
    await page.goto(`${to}&compare=none`);
    await expect(page.getByTestId(box)).toBeVisible();
    await expect(page.getByTestId(box)).not.toContainText("25%");
    await expect(page.getByTestId("last-year-note")).toHaveCount(0);
  });
}
