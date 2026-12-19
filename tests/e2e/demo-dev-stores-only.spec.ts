import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { testStore } from "./helpers/mock-api";

/* Demo data is for Shopify development stores (the server says which). While that is unknown, or if it cannot be read, the store counts as real. A real store has no data switch, no Demo label, and is shown its real data even if a demo choice was left over. */
const realStore = { ...testStore };
const notDev = { [`GET /v1/stores/${testStore.id}/integrations/shopify/development-store`]: { json: { isDevelopmentStore: false } } };

test("a real store has no demo switch and no demo banner", async ({ page }) => {
  await setupApproved(page, { ...notDev } as never);
  await page.goto("/app/business");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.getByTestId("data-source-menu")).toHaveCount(0);
  await expect(page.getByTestId("demo-label")).toHaveCount(0);
  await expect(page.getByTestId("demo-banner")).toHaveCount(0);
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
});

test("a leftover demo choice is ignored on a real store", async ({ page }) => {
  await setupApproved(page, { ...notDev } as never);
  await page.goto("/app/business");
  await page.evaluate((id) => { window.sessionStorage.setItem(`metrico:data-source:${id}`, "demo"); window.dispatchEvent(new Event("metrico-demo-scenario")); }, realStore.id);
  await page.reload();
  await expect(page.getByTestId("data-source-menu")).toHaveCount(0);
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
});

test("a development store still has the demo switch", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/business");
  await expect(page.getByTestId("data-source-menu")).toBeVisible();
  await expect(page.getByLabel("Data shown")).toBeVisible();
});

test("Settings > General says nothing about demo data on a real store", async ({ page }) => {
  await setupApproved(page, { ...notDev } as never);
  await page.goto("/app/settings");
  await expect(page.getByTestId("demo-data-card")).toHaveCount(0);
});

test("if the development-store check fails, the store counts as real and demo stays hidden", async ({ page }) => {
  await setupApproved(page, { [`GET /v1/stores/${testStore.id}/integrations/shopify/development-store`]: { status: 500, json: { message: "x" } } } as never);
  await page.goto("/app/business");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.getByTestId("data-source-menu")).toHaveCount(0);
});
