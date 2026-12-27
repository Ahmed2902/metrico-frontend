import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { feed, finding } from "./helpers/home-live-fixture";

/* "Do this first": under the title of Home, Products, Ads and Money, the Advisor's top open finding for that page, its next step and a button to it. */
const path = "/v1/stores/store_test_1/findings";
const store = { "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } } };
type Asked = { url(): string };
async function open(page: Page, to: string, answer: (r: Asked) => unknown) {
  await setupApproved(page, { ...store, [`GET ${path}`]: answer } as never);
  await page.goto(to);
  await goLive(page);
}

for (const [name, to, area, all] of [["Products", "/app/business?tab=products", "PRODUCTS", "for products"], ["Ads", "/app/ads", "ADS", "for ads"], ["Money", "/app/finance?tab=money", "MONEY", "for money"]] as const) {
  test(`${name} opens with the first thing to do for its own area`, async ({ page }) => {
    const asked: string[] = [];
    await open(page, to, (r) => { asked.push(new URL(r.url()).searchParams.get("area") ?? ""); return { json: { ...feed([finding(1, { title: "Winter sale loses money", nextCheck: "Lower its budget by half." })]), total: 4 } }; });
    const box = page.getByTestId("do-first");
    await expect(box).toContainText("Winter sale loses money");
    await expect(box).toContainText("Lower its budget by half.");
    await expect(box.getByRole("link", { name: "See why and what to do" })).toHaveAttribute("href", `/app/advisor?finding=${finding(1, {}).id}`);
    await expect(box.getByRole("link", { name: `All 4 ${all}` })).toHaveAttribute("href", `/app/advisor?area=${area}`);
    expect(asked).toContain(area);
    // It stands above the page's numbers and does not touch what follows.
    const next = await box.evaluate((el) => { const n = el.nextElementSibling!.getBoundingClientRect(), b = el.getBoundingClientRect(); return n.top - b.bottom; });
    expect(next).toBeGreaterThanOrEqual(8);
  });
}

test("with nothing to do, or no answer, the page has no such line", async ({ page }) => {
  await open(page, "/app/ads", () => ({ json: feed([]) }));
  await expect(page.getByTestId("ads-screen")).toBeVisible();
  await expect(page.getByTestId("do-first")).toHaveCount(0);
});

test("the Advisor opens on the area of the link, and a critical finding counts as high", async ({ page }) => {
  await open(page, "/app/advisor?area=ADS", () => ({ json: feed([finding(1, { severity: "CRITICAL" }), finding(2, { severity: "HIGH" }), finding(3, { severity: "LOW" })]) }));
  await expect(page.getByLabel("Area", { exact: true })).toHaveValue("ADS");
  await expect(page.getByTestId("advisor-summary").locator(".mx-gauge-legend li").first()).toHaveText(/High\s*2/);
});

test("a store with no Shopify connection starts on the demo, and its requests ask for demo data too", async ({ page }) => {
  const modes: (string | undefined)[] = [];
  page.on("request", (r) => { if (new URL(r.url()).pathname.endsWith("/findings")) modes.push(r.headers()["x-metrico-data-mode"]); });
  await setupApproved(page, { "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", shopifyConnection: null }] } }, [`GET ${path}`]: { json: feed([finding(1, {})]), headers: { "X-Metrico-Data-Mode": "demo", "Access-Control-Expose-Headers": "X-Metrico-Data-Mode" } } } as never);
  await page.addInitScript((id) => window.sessionStorage.removeItem(`metrico:data-source:${id}`), testStore.id);
  await page.goto("/app/business?tab=products");
  await expect(page.getByTestId("do-first")).toBeVisible();
  expect(modes.length).toBeGreaterThan(0);
  expect(new Set(modes)).toEqual(new Set(["demo"]));
});
