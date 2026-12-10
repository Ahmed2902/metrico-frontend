import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, creatives, delivery, feed, finding, money } from "./helpers/home-live-fixture";

const scope = "/v1/stores/store_test_1";
type Status = "DONE" | "TODO" | "WAITING" | "SKIPPED";
const step = (id: string, status: Status, over: Record<string, unknown> = {}) => ({
  id, title: `Title of ${id}`, description: `Description of ${id}.`, required: id !== "courier", skippable: id !== "first_sync", target: ({ first_sync: "connections.shopify", shipping_source: "settings.shipping", payment_fees: "settings.payment-fees", cost_coverage: "settings.costs", brain_basics: "brain", ad_platform: "connections.ads", courier: "connections.courier", ai_client: "connections.ai" } as Record<string, string>)[id], status, reason: null, progress: null, ...over,
});
const IDS = ["first_sync", "shipping_source", "payment_fees", "cost_coverage", "brain_basics", "ad_platform", "courier", "ai_client"];
const fresh = () => ({
  complete: false, outstanding: IDS.filter((i) => i !== "courier"),
  steps: [
    step("first_sync", "TODO", { reason: "Shopify has not finished its first sync." }),
    step("shipping_source", "TODO"),
    step("payment_fees", "WAITING", { reason: "No orders in the last 90 days, so there are no payment gateways to check yet." }),
    step("cost_coverage", "WAITING", { reason: "No orders in the last 30 days." }),
    step("brain_basics", "TODO", { progress: { have: 1, total: 2 } }),
    step("ad_platform", "TODO"), step("courier", "TODO"), step("ai_client", "TODO"),
  ],
});
const finished = () => ({ complete: true, outstanding: [], steps: IDS.map((i) => step(i, "DONE")) });

