import { expect, test, type Page, type Request } from "@playwright/test";
import { openWorkspaceNavigation, installSignedInApiMock, testStore } from "./helpers/mock-api";
import { unifiedHome } from "./helpers/home-fixture";

const scopePath = `/v1/stores/${testStore.id}`;
const ids = { campaign: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", group: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", ad: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", product: "dddddddd-dddd-4ddd-8ddd-dddddddddddd" };
const account = { id: "22222222-2222-4222-8222-222222222222", provider: "TIKTOK", providerEntityId: "advertiser-1", name: "TikTok Main", currency: "USD" };
const meta = { ...account, id: "11111111-1111-4111-8111-111111111111", provider: "META", providerEntityId: "act_1", name: "Meta Main" };
const current = { evidenceAvailable: true, sourceRows: 30, spend: 680, impressions: 12000, clicks: 240, ctr: .02, cpc: 2.83, cpm: 56.67, providerConversions: 10, providerConversionValue: 2108, providerRoas: 3.1 };
const change = Object.fromEntries(Object.keys(current).map(key => [key, null]));
const pagination = { page: 1, limit: 24, total: 1, totalPages: 1 };
const reportWindow = unifiedHome(true).window;
type Call = { path: string; query: URLSearchParams; demo: boolean; method: string; body: string | null };

function entity(kind: string, linked: boolean) {
  return { entity: { id: kind === "CAMPAIGN" ? ids.campaign : kind === "GROUP" ? ids.group : ids.ad, providerEntityId: `external-${kind.toLowerCase()}`, kind, name: kind === "CAMPAIGN" ? "Snowboard collection" : kind === "GROUP" ? "Broad audience" : "Weekend ride", status: "ACTIVE", effectiveStatus: "ACTIVE", account, campaign: { id: ids.campaign, name: "Snowboard collection" }, group: { id: ids.group, name: "Broad audience" }, metadata: { groupKind: "AD_GROUP", landingPageUrl: "https://store.myshopify.com/products/snowboard", productLinks: linked ? [{ productId: ids.product, title: "The Complete Snowboard", imageUrl: "https://cdn.shopify.com/marketing-test.jpg", variantId: null, variantTitle: null, confirmed: true }] : [] } }, currency: "USD", current, comparison: current, change, intelligence: { confidence: "HIGH", signals: [], limitations: [] } };
}

async function setup(page: Page, { linked = true, role = "OWNER", failSave = false } = {}) {
  const calls: Call[] = [];
  let saved = linked;
  const label = (request: Request, json: object) => ({ json: request.headers()["x-metrico-data-mode"] === "demo" ? { ...json, dataMode: { mode: "DEMO", simulated: true, readOnly: true } } : json });
  const record = (request: Request) => { const url = new URL(request.url()); calls.push({ path: url.pathname, query: url.searchParams, demo: request.headers()["x-metrico-data-mode"] === "demo", method: request.method(), body: request.postData() }); };
  const list = (kind: string) => (request: Request) => { record(request); return label(request, { schemaVersion: "2.0", entityKind: kind, filters: { provider: "ALL" }, window: reportWindow, items: [entity(kind, saved)], pagination, capabilities: {} }); };
  await page.route("https://cdn.shopify.com/marketing-test.jpg", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="240"><rect width="300" height="240" fill="#dededb"/><rect x="120" y="20" width="60" height="200" rx="30" fill="#343434"/></svg>' }));
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } },
    [`GET ${scopePath}/demo`]: { json: { available: true, hasLiveCampaigns: true, productCount: 3, reason: null } },
    [`GET ${scopePath}/analytics/advertising/unified`]: request => {
      record(request);
      const provider = new URL(request.url()).searchParams.get("provider");
      const demo = request.headers()["x-metrico-data-mode"] === "demo";
      const accounts = demo || provider === "TIKTOK" ? [account] : provider === "META" ? [meta] : [account, meta];
      const base = unifiedHome(true);
      return label(request, { ...base, accounts, providerEvidence: accounts.map(item => ({ provider: item.provider, currency: "USD", accountIds: [item.id], current, comparison: current, change })) });
    },
    [`GET ${scopePath}/analytics/unified/decisions`]: request => label(request, { recommendations: [] }),
    [`GET ${scopePath}/analytics/advertising/unified/campaigns`]: list("CAMPAIGN"),
    [`GET ${scopePath}/analytics/advertising/unified/groups`]: list("GROUP"),
    [`GET ${scopePath}/analytics/advertising/unified/ads`]: list("AD"),
    [`GET ${scopePath}/analytics/advertising/unified/daily`]: request => label(request, { window: reportWindow, points: [], accounts: [account] }),
    [`GET ${scopePath}/analytics/products/catalog`]: request => label(request, { items: [{ id: ids.product, title: "The Complete Snowboard", imageUrl: "https://cdn.shopify.com/marketing-test.jpg" }, { id: "ffffffff-ffff-4fff-8fff-ffffffffffff", title: "Winter wax", imageUrl: null }], pagination }),
    [`GET ${scopePath}/analytics/products/${ids.product}`]: request => label(request, { product: { id: ids.product, title: "The Complete Snowboard", variants: [{ id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", title: "Snow · 154 cm" }] } }),
    [`PUT ${scopePath}/integrations/tiktok/mappings/ads/external-ad`]: request => { record(request); saved = true; return failSave ? { status: 403, json: { error: { code: "FORBIDDEN", message: "Only admins can edit product links." } } } : { json: { productId: ids.product } }; },
  });
  return calls;
}

test("review channel and 90-day dates persist through marketing views", async ({ page }) => {
  const calls = await setup(page);
  await page.goto("/app/ads");
  await expect(page.getByRole("heading", { name: "Your marketing at a glance" })).toBeVisible();
  await expect(page.getByLabel("Marketing channel")).toHaveValue("TIKTOK");
  await page.getByLabel("Marketing channel").selectOption("TIKTOK");
  await expect(page).toHaveURL(/provider=TIKTOK/);
  await page.getByLabel("Analytics period", { exact: true }).selectOption("LAST_90");
  await expect.poll(() => calls.some(call => call.query.get("provider") === "TIKTOK" && call.query.get("days") === "90")).toBe(true);
  await openWorkspaceNavigation(page);
  await page.getByRole("navigation", { name: "Marketing views" }).getByRole("link", { name: "Campaigns", exact: true }).click();
  await expect(page.getByLabel("Marketing channel")).toHaveValue("TIKTOK");
  await expect(page.getByLabel("Analytics period", { exact: true })).toHaveValue("LAST_90");
  await expect(page.getByRole("button", { name: /Snowboard collection/ })).toBeVisible();
  await expect.poll(() => calls.some(call => call.query.get("groupId") === ids.group && call.query.get("days") === "90")).toBe(true);
  await expect(page.getByText("Weekend ride", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open this group’s ads" })).toHaveCount(0);
});

test("ad library uses a labeled product image fallback and stays inside the viewport", async ({ page }) => {
  await setup(page);
  await page.goto("/app/ads/ads?provider=TIKTOK");
  await expect(page.getByRole("heading", { name: "Weekend ride" })).toBeVisible();
  await expect(page.getByText("Product image · ad preview unavailable", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Linked product for Weekend ride" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("product links save the selected product and variant through the TikTok mapping endpoint", async ({ page }) => {
  const calls = await setup(page, { linked: false });
  await page.goto("/app/ads/product-links?provider=TIKTOK");
  await page.getByRole("radio", { name: "The Complete Snowboard", exact: true }).check();
  await page.getByLabel("Product variant", { exact: true }).selectOption("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee");
  await page.getByRole("button", { name: "Save ad target", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ad target saved" })).toBeVisible();
  const put = calls.find(call => call.method === "PUT");
  expect(JSON.parse(put!.body!)).toEqual({ targetType: "SINGLE_PRODUCT", products: [{ productId: ids.product, variantId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee" }] });
  await expect(page.getByRole("group", { name: "Ad target type" })).toBeVisible();
});

test("demo stays TikTok-only and read-only even when the URL requests another channel", async ({ page }) => {
  const calls = await setup(page);
  await page.addInitScript(storeId => sessionStorage.setItem(`metrico:data-mode:${storeId}`, "demo"), testStore.id);
  await page.goto("/app/ads/product-links?provider=META");
  await expect(page.getByLabel("Marketing channel")).toHaveValue("TIKTOK");
  await expect(page.getByLabel("Marketing channel").locator("option")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Save ad target", exact: true })).toBeDisabled();
  await expect(page.getByText(/Demo Data is read-only/)).toBeVisible();
  expect(calls.filter(call => call.path.endsWith("/ads")).every(call => call.query.get("provider") === "TIKTOK" && call.demo)).toBe(true);
  expect(calls.some(call => call.method === "PUT")).toBe(false);
});

test("read-only store members cannot save product links", async ({ page }) => {
  const calls = await setup(page, { role: "VIEWER" });
  await page.goto("/app/ads/product-links");
  await expect(page.getByRole("button", { name: "Save ad target", exact: true })).toBeDisabled();
  await expect(page.getByText("Only store owners and admins can change ad targets.")).toBeVisible();
  expect(calls.some(call => call.method === "PUT")).toBe(false);
});

test("server permission errors leave the selected product visible for retry", async ({ page }) => {
  await setup(page, { linked: false, failSave: true });
  await page.goto("/app/ads/product-links?provider=TIKTOK");
  await page.getByRole("radio", { name: "The Complete Snowboard", exact: true }).check();
  await page.getByRole("button", { name: "Save ad target", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Only admins can edit" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "The Complete Snowboard", exact: true })).toBeChecked();
});

test("all four marketing screens follow the workspace theme without horizontal overflow", async ({ page }, info) => {
  await setup(page);
  for (const [route, name] of [["/app/ads", "summary"], ["/app/ads/campaigns", "campaigns"], ["/app/ads/ads", "ads"], ["/app/ads/product-links", "product-links"]]) {
    await page.goto(route!);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByLabel("Marketing channel")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    if (process.env.MARKETING_SCREENSHOTS === "1") await page.screenshot({ path: `/tmp/marketing-previews/${info.project.name}-${name}-light.png`, fullPage: true, animations: "disabled" });
  }
  await page.getByRole("button", { name: /Switch to dark|Dark theme|dark mode/i }).click();
  await expect(page.locator("html")).toHaveAttribute("data-stride-theme", "dark");
  await expect.poll(() => page.getByLabel("Marketing channel").evaluate(element => Number(getComputedStyle(element).backgroundColor.match(/\d+/)?.[0]))).toBeLessThan(70);
  if (process.env.MARKETING_SCREENSHOTS === "1") await page.screenshot({ path: `/tmp/marketing-previews/${info.project.name}-product-links-dark.png`, fullPage: true, animations: "disabled" });
});

test("page targets save a URL without assigning a product", async ({ page }) => {
  const calls = await setup(page, { linked: false });
  await page.goto("/app/ads/product-links?provider=META");
  await expect(page.getByLabel("Marketing channel")).toHaveValue("TIKTOK");
  await expect(page.getByLabel("Marketing channel").locator('option')).toHaveText(["TikTok"]);
  await page.getByRole("button", { name: "Landing page", exact: true }).click();
  await page.getByLabel("Ad landing page URL").fill("https://store.myshopify.com/pages/winter");
  await page.getByRole("button", { name: "Save ad target", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ad target saved" })).toBeVisible();
  expect(JSON.parse(calls.find(call => call.method === "PUT")!.body!)).toEqual({ targetType: "LANDING_PAGE", landingPageUrl: "https://store.myshopify.com/pages/winter" });
});

test("multi-product targets save every selected product", async ({ page }) => {
  const calls = await setup(page, { linked: false });
  await page.goto("/app/ads/product-links?provider=TIKTOK");
  await page.getByRole("button", { name: "Multiple products", exact: true }).click();
  await page.getByRole("checkbox", { name: "The Complete Snowboard", exact: true }).check();
  await expect(page.getByRole("button", { name: "Save ad target", exact: true })).toBeDisabled();
  await page.getByRole("checkbox", { name: "Winter wax", exact: true }).check();
  await page.getByRole("button", { name: "Save ad target", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ad target saved" })).toBeVisible();
  expect(JSON.parse(calls.find(call => call.method === "PUT")!.body!)).toEqual({ targetType: "MULTI_PRODUCT", products: [{ productId: ids.product, variantId: null }, { productId: "ffffffff-ffff-4fff-8fff-ffffffffffff", variantId: null }] });
});
test("Creatives shows imported ad media instead of asking for unavailable normalized assets", async ({ page }) => {
  const calls = await setup(page);
  await page.goto("/app/ads/creatives?provider=TIKTOK");
  await expect(page.getByRole("heading", { name: "Creatives", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Weekend ride" })).toBeVisible();
  expect(calls.some(call => call.path.endsWith('/advertising/unified/ads'))).toBe(true);
  expect(calls.some(call => call.path.endsWith('/advertising/unified/creatives'))).toBe(false);
});
