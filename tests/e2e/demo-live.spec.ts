import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { cashOn } from "./helpers/cash-fixture";

/* Demo data is the server's demo store, read by the same screens as real data. The promise: while it is on, no page asks for the real store's figures and nothing is written. */
const PAGES = ["/app", "/app/advisor", "/app/ads", "/app/ads?tab=creatives", "/app/ads?tab=regions", "/app/business", "/app/business?tab=products", "/app/business?tab=customers", "/app/business?tab=funnel", "/app/business?tab=delivery",
  "/app/finance", "/app/finance?open=owes", "/app/finance?tab=profit-and-loss", "/app/finance?tab=expenses", "/app/finance?tab=expenses&view=order", "/app/finance?tab=expenses&view=settings", "/app/finance?tab=expenses&view=settings&part=all", "/app/finance?tab=expenses&view=settings&part=returns", "/app/finance?tab=expenses&view=settings&part=vat", "/app/tracking", "/app/tracking?tab=attribution", "/app/orders", "/app/orders?tab=delivery", "/app/brain", "/app/brain?tab=memory", "/app/reports", "/app/reports?tab=views", "/app/reports?tab=scheduled", "/app/reports?tab=quality", "/app/integrations", "/app/settings", "/app/settings?tab=history", "/app/settings?tab=costs", "/app/settings?tab=shipping", "/app/settings?tab=team", "/app/settings?tab=billing"];
/** What belongs to the account and holds no figures. Anything else without the demo mark is a leak, so a new path has to be added here by someone who looked. */
const ACCOUNT = /^\/(?:$|feature-flags$|billing(?:\/|$)|members$|team(?:\/|$)|ai-connections$|saved-views$|demo$|urgent-alerts\/settings$|integrations\/(?!bosta\/status|payment-gateways|shopify\/(?:summary|products|inventory|orders|locations)))/;

function watch(page: Page) {
  const leaks: string[] = [], writes: string[] = [];
  page.on("request", (r) => {
    const m = /\/v1\/stores\/[^/?]+(\/[^?]*)?/.exec(r.url());
    if (!m) return;
    if (!["GET", "HEAD"].includes(r.method())) { writes.push(`${r.method()} ${m[1]}`); return; }
    if (r.headers()["x-metrico-data-mode"] !== "demo" && !ACCOUNT.test(m[1] ?? "/")) leaks.push(`${new URL(page.url()).pathname} asked for ${m[1]}`);
  });
  return { leaks, writes };
}

test("while the server is still building the demo store the page says so, and stops when it has answered", async ({ page }) => {
  let answer = () => {};
  const built = new Promise<void>((done) => { answer = done; });
  await setupApproved(page, cashOn);
  await page.route("**/business-performance/money?*", async (route) => { await built; await route.fallback(); });
  await page.goto("/app/finance?tab=money");
  await expect(page.getByTestId("demo-wait")).toHaveText("Preparing the demo store. The first time can take up to a minute.", { timeout: 15_000 });
  answer();
  await expect(page.getByTestId("demo-wait")).toHaveText("");
});

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`every page on the ${scenario} demo store asks only the demo store, loads, and writes nothing`, async ({ page }) => {
    test.setTimeout(180_000);
    const seen = watch(page), errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`${new URL(page.url()).pathname}: ${e.message}`));
    await setupApproved(page, cashOn);
    await page.addInitScript((s) => sessionStorage.setItem("metrico:demo-scenario:store_test_1", s), scenario);
    for (const to of PAGES) {
      await page.goto(to);
      await expect(page.locator(".mx-demo-label:visible").first(), to).toBeVisible();
      await expect(page.locator("main h1").first(), to).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(/Could not (load|read)|did not return/), to).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), to).toBeLessThanOrEqual(0);
    }
    expect(seen.leaks).toEqual([]);
    expect(seen.writes).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("a page left on demo waits for the server to allow it, instead of showing the real store first", async ({ page }) => {
  const seen = watch(page);
  let allow = () => {};
  const answered = new Promise<void>((r) => { allow = r; });
  await setupApproved(page, { "GET /v1/stores/store_test_1/integrations/shopify/development-store": async () => { await answered; return { json: { isDevelopmentStore: true } }; } } as never);
  await page.goto("/app/orders");
  await expect(page.locator("main")).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByTestId("orders-screen")).toHaveCount(0);
  allow();
  await expect(page.getByTestId("orders-screen")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(seen.leaks).toEqual([]);
});

test("changing the data starts the page again: nothing of the demo is left on real data", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders");
  await expect(page.getByRole("button", { name: /^Demo #/ }).first()).toBeVisible();
  await page.getByLabel("Data shown").selectOption("live");
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  await expect(page.getByText(/Demo #/)).toHaveCount(0);
  await page.getByLabel("Data shown").selectOption("bosta");
  await expect(page.getByRole("button", { name: /^Demo #/ }).first()).toBeVisible();
});

test("the demo leaves out what only the real store has, and says why a control is locked", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/tracking");
  await expect(page.getByTestId("tracking-screen")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("event-sharing")).toHaveCount(0);
  await page.goto("/app");
  await expect(page.getByTestId("home-overview")).toBeVisible();
  await expect(page.getByTestId("setup-checklist")).toHaveCount(0);
  await expect(page.getByTestId("sync-health")).toHaveCount(0);
  await page.goto("/app/finance?tab=costs");
  await expect(page.getByTestId("settings-costs")).toContainText("Demo data cannot be changed.");
  await expect(page.getByTestId("settings-costs")).not.toContainText("Only owners and admins");
  await page.goto("/app/brain");
  await expect(page.getByTestId("brain-readonly")).toHaveText("Demo data cannot be changed.");
});

test("orders returned after delivery are named beside the chart that counts them", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders?tab=delivery");
  await page.getByLabel("Data shown").selectOption("bosta");
  await expect(page.getByTestId("delivery-returned-after")).toHaveText(/^Delivered includes \d+ orders? returned after delivery\.$/);
});

test("the demo store has lost, damaged and stuck parcels, said without status codes", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders?tab=delivery");
  await page.getByLabel("Data shown").selectOption("bosta");
  const list = page.getByTestId("lost-stuck");
  await expect(list.getByRole("row")).toHaveCount(4);
  await expect(list).toContainText("Lost or damaged");
  await expect(list).toContainText("In transit ·");
  await expect(page.locator("main")).not.toContainText(/IN_TRANSIT|EXCEPTION/);
});

test("nine customer figures stand two to a row on a phone, wide enough to read", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await setupApproved(page, {});
  await page.goto("/app/business?tab=customers");
  const tiles = page.getByTestId("customers-live").locator(".mx-kpis4 > *");
  await expect(tiles).toHaveCount(9);
  const lefts = await tiles.evaluateAll((all) => all.map((t) => Math.round(t.getBoundingClientRect().left)));
  expect(new Set(lefts).size).toBe(2);
});
