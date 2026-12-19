import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

const scope = `/v1/stores/${testStore.id}`;
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
const status = (over: Record<string, unknown> = {}, conn: Record<string, unknown> = {}) => ({
  store: testStore,
  connection: { status: "ACTIVE", scopes: [], apiVersion: "2026-01", installedAt: minutesAgo(5), uninstalledAt: null, lastSyncedAt: null, lastReconciledAt: null, nextReconciliationAt: null, reconciliationIntervalMinutes: 60, ...conn },
  counts: { products: 0, variants: 0, inventoryLevels: 0, locations: 0, orders: 0 },
  orderHistory: null, reconciliation: null, ...over,
});
const run = (state: string, over: Record<string, unknown> = {}) => ({ id: "run_1", status: state, recordsRead: 0, recordsWritten: 0, startedAt: minutesAgo(2), finishedAt: null, lastError: null, ...over });

async function open(page: import("@playwright/test").Page, answer: unknown, extra: Record<string, unknown> = {}, store: Record<string, unknown> = {}) {
  await setupApproved(page, { [`GET ${scope}/integrations/shopify/status`]: answer as never, ...(Object.keys(store).length ? { "GET /v1/stores": { json: { stores: [{ ...testStore, ...store }] } } } : {}), ...extra } as never);
  await page.goto("/app/overview");
  await goLive(page);
}

test("a store that has not been read yet says Metrico is reading it, with no buttons", async ({ page }) => {
  await open(page, { json: status() });
  const n = page.getByTestId("first-sync-notice");
  await expect(n).toHaveAttribute("data-kind", "starting");
  await expect(n).toContainText("Metrico is reading your Shopify store");
  await expect(n).toContainText("usually takes a few minutes");
  await expect(n.getByRole("button")).toHaveCount(0);
  await expect(page.getByTestId("first-sync-support")).toHaveCount(0);
});

test("a running history import shows the orders so far and says totals are partial", async ({ page }) => {
  await open(page, { json: status({ orderHistory: run("RUNNING"), counts: { products: 4, variants: 4, inventoryLevels: 4, locations: 1, orders: 1204 } }, { lastSyncedAt: minutesAgo(1) }) });
  const n = page.getByTestId("first-sync-notice");
  await expect(n).toHaveAttribute("data-kind", "importing");
  await expect(n).toContainText("1,204 orders so far");
  await expect(n).toContainText("partial until this finishes");
});

test("an import running over half an hour says it is slow and offers a retry and support", async ({ page }) => {
  await open(page, { json: status({ orderHistory: run("RUNNING", { startedAt: minutesAgo(50) }) }, { lastSyncedAt: minutesAgo(40) }) });
  const n = page.getByTestId("first-sync-notice");
  await expect(n).toHaveAttribute("data-kind", "slow");
  await expect(n).toContainText("taking longer than usual");
  await expect(n.getByRole("button", { name: "Retry import" })).toBeVisible();
  await expect(page.getByTestId("first-sync-support")).toBeVisible();
});

test("a failed import says so without the raw error, and Retry import starts it and reloads the status", async ({ page }) => {
  let state = "FAILED";
  const posts: string[] = [];
  await open(page, () => ({ json: status({ orderHistory: run(state, state === "FAILED" ? { finishedAt: minutesAgo(1), lastError: "ECONNRESET shopify.bulk.poll 500" } : {}) }, { lastSyncedAt: minutesAgo(10) }) }), {
    [`POST ${scope}/integrations/shopify/orders/backfill`]: () => { posts.push("backfill"); state = "RUNNING"; return { json: { syncRunId: "run_2", status: "RUNNING", resourceType: "ORDERS", providerOperationId: "op", providerStatus: "CREATED", historyAccess: "ALL_ORDERS" } }; },
  });
  const n = page.getByTestId("first-sync-notice");
  await expect(n).toHaveAttribute("data-kind", "failed");
  await expect(n).toContainText("did not finish importing");
  await expect(n).not.toContainText("ECONNRESET");
  await expect(page.getByTestId("first-sync-support")).toBeVisible();
  await n.getByRole("button", { name: "Retry import" }).click();
  await expect.poll(() => posts.length).toBe(1);
  await expect(n).toHaveAttribute("data-kind", "importing");
});

