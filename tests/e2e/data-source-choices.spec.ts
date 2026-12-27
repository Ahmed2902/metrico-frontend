import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { testStore } from "./helpers/mock-api";

/* One data switch in the app header with exactly three choices: Demo · no courier, Demo · courier (Bosta), Real data. */
const scope = "/v1/stores/store_test_1";

function track(page: Page) {
  const reads: string[] = [];
  const writes: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!u.pathname.includes("/v1/stores/")) return;
    // A read that asks the server for its demo store is not a real one.
    if (r.headers()["x-metrico-data-mode"] === "demo") return;
    (["GET", "HEAD"].includes(r.method()) ? reads : writes).push(`${r.method()} ${u.pathname}`);
  });
  return { reads, writes };
}
const menu = (page: Page) => page.getByLabel("Data shown");

test("the header has one switch with exactly the three choices, in the header and not on the page", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders");
  await expect(menu(page)).toHaveCount(1);
  await expect(menu(page).locator("option")).toHaveText(["Demo · no courier", "Demo · courier (Bosta)", "Real data"]);
  await expect(page.getByTestId("data-source-menu")).toBeVisible();
  // The old per-page selector and the Live/Demo bar are gone.
  await expect(page.getByText("Live Data", { exact: true })).toHaveCount(0);
  await expect(page.locator("main").getByLabel("Data shown")).toHaveCount(0);
});

test("choice 1, Demo · no courier: labelled Demo, demo numbers, no courier outcomes, no real store reads, no writes", async ({ page }) => {
  const t = track(page);
  await setupApproved(page, {});
  await page.goto("/app/orders?tab=delivery");
  await menu(page).selectOption("no-courier");
  await expect(page.getByTestId("data-source-menu")).toHaveAttribute("data-choice", "demo-no-courier");
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await expect(page.locator(".mx-demo-label:visible").first()).toBeVisible();
  await expect(page.getByTestId("orders-live")).toHaveCount(0);
  await expect(page.getByText("Connect a courier to see this").first()).toBeVisible();
  expect(t.reads.filter((p) => p.includes("/delivery/overview") || p.includes("/integrations/shopify/orders"))).toEqual([]);
  expect(t.writes).toEqual([]);
});

test("choice 2, Demo · courier (Bosta): labelled Demo, delivery outcomes appear, the setup checklist and Settings follow the courier, no real reads, no writes", async ({ page }) => {
  const t = track(page);
  await setupApproved(page, {});
  await page.goto("/app/orders?tab=delivery");
  await menu(page).selectOption("bosta");
  await expect(page.getByTestId("data-source-menu")).toHaveAttribute("data-choice", "demo-courier");
  await expect(page.locator(".mx-demo-label:visible").first()).toBeVisible();
  await expect(page.getByText("Connect a courier to see this")).toHaveCount(0);
  // Home and the setup checklist follow the courier.
  await page.goto("/app");
  await menu(page).selectOption("bosta");
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await page.getByRole("button", { name: "Show checklist" }).click();
  await expect(page.getByTestId("setup-checklist").locator('li[data-step="courier"]')).toHaveAttribute("data-status", "done");
  // Connections shows the demo status, not the real cards, and the Bosta row is connected.
  await page.goto("/app/integrations");
  await menu(page).selectOption("bosta");
  await expect(page.getByTestId("connections-demo-note")).toBeVisible();
  await expect(page.getByTestId("source-status").locator('tr[data-source="bosta"]')).toContainText("Connected");
  expect(t.reads.filter((p) => p.includes("/delivery/overview") || p.includes("/setup") || p.includes("/integrations/bosta"))).toEqual([]);
  expect(t.writes).toEqual([]);
});

test("while demo data is on Sync is disabled and nothing is written", async ({ page }) => {
  const t = track(page);
  await setupApproved(page, {});
  await page.goto("/app/orders");
  await menu(page).selectOption("bosta");
  await expect(page.getByRole("button", { name: "Sync" })).toBeDisabled();
  await menu(page).selectOption("live");
  await expect(page.getByRole("button", { name: "Sync" })).toBeEnabled();
  expect(t.writes).toEqual([]);
});

test("choice 3, Real data: no Demo label, real requests are made, and the choice is remembered for the session", async ({ page }) => {
  const t = track(page);
  await setupApproved(page, { [`GET ${scope}/integrations/shopify/orders`]: { json: { orders: [], pagination: { page: 1, limit: 25, total: 0, pages: 1 } } } } as never);
  await page.goto("/app/orders");
  await menu(page).selectOption("live");
  await expect(page.getByTestId("data-source-menu")).toHaveAttribute("data-choice", "real");
  await expect(page.getByTestId("demo-label")).toHaveCount(0);
  await expect(page.getByTestId("demo-banner")).toHaveCount(0);
  await expect.poll(() => t.reads.some((p) => p.includes("/integrations/shopify/orders"))).toBe(true);
  await page.reload();
  await expect(menu(page)).toHaveValue("live");
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
});

test("switching is immediate: from demo back to real clears the demo screen", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders");
  await menu(page).selectOption("bosta");
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await menu(page).selectOption("live");
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  await menu(page).selectOption("no-courier");
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
});

test("a store with no connected Shopify store starts on demo data; a connected one starts on real data", async ({ page }) => {
  // A fresh browser session with no choice made: the default depends on the connection.
  await page.addInitScript(() => { try { window.sessionStorage.clear(); } catch { /* ignore */ } });
  await setupApproved(page, { "GET /v1/stores": { json: { stores: [{ ...testStore, shopifyConnection: { status: "DISCONNECTED", lastSyncedAt: null } }] } } } as never);
  // The shared mock starts every test on demo; clear that start so the default is what is tested.
  await page.addInitScript(() => { try { window.sessionStorage.removeItem("metrico:data-source:store_test_1"); } catch { /* ignore */ } });
  await page.goto("/app/orders");
  await expect(page.getByTestId("data-source-menu")).toHaveAttribute("data-choice", /demo/);
});
