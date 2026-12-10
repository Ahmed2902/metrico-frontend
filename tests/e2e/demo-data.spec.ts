import { expect, test, type Request } from "@playwright/test";
import { setupApproved, scope, session } from "./helpers/approved-fixture";
import { openWorkspaceNavigation, testBillingState, testStore } from "./helpers/mock-api";

const metadata = { mode: "DEMO", simulated: true, readOnly: true };
function labeled(request: Request, body: object) {
  return { json: request.headers()["x-metrico-data-mode"] === "demo"
    ? { ...body, dataMode: metadata } : body };
}
const availability = { available: true, hasLiveCampaigns: false, productCount: 4, reason: null };
const location = { id: "location-1", name: "Live warehouse", isActive: true,
  availableInventory: 8, onHandInventory: 9, incomingInventory: 2 };

test("AI assistants stays discoverable and says so when the plan does not include it", async ({ page }) => {
  await setupApproved(page, {
    [`GET ${scope}/billing`]: { json: { ...testBillingState, effectivePlan: "ESSENTIALS",
      entitlements: { ...testBillingState.entitlements, readOnlyMcp: false, productAds: false } } },
  });
  await page.goto("/app/integrations");
  await openWorkspaceNavigation(page);
  await page.getByLabel("Connections views").getByRole("link", { name: "AI connections", exact: true }).click();
  await expect(page.getByText("Your plan does not include AI assistant access.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Connection address")).toHaveCount(0);
});

test("Pro opens MCP setup from its sidebar link", async ({ page }) => {
  await setupApproved(page);
  await page.goto("/app/integrations");
  await openWorkspaceNavigation(page);
  await page.getByLabel("Connections views").getByRole("link", { name: "AI connections", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Connect your AI assistant", exact: true })).toBeVisible();
  await expect(page.getByLabel("Connection address")).toHaveValue(/\/mcp$/);
});


