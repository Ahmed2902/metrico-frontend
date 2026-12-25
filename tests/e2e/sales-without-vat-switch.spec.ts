import { expect, test, type Page } from "@playwright/test";
import { setupApproved, scope } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Settings > Costs: "Count sales without VAT". The server decides whether it may go on. */
const KEY = "sales-without-tax", PUT = `PUT ${scope}/feature-flags/${KEY}`;
const DETAILS = { orders: 1200, unreadOrders: 3, days: 400 };
type Req = { postDataJSON: () => { enabled: boolean } };
async function open(page: Page, routes: Record<string, unknown> = {}, { flags = { [KEY]: false } as Record<string, boolean>, role = "OWNER" } = {}) {
  await setupApproved(page, { "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } }, [`GET ${scope}/feature-flags`]: { json: { flags } }, ...routes } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto("/app/settings?tab=costs");
  await expect(page.getByTestId("costs-live")).toBeVisible();
}
const card = (page: Page) => page.getByTestId("vat-switch");

test("it says what changes before it is switched on, then how many orders have no VAT read", async ({ page }) => {
  const sent: unknown[] = [];
  await open(page, { [PUT]: (r: Req) => { sent.push(r.postDataJSON()); return { json: { key: KEY, enabled: r.postDataJSON().enabled, ...(r.postDataJSON().enabled ? { details: DETAILS } : {}) } }; } });
  await expect(card(page)).toContainText("Off.");
  await card(page).getByRole("button", { name: "Switch it on…" }).click();
  const before = page.getByRole("group", { name: "Before you switch this on" });
  await expect(before.getByRole("listitem")).toHaveCount(4);
  await expect(before).toContainText("get lower by the VAT");
  await expect(before).toContainText("Goals and targets stay as you typed them");
  await before.getByRole("button", { name: "Cancel" }).click();
  expect(sent).toEqual([]);
  await card(page).getByRole("button", { name: "Switch it on…" }).click();
  await page.getByRole("button", { name: "Count sales without VAT" }).click();
  await expect(card(page)).toContainText("On.");
  await expect(page.getByTestId("vat-unread")).toHaveText("The VAT of 3 of 1,200 orders from the last 400 days is not read from Shopify yet. Even one such order makes the sales and net profit of its period Unknown.");
  await card(page).getByRole("button", { name: "Switch it off" }).click();
  await expect(card(page)).toContainText("Off.");
  await expect(page.getByTestId("vat-unread")).toHaveCount(0);
  expect(sent).toEqual([{ enabled: true }, { enabled: false }]);
});

test("a refusal leaves it off and says it is not available yet, in the server's words", async ({ page }) => {
  await open(page, { [PUT]: { status: 409, json: { message: "How Shopify reports refunds when prices include tax is not proven yet, so this cannot be switched on.", code: "ROLLOUT_NOT_READY", details: DETAILS } } });
  await card(page).getByRole("button", { name: "Switch it on…" }).click();
  await page.getByRole("button", { name: "Count sales without VAT" }).click();
  await expect(page.getByTestId("vat-refused")).toContainText("Not available yet");
  await expect(page.getByTestId("vat-refused")).toContainText("is not proven yet");
  await expect(page.getByTestId("vat-refused")).toContainText("3 of 1,200 orders");
  await expect(card(page)).toContainText("Off.");
  await expect(card(page)).not.toContainText("ROLLOUT");
});

for (const [name, opts] of [["a role that may not switch it", { role: "ANALYST" }], ["a server that does not know it", { flags: { expenses: false } }]] as const) test(`no card for ${name}`, async ({ page }) => {
  await open(page, {}, opts as never);
  await expect(card(page)).toHaveCount(0);
});

test("on a phone it has no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page);
  await card(page).getByRole("button", { name: "Switch it on…" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  for (const b of await card(page).getByRole("button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
