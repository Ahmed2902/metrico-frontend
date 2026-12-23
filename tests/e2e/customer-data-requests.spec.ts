import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { goLive } from "./helpers/live";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const path = `GET /v1/stores/${testStore.id}/integrations/shopify/privacy/data-requests`;
const row = { id: "req_1", requestedOrderIds: ["1001", "1002"], completedAt: "2026-09-04T10:00:00.000Z", createdAt: "2026-09-04T09:59:00.000Z" };

async function open(page: Page, overrides: Record<string, unknown>) {
  await installSignedInApiMock(page, overrides as never);
  await page.goto("/app/integrations");
  await goLive(page);
  return page.getByTestId("privacy-requests");
}

test("an owner downloads a customer's data from Connections, and the file's contents are never shown on the page", async ({ page }) => {
  let reads = 0;
  page.on("request", (r) => { if (r.url().endsWith("/privacy/data-requests/req_1")) reads += 1; });
  const card = await open(page, { [path]: { json: { requests: [row] } }, [`${path}/req_1`]: { json: { request: { ...row, exportJson: { email: "shopper@example.test" } } } } });
  await expect(card).toContainText("2 orders");
  expect(reads).toBe(0);
  const saved = page.waitForEvent("download");
  await card.getByRole("button", { name: /^Download/ }).click();
  const file = await saved;
  expect(file.suggestedFilename()).toBe("metrico-customer-data-request-req_1.json");
  expect(JSON.parse(await readFile(await file.path(), "utf8"))).toEqual({ email: "shopper@example.test" });
  await expect(page.locator("body")).not.toContainText("shopper@example.test");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("with no request it says so", async ({ page }) => {
  const card = await open(page, { [path]: { json: { requests: [] } } });
  await expect(card).toContainText("No customer has asked for their data.");
});

test("a failed list and a failed download each say so", async ({ page }) => {
  const card = await open(page, { [path]: { status: 503, json: { error: { code: "X", message: "x" } } } });
  await expect(card.getByRole("alert")).toContainText("We couldn’t load the requests.");
  await expect(card).not.toContainText("No customer has asked");
  await installSignedInApiMock(page, { [path]: { json: { requests: [row] } }, [`${path}/req_1`]: { status: 503, json: { error: { code: "X", message: "x" } } } } as never);
  await card.getByRole("button", { name: "Try again" }).click();
  await card.getByRole("button", { name: /^Download/ }).click();
  await expect(card.getByRole("alert")).toContainText("could not be downloaded");
});
