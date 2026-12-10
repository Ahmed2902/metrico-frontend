import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testBillingState, testStore } from "./helpers/mock-api";

const scope = `/v1/stores/${testStore.id}`;
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const billing = (over: Record<string, unknown>) => ({ ...testBillingState, ...over });
const ACTIVE = { status: "ACTIVE", accessActive: true, trial: { ...testBillingState.trial, active: false }, currentPeriodEndsAt: day(12), cancelAtEndOfCycle: false };

async function open(page: Page, state: Record<string, unknown>, path = "/app/overview") {
  await setupApproved(page, { [`GET ${scope}/billing`]: { json: state } } as never);
  await page.goto(path);
  await goLive(page);
}

test("an active plan shows no billing notice", async ({ page }) => {
  await open(page, billing(ACTIVE));
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("billing-notice")).toHaveCount(0);
});

test("a subscription that is not active says so and points to choosing a plan", async ({ page }) => {
  await open(page, billing({ ...ACTIVE, status: "CANCELED", accessActive: false }));
  const n = page.getByTestId("billing-notice");
  await expect(n).toHaveAttribute("data-tone", "danger");
  await expect(n).toContainText("Your subscription is not active");
  await expect(n.getByRole("link", { name: "Choose a plan" })).toHaveAttribute("href", "/app/settings?tab=billing");
});

test("a payment that could not be collected warns and keeps access", async ({ page }) => {
  await open(page, billing({ ...ACTIVE, status: "PAST_DUE" }));
  const n = page.getByTestId("billing-notice");
  await expect(n).toHaveAttribute("data-tone", "warning");
  await expect(n).toContainText("could not collect the last payment");
  await expect(n.getByRole("link", { name: "Open billing" })).toBeVisible();
});

test("a trial is mentioned only when it is nearly over", async ({ page }) => {
  await open(page, billing({ ...ACTIVE, status: "TRIALING", trial: { ...testBillingState.trial, active: true, endsAt: day(10) } }));
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("billing-notice")).toHaveCount(0);
  await setupApproved(page, { [`GET ${scope}/billing`]: { json: billing({ ...ACTIVE, status: "TRIALING", trial: { ...testBillingState.trial, active: true, endsAt: day(2) } }) } } as never);
  await page.reload();
  await expect(page.getByTestId("billing-notice")).toContainText("Your trial ends");
});

test("the notice is not shown on the Billing tab itself, on demo data, or when the plan could not be read", async ({ page }) => {
  const lost = billing({ ...ACTIVE, status: "EXPIRED", accessActive: false });
  await open(page, lost, "/app/settings?tab=billing");
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("billing-notice")).toHaveCount(0);
  await page.goto("/app/overview");
  await expect(page.getByTestId("billing-notice")).toBeVisible();
  await setupApproved(page, { [`GET ${scope}/billing`]: { status: 500, json: { message: "boom", code: "INTERNAL" } } } as never);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("billing-notice")).toHaveCount(0);
});

test("demo data never shows the billing notice", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/billing`]: { json: billing({ ...ACTIVE, status: "EXPIRED", accessActive: false }) } } as never);
  await page.goto("/app/overview");
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("billing-notice")).toHaveCount(0);
});