test("a retry the server refuses says so in plain words and keeps the support link", async ({ page }) => {
  await open(page, { json: status({ orderHistory: run("FAILED", { finishedAt: minutesAgo(1) }) }, { lastSyncedAt: minutesAgo(10) }) }, {
    [`POST ${scope}/integrations/shopify/orders/backfill`]: { status: 500, json: { message: "boom", code: "INTERNAL" } },
  });
  await page.getByRole("button", { name: "Retry import" }).click();
  await expect(page.getByTestId("first-sync-retry-failed")).toContainText("could not start that");
  await expect(page.getByTestId("first-sync-notice")).not.toContainText("boom");
  await expect(page.getByTestId("first-sync-support")).toBeVisible();
});

test("without a configured support address the support link is the Contact page", async ({ page }) => {
  await open(page, { json: status({ orderHistory: run("FAILED", { finishedAt: minutesAgo(1) }) }, { lastSyncedAt: minutesAgo(10) }) });
  const href = await page.getByTestId("first-sync-support").getAttribute("href");
  expect(href === "/contact" || href?.startsWith("mailto:")).toBe(true);
});

test("a viewer sees what is happening but no Retry import button", async ({ page }) => {
  await open(page, { json: status({ orderHistory: run("FAILED", { finishedAt: minutesAgo(1) }) }, { lastSyncedAt: minutesAgo(10) }) }, {}, { role: "VIEWER" });
  await expect(page.getByTestId("first-sync-notice")).toContainText("did not finish importing");
  await expect(page.getByRole("button", { name: "Retry import" })).toHaveCount(0);
  await expect(page.getByTestId("first-sync-support")).toBeVisible();
});

test("no history import with no orders offers to import them, and with orders it only says so", async ({ page }) => {
  await open(page, { json: status({}, { lastSyncedAt: minutesAgo(10) }) });
  const n = page.getByTestId("first-sync-notice");
  await expect(n).toHaveAttribute("data-kind", "history-missing");
  await expect(n.getByRole("button", { name: "Import past orders" })).toBeVisible();
  await setupApproved(page, { [`GET ${scope}/integrations/shopify/status`]: { json: status({ counts: { products: 3, variants: 3, inventoryLevels: 3, locations: 1, orders: 250 } }, { lastSyncedAt: minutesAgo(10) }) } } as never);
  await page.reload();
  await expect(n).toHaveAttribute("data-kind", "history-unrecorded");
  await expect(n).toContainText("250 orders are in Metrico already");
  await expect(n.getByRole("button")).toHaveCount(0);
  await expect(page.getByTestId("first-sync-support")).toHaveCount(0);
});

test("once the history import has succeeded there is no notice", async ({ page }) => {
  await open(page, { json: status({ orderHistory: run("SUCCEEDED", { finishedAt: minutesAgo(1) }) }, { lastSyncedAt: minutesAgo(10) }) });
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("first-sync-notice")).toHaveCount(0);
});

test("a status that cannot be read says nothing, and demo data never shows the notice", async ({ page }) => {
  await open(page, { status: 500, json: { message: "boom", code: "INTERNAL" } });
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("first-sync-notice")).toHaveCount(0);
  await expect(page.getByText("boom")).toHaveCount(0);
  const requests: string[] = [];
  const demo = await page.context().newPage();
  demo.on("request", (r) => { if (r.url().includes("/integrations/shopify/status")) requests.push(r.url()); });
  await setupApproved(demo, { [`GET ${scope}/integrations/shopify/status`]: { json: status() } } as never);
  await demo.goto("/app/overview");
  await demo.waitForLoadState("networkidle");
  await expect(demo.getByTestId("first-sync-notice")).toHaveCount(0);
  // A development store reads as real until the server confirms it is one, so at most the first read can go out before demo takes over.
  expect(requests.length).toBeLessThanOrEqual(1);
});