// The rest of Home loads from its own endpoints; they are not what this spec is about.
const homeData = {
  [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) }, [`GET ${scope}/findings`]: { json: feed([finding(1)]) },
  [`GET ${scope}/ads/overview`]: { json: ads([]) }, [`GET ${scope}/creatives/top`]: { json: creatives([], "NO_AD_ACCOUNT") },
};
async function open(page: Page, routes: Record<string, unknown>, role = "OWNER") {
  await setupApproved(page, { ...homeData, "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } }, ...routes } as never);
  await page.goto("/app");
  await goLive(page);
}

test("a fresh store: every step comes from the server; a step that cannot be judged says why and is never Done", async ({ page }) => {
  await open(page, { [`GET ${scope}/setup`]: { json: fresh() } });
  const card = page.getByTestId("setup-checklist");
  await expect(card).toBeVisible();
  await expect(card).toContainText("0 of 8 steps done.");
  await expect(card.getByRole("progressbar", { name: "Setup progress" })).toHaveAttribute("aria-valuenow", "0");
  await page.getByRole("button", { name: "Show checklist" }).click();
  await expect(card.locator("li.mx-setup-step")).toHaveCount(8);
  const fees = card.locator('li[data-step="payment_fees"]');
  await expect(fees).toHaveAttribute("data-status", "waiting");
  await expect(fees).toContainText("Waiting");
  await expect(fees).toContainText("No orders in the last 90 days");
  await expect(fees).not.toContainText("Done");
  await expect(card.locator('li[data-step="brain_basics"]')).toContainText("1 of 2");
  await expect(card.locator('li[data-step="courier"]')).toContainText("(optional)");
});

test("each step links to where it is done", async ({ page }) => {
  await open(page, { [`GET ${scope}/setup`]: { json: fresh() } });
  await page.getByRole("button", { name: "Show checklist" }).click();
  const card = page.getByTestId("setup-checklist");
  const href = (id: string) => card.locator(`li[data-step="${id}"] a`).getAttribute("href");
  expect(await href("first_sync")).toMatch(/\/app\/integrations/);
  expect(await href("shipping_source")).toMatch(/\/app\/settings\?tab=shipping/);
  expect(await href("payment_fees")).toMatch(/\/app\/settings\?tab=costs/);
  expect(await href("cost_coverage")).toMatch(/\/app\/settings\?tab=costs/);
  expect(await href("brain_basics")).toMatch(/\/app\/settings\?tab=brain/);
  expect(await href("ad_platform")).toMatch(/\/app\/integrations/);
  expect(await href("courier")).toMatch(/\/app\/integrations.*#bosta/);
  expect(await href("ai_client")).toMatch(/\/app\/integrations\?tab=ai/);
});

test("a fully set-up store shows no checklist", async ({ page }) => {
  await open(page, { [`GET ${scope}/setup`]: { json: finished() } });
  await expect(page.getByRole("heading", { name: "Top recommendations" })).toBeVisible();
  await expect(page.getByTestId("setup-checklist")).toHaveCount(0);
});

test("skip and undo call the server and show the refreshed checklist; the first sync cannot be skipped", async ({ page }) => {
  const calls: string[] = [];
  let skipped = false;
  const withSkip = () => ({ ...fresh(), steps: fresh().steps.map((s) => (s.id === "shipping_source" && skipped ? { ...s, status: "SKIPPED" } : s)) });
  await open(page, {
    [`GET ${scope}/setup`]: () => ({ json: withSkip() }),
    [`POST ${scope}/setup/steps/shipping_source/skip`]: () => { calls.push("skip"); skipped = true; return { json: withSkip() }; },
    [`DELETE ${scope}/setup/steps/shipping_source/skip`]: () => { calls.push("undo"); skipped = false; return { json: withSkip() }; },
  });
  await page.getByRole("button", { name: "Show checklist" }).click();
  const card = page.getByTestId("setup-checklist");
  await expect(card.locator('li[data-step="first_sync"]').getByRole("button", { name: /^Skip/ })).toHaveCount(0);
  await card.getByRole("button", { name: "Skip: Title of shipping_source" }).click();
  await expect(card.locator('li[data-step="shipping_source"]')).toHaveAttribute("data-status", "skipped");
  await card.getByRole("button", { name: "Restore: Title of shipping_source" }).click();
  await expect(card.locator('li[data-step="shipping_source"]')).toHaveAttribute("data-status", "todo");
  expect(calls).toEqual(["skip", "undo"]);
});

test("a server refusal to skip is shown (not skippable, or not allowed), and the step stays", async ({ page }) => {
  let answer: { status: number; json: unknown } = { status: 422, json: { message: "The first sync cannot be skipped.", code: "SETUP_STEP_NOT_SKIPPABLE" } };
  await open(page, { [`GET ${scope}/setup`]: { json: fresh() }, [`POST ${scope}/setup/steps/shipping_source/skip`]: () => answer });
  await page.getByRole("button", { name: "Show checklist" }).click();
  await page.getByRole("button", { name: "Skip: Title of shipping_source" }).click();
  await expect(page.getByTestId("setup-notice")).toContainText("This step cannot be skipped.");
  answer = { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } };
  await page.getByRole("button", { name: "Skip: Title of shipping_source" }).click();
  await expect(page.getByTestId("setup-notice")).toContainText("Only owners and admins can skip a step.");
  await expect(page.getByTestId("setup-checklist").locator('li[data-step="shipping_source"]')).toHaveAttribute("data-status", "todo");
});

test("analysts and viewers can read the checklist but are not offered Skip", async ({ page }) => {
  await open(page, { [`GET ${scope}/setup`]: { json: fresh() } }, "VIEWER");
  await page.getByRole("button", { name: "Show checklist" }).click();
  const card = page.getByTestId("setup-checklist");
  await expect(card.locator("li.mx-setup-step")).toHaveCount(8);
  await expect(card.getByRole("button", { name: /^Skip/ })).toHaveCount(0);
});

test("a failed read shows no checklist and Home still loads", async ({ page }) => {
  await open(page, { [`GET ${scope}/setup`]: { status: 500, json: { message: "boom", code: "INTERNAL" } } });
  await expect(page.getByRole("heading", { name: "Top recommendations" })).toBeVisible();
  await expect(page.getByTestId("setup-checklist")).toHaveCount(0);
});
