import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { balances, cashOn, demoMode, forecast } from "./helpers/cash-fixture";
import { expensesServer } from "./helpers/expenses-fixture";
import { goLive } from "./helpers/live";
import { openWorkspaceNavigation } from "./helpers/mock-api";

/* The cash forecast is hidden while the store's `cash-forecast` switch is off, missing or unreadable: no tab, no line on Home, no text that names it, and no request. */
const at = "/v1/stores/store_test_1", FLAGS = `GET ${at}/feature-flags`, perf = `GET ${at}/business-performance`;
const NAMED = /cash forecast/i;
async function open(page: Page, flags: unknown, { live = true, routes = {} as Record<string, unknown> } = {}) {
  const asked: string[] = [], label = live ? {} : { dataMode: demoMode }, low = forecast({ start: -500 });
  page.on("request", (r) => { if (/cash-(forecast|settings|balances)/.test(r.url())) asked.push(r.url()); });
  await setupApproved(page, { ...expensesServer({ label }).routes, [`${perf}/cash-forecast`]: { json: { ...low, ...label } }, [`${perf}/cash-balances`]: { json: { ...balances(), ...label } }, ...routes, ...(flags ? { [FLAGS]: flags } : {}) } as never);
  await page.goto("/app/tracking");
  if (live) await goLive(page);
  return asked;
}

for (const [name, flags, live] of [
  ["off", { json: { flags: { "cash-forecast": false } } }, true], ["a server that does not know it", { json: { flags: { expenses: true } } }, true], ["unreadable", { status: 500, json: { message: "The server is busy." } }, true], ["off, in demo", null, false],
] as [string, unknown, boolean][]) test(`${name}: nothing of it on Finance, Home, search or Expenses, and it is never asked for`, async ({ page }) => {
  const asked = await open(page, flags, { live });
  // The old address opens the first tab.
  await page.goto("/app/finance?tab=cash");
  await expect(page.getByRole("heading", { level: 1, name: "Money in and out" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Finance sections" }).getByRole("link")).toHaveText(["Money in and out", "Expenses", "Returns", "Costs", "Business economics"]);
  await openWorkspaceNavigation(page);
  const views = page.getByRole("navigation", { name: "Finance views" });
  await expect(views.getByRole("link")).toHaveText(["Money in and out", "Expenses", "Returns", "Costs", "Business economics"]);
  await expect(views.locator("[aria-current=page]")).toHaveText(["Money in and out"]);
  await expect(page.getByText(NAMED)).toHaveCount(0);

  await page.goto("/app/finance?tab=entries");
  await expect(page.getByTestId("all-expenses")).toContainText("They never lower your profit.");
  if (live) {
    await page.getByRole("button", { name: "Add an expense" }).click();
    await expect(page.getByRole("form", { name: "Add an expense" })).toContainText("It never lowers your profit.");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Turn off Expenses" }).click();
    await expect(page.getByTestId("expenses-turn-off")).toContainText("do not count in your profit.");
  }
  await expect(page.getByText(NAMED)).toHaveCount(0);

  await page.goto("/app/overview");
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page.getByTestId("cash-alert")).toHaveCount(0);
  await expect(page.getByText(NAMED)).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("combobox").fill("cash");
  await expect(page.getByRole("dialog").getByText(NAMED)).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("the card that turns Expenses on names it only when it is there", async ({ page }) => {
  const OFF = { [`GET ${at}/costs/expenses`]: { status: 404, json: { error: { code: "EXPENSES_NOT_ENABLED", message: "x" } } } };
  await open(page, null, { routes: OFF });
  await page.goto("/app/finance?tab=entries");
  await expect(page.getByTestId("expenses-turn-on")).toContainText("What you add there counts in your profit. The costs you already have stay as they are");
  await open(page, cashOn[FLAGS as keyof typeof cashOn], { routes: OFF });
  await page.goto("/app/finance?tab=entries");
  await expect(page.getByTestId("expenses-turn-on")).toContainText("counts in your profit and your cash forecast.");
});

test("while the switch is still loading it stays hidden, and it comes when the answer is yes", async ({ page }) => {
  let answer: () => void = () => {};
  const wait = new Promise<void>((r) => { answer = r; });
  const asked = await open(page, null);
  await page.route("**/v1/stores/store_test_1/feature-flags", async (route) => { await wait; await route.fulfill({ json: cashOn[FLAGS as keyof typeof cashOn].json }); });
  await page.goto("/app/finance?tab=cash");
  await expect(page.getByRole("heading", { level: 1, name: "Money in and out" })).toBeVisible();
  await page.waitForTimeout(800);
  await expect(page.getByText(NAMED)).toHaveCount(0);
  expect(asked).toEqual([]);
  answer();
  await expect(page.getByTestId("cash-summary")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Finance sections" }).getByRole("link", { name: "Cash forecast" })).toBeVisible();
});
