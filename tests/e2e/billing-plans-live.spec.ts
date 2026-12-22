import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testBillingState, testStore } from "./helpers/mock-api";
import { ads, channel, creative, creatives, delivery, feed, finding, money } from "./helpers/home-live-fixture";

/* The two plans (backend AHM-227): Essentials has campaign-level ads, visitor journeys, advanced attribution and read-only AI; Pro adds ad-level reads, Product × Ads and
   cross-channel findings. Prices come from the plans the server sends; a role that cannot see money gets no prices. */
const scope = "/v1/stores/store_test_1";
const ESS = { ...testBillingState, selectedPlan: "ESSENTIALS", effectivePlan: "ESSENTIALS", trial: { ...testBillingState.trial, active: false, grantsProEntitlements: false }, entitlements: { ...testBillingState.plans[0] } };
const PRO = { ...testBillingState, selectedPlan: "PRO", effectivePlan: "PRO", trial: { ...testBillingState.trial, active: false }, entitlements: { ...testBillingState.plans[1] } };
delete (ESS.entitlements as Record<string, unknown>).code; delete (ESS.entitlements as Record<string, unknown>).name; delete (ESS.entitlements as Record<string, unknown>).monthlyUsd;
delete (PRO.entitlements as Record<string, unknown>).code; delete (PRO.entitlements as Record<string, unknown>).name; delete (PRO.entitlements as Record<string, unknown>).monthlyUsd;

async function open(page: Page, path: string, billing: unknown, role = "OWNER", routes: Record<string, unknown> = {}) {
  const hits: string[] = [];
  page.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.includes("/v1/stores/")) hits.push(u.pathname.replace(/^.*?\/v1\/stores\/[^/]+/, "")); });
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "USD" }] } },
    [`GET ${scope}/billing`]: { json: billing },
    [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta")]) }, [`GET ${scope}/creatives/top`]: { json: creatives([creative(1)]) },
    ...routes,
  } as never);
  await page.goto(path);
  await goLive(page);
  return hits;
}

test("Essentials sees campaign-level ads, but the ads and creatives tab says it is included in Pro and asks for no ad-level data", async ({ page }) => {
  const hits = await open(page, "/app/ads?tab=creatives", ESS);
  await expect(page.getByTestId("pro-only")).toContainText("Ads and creatives are included in Pro");
  await expect(page.getByTestId("pro-only")).toContainText("campaign-level ad decisions");
  await expect(page.getByRole("link", { name: "See plans" })).toHaveAttribute("href", /\/app\/billing/);
  expect(hits.filter((h) => h.startsWith("/creatives") || h.includes("/advertising/unified/ads"))).toEqual([]);
  // Campaigns are on the Overview, which Essentials includes.
  await page.getByRole("navigation", { name: "Ads sections" }).getByRole("link", { name: "Overview" }).click();
  await expect(page.getByTestId("ad-manager")).toBeVisible();
  await expect(page.getByTestId("pro-only")).toHaveCount(0);
});

test("Pro sees the ads and creatives tab with no upgrade note", async ({ page }) => {
  await open(page, "/app/ads?tab=creatives", PRO);
  await expect(page.getByTestId("pro-only")).toHaveCount(0);
});

test("Essentials is told Product × Ads is Pro and the page asks for no ad-level data", async ({ page }) => {
  const hits = await open(page, "/app/products?tab=ads", ESS);
  await expect(page.getByTestId("pro-only")).toContainText("Product × Ads are included in Pro");
  expect(hits.filter((h) => h.startsWith("/creatives") || h.includes("product-ads"))).toEqual([]);
});

test("Home's top creatives card is replaced by the same note on Essentials and shows on Pro", async ({ page }) => {
  const home = { [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) }, [`GET ${scope}/findings`]: { json: feed([finding(1)]) }, [`GET ${scope}/setup`]: { json: { complete: true, outstanding: [], steps: [] } } };
  const hits = await open(page, "/app", ESS, "OWNER", home);
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await expect(page.getByTestId("pro-only")).toContainText("Top creatives are included in Pro");
  expect(hits.filter((h) => h.startsWith("/creatives"))).toEqual([]);
});

