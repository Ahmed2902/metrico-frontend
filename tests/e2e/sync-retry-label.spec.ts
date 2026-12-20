import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* Recent syncs: a failed orders-and-refunds run Shopify refused for customer fields, followed by a run that finished, is the automatic retry, and says so. */
const scope = "/v1/stores/store_test_1";
const run = (id: string, startedAt: string, status: string, lastError: string | null) => ({ id, provider: "SHOPIFY", resourceType: "ORDERS_REFUNDS", mode: "FULL", status, recordsRead: 0, recordsWritten: status === "SUCCEEDED" ? 40 : 0, startedAt, finishedAt: startedAt, lastError });

test("a refused run followed by a finished one reads as a retry, not a failure", async ({ page }) => {
  await setupApproved(page, {
    [`GET ${scope}/integrations/sync-runs`]: { json: { syncRuns: [
      run("r2", "2026-12-18T10:05:00.000Z", "SUCCEEDED", null),
      run("r1", "2026-12-18T10:00:00.000Z", "FAILED", "Shopify bulk order backfill failed: ACCESS_DENIED"),
      run("r0", "2026-12-17T10:00:00.000Z", "FAILED", "Something else broke"),
    ] } },
  } as never);
  await page.goto("/app/integrations");
  await goLive(page);
  const retried = page.getByTestId("sync-retried");
  await expect(retried).toHaveCount(1);
  await expect(retried).toHaveText("Retried without customer fields");
  // A failure with no retry after it stays a failure, and the history keeps all three runs.
  await expect(page.getByTestId("sync-failure")).toHaveCount(1);
  await expect(page.locator(".report-table tbody tr")).toHaveCount(3);
});

test("a refused run with no later finished run stays a failure", async ({ page }) => {
  await setupApproved(page, {
    [`GET ${scope}/integrations/sync-runs`]: { json: { syncRuns: [run("r1", "2026-12-18T10:00:00.000Z", "FAILED", "Shopify bulk order backfill failed: ACCESS_DENIED")] } },
  } as never);
  await page.goto("/app/integrations");
  await goLive(page);
  await expect(page.getByTestId("sync-retried")).toHaveCount(0);
  await expect(page.getByTestId("sync-failure")).toContainText("did not approve customer fields");
});
