import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Settings > Notifications: the Business alerts switch is read from the store's flags and changed by owners and admins only. */
const scope = "/v1/stores/store_test_1";
async function open(page: import("@playwright/test").Page, role: string, flags: Record<string, boolean> = {}, extra: Record<string, unknown> = {}) {
  await setupApproved(page, { "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } }, [`GET ${scope}/feature-flags`]: { json: { flags } }, ...extra } as never);
  await page.goto("/app/settings");
  await goLive(page);
  await expect(page.getByTestId("notifications-card")).toBeVisible();
}

test("the switch shows the stored state and saving sends the new one", async ({ page }) => {
  let sent: unknown = null; let on = false;
  await open(page, "OWNER", {}, {
    [`GET ${scope}/feature-flags`]: () => ({ json: { flags: { "business-alerts": on } } }),
    [`PUT ${scope}/feature-flags/business-alerts`]: (r: { postDataJSON(): unknown }) => { sent = r.postDataJSON(); on = (sent as { enabled: boolean }).enabled; return { json: { enabled: on } }; },
  });
  const sw = page.getByRole("switch", { name: "Business alerts" });
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await expect(page.getByTestId("notifications-card")).toContainText("At most once a week each.");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "true");
  expect(sent).toEqual({ enabled: true });
  await expect(page.getByTestId("alerts-saved")).toContainText("on");
});

test("an analyst can read it but not change it", async ({ page }) => {
  await open(page, "ANALYST", { "business-alerts": true });
  const sw = page.getByRole("switch", { name: "Business alerts" });
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await expect(sw).toBeDisabled();
  await expect(page.getByTestId("alerts-owner-only")).toBeVisible();
});

test("a refusal from the server is shown, not hidden", async ({ page }) => {
  await open(page, "ADMIN", {}, { [`PUT ${scope}/feature-flags/business-alerts`]: { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } } });
  await page.getByRole("switch", { name: "Business alerts" }).click();
  await expect(page.getByTestId("alerts-error")).toContainText("Only owners and admins");
  await expect(page.getByRole("switch", { name: "Business alerts" })).toHaveAttribute("aria-checked", "false");
});