test("Essentials can open the AI assistant page", async ({ page }) => {
  await open(page, "/app/developer/mcp", ESS);
  await expect(page.getByText("Your plan does not include AI assistant access.")).toHaveCount(0);
  await expect(page.getByText("AI assistants are included in Pro.")).toHaveCount(0);
});

test("Essentials sees visitor journeys: no upgrade gate", async ({ page }) => {
  await open(page, "/app/orders", ESS);
  await expect(page.getByText("Visitor journeys are not included in your plan.")).toHaveCount(0);
});

const team = (limit: number, used: number) => ({ members: [], invitations: [], seats: { plan: "ESSENTIALS", limit, used, members: used, invited: 0, available: limit - used, overLimit: false } });

test("the Billing tab shows the plan, the server's price, where it stands, what it includes, what Pro adds and the seats, and never asks which channel stays active", async ({ page }) => {
  await open(page, "/app/settings?tab=billing", { ...ESS, currentPeriodEndsAt: "2026-12-30T00:00:00.000Z" }, "OWNER", { [`GET ${scope}/team`]: { json: team(3, 2) } });
  const tab = page.getByTestId("live-billing");
  await expect(tab.getByTestId("billing-plan")).toHaveText("Essentials");
  await expect(tab.getByTestId("billing-price")).toHaveText("$34.99 USD every 30 days");
  await expect(tab.getByTestId("billing-status")).toContainText("Current period ends Dec 30, 2026");
  await expect(tab.getByTestId("billing-includes")).toContainText("Ad spend, ROAS and decisions for every connected channel, at campaign level");
  await expect(tab.getByTestId("billing-pro-adds")).toContainText("Ad-level reads: ads, creatives, ad exposure and Product × Ads");
  await expect(tab.getByTestId("billing-pro-adds")).toContainText("Cross-channel findings");
  await expect(tab.getByTestId("billing-pro-adds")).toContainText("Top recommendations: 50 instead of 10");
  await expect(tab.getByTestId("billing-seats")).toHaveText("2 of 3 seats used");
  await expect(page.getByText(/choose which|which channel stays active|Use TikTok for Purchase tracking/i)).toHaveCount(0);
});

test("on Pro the Billing tab shows Pro and nothing more to add; a trial says when it ends", async ({ page }) => {
  await open(page, "/app/settings?tab=billing", { ...PRO, trial: { ...PRO.trial, active: true, endsAt: "2026-12-20T00:00:00.000Z" } }, "OWNER", { [`GET ${scope}/team`]: { json: team(10, 4) } });
  await expect(page.getByTestId("billing-plan")).toHaveText("Pro");
  await expect(page.getByTestId("billing-price")).toHaveText("$49.99 USD every 30 days");
  await expect(page.getByTestId("billing-status")).toContainText("Your trial ends Dec 20, 2026");
  await expect(page.getByTestId("billing-pro-adds")).toHaveCount(0);
  await expect(page.getByTestId("billing-seats")).toHaveText("4 of 10 seats used");
});

test("a failed subscription read says so and does not show a cached plan", async ({ page }) => {
  await open(page, "/app/settings?tab=billing", { message: "Shopify billing verification failed", code: "BILLING_VERIFY_FAILED" }, "OWNER", { [`GET ${scope}/billing`]: { status: 502, json: { message: "Shopify billing verification failed", code: "BILLING_VERIFY_FAILED" } }, [`GET ${scope}/team`]: { json: team(3, 2) } });
  await expect(page.getByText("Your subscription could not be confirmed")).toBeVisible();
  await expect(page.getByTestId("billing-plan")).toHaveCount(0);
});

test("a viewer sees no prices, plan or seats on the Billing tab", async ({ page }) => {
  await open(page, "/app/settings?tab=billing", ESS, "VIEWER", { [`GET ${scope}/team`]: { json: team(3, 2) } });
  await expect(page.getByTestId("billing-restricted")).toContainText("Not available for your role");
  await expect(page.getByText("$34.99")).toHaveCount(0);
  await expect(page.getByText("$49.99")).toHaveCount(0);
  await expect(page.getByTestId("live-billing")).toHaveCount(0);
});
