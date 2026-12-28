import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { expensesServer } from "./helpers/expenses-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* The store's own switch for Expenses: a card above the older lists turns it on, a quiet line at the bottom turns it off. */
const at = "/v1/stores/store_test_1", OFF = { status: 404, json: { error: { code: "EXPENSES_NOT_ENABLED", message: "Expenses are not switched on for this store" } } };
async function open(page: Page, { on = false, role = "OWNER", put }: { on?: boolean; role?: string; put?: { status: number; json: unknown } } = {}) {
  const server = expensesServer(), list = server.routes[`GET ${at}/costs/expenses`] as (r: Request) => unknown;
  const state = { on, refusal: put as typeof put | undefined }, sent: unknown[] = [];
  await setupApproved(page, {
    ...server.routes, "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } },
    [`GET ${at}/costs/expenses`]: (r: Request) => (state.on ? list(r) : OFF),
    [`PUT ${at}/feature-flags/expenses`]: (r: Request) => { sent.push(r.postDataJSON()); if (state.refusal) return state.refusal; state.on = (r.postDataJSON() as { enabled: boolean }).enabled; return { json: { key: "expenses", enabled: state.on } }; },
  } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto("/app/finance?tab=expenses&view=settings&part=all");
  return { state, sent };
}
const card = (page: Page) => page.getByTestId("expenses-turn-on"), older = (page: Page) => page.getByTestId("finance-entries-live");
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("an owner turns it on from the card, and the tab opens without a reload", async ({ page }) => {
  const { sent } = await open(page);
  await expect(card(page)).toContainText("Add salaries, rent and any other payment, once or repeating, per department.");
  await expect(card(page)).toContainText("no number changes until you add or change something there");
  await expect(older(page)).toContainText("Photo shoot");
  // Nothing is switched by itself.
  expect(sent).toEqual([]);
  await noSideScroll(page);
  await card(page).getByRole("button", { name: "Turn on Expenses" }).click();
  await expect(page.getByTestId("all-expenses")).toContainText("Shop rent");
  await expect(page.getByTestId("expenses-said")).toHaveText("Expenses is on. Add your first expense.");
  await expect(card(page)).toHaveCount(0);
  await expect(older(page)).toHaveCount(0);
  expect(sent).toEqual([{ enabled: true }]);
});

for (const [name, put, text] of [
  ["refused", { status: 403, json: { error: { code: "FORBIDDEN", message: "FORBIDDEN" } } }, "Only owners and admins can change this."],
  ["failed", { status: 500, json: { message: "The server is busy." } }, "Not changed. The server is busy."],
] as const) test(`turning it on can be ${name}: it says so, the older lists stay, and it can be tried again`, async ({ page }) => {
  const { state } = await open(page, { put });
  await card(page).getByRole("button", { name: "Turn on Expenses" }).click();
  await expect(card(page).getByRole("alert")).toHaveText(text);
  await expect(older(page).getByRole("button", { name: "New expense" })).toBeEnabled();
  state.refusal = undefined;
  await card(page).getByRole("button", { name: "Turn on Expenses" }).click();
  await expect(page.getByTestId("all-expenses")).toBeVisible();
});

test("an analyst reads who can turn it on and has no button, on or off", async ({ page }) => {
  const { state } = await open(page, { role: "ANALYST" });
  await expect(card(page)).toContainText("An owner or admin can turn this on.");
  await expect(card(page).getByRole("button")).toHaveCount(0);
  state.on = true;
  await page.reload();
  await expect(page.getByTestId("all-expenses")).toBeVisible();
  await expect(page.getByTestId("expenses-turn-off")).toHaveCount(0);
});

test("a viewer sees no card and asks for nothing", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { if (/costs\/expense|feature-flags\/expenses/.test(r.url())) asked.push(r.url()); });
  await open(page, { role: "VIEWER" });
  await expect(page.getByTestId("finance-expenses")).toContainText("Not available for your role");
  await expect(card(page)).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("turning it off asks first and says what stays; Keep it on changes nothing", async ({ page }) => {
  const { sent } = await open(page, { on: true });
  const off = page.getByTestId("expenses-turn-off");
  await off.getByRole("button", { name: "Turn off Expenses" }).click();
  await expect(off).toContainText("Nothing is deleted, and you can turn it on again.");
  await expect(off).toContainText("do not count in your profit.");
  await noSideScroll(page);
  await off.getByRole("button", { name: "Keep it on" }).click();
  expect(sent).toEqual([]);
  await off.getByRole("button", { name: "Turn off Expenses" }).click();
  await off.getByRole("button", { name: "Turn off", exact: true }).click();
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId("expenses-said")).toHaveText("Expenses is off. Nothing was deleted.");
  await expect(older(page)).toBeVisible();
  expect(sent).toEqual([{ enabled: false }]);
});

test("a server that does not know Expenses yet shows only the older lists", async ({ page }) => {
  await open(page);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const server = expensesServer();
  await setupApproved(page, { ...server.routes, [`GET ${at}/costs/expenses`]: { status: 404, json: { error: { code: "NOT_FOUND", message: "Not found" } } } } as never);
  await page.reload();
  await expect(older(page)).toBeVisible();
  await expect(card(page)).toHaveCount(0);
});
