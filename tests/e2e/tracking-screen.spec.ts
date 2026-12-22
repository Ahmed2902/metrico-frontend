import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { openWorkspaceNavigation } from "./helpers/mock-api";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Tracking renders event delivery, funnel, sessions and attribution for the ${scenario} store`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/tracking?days=30");
    const screen = page.getByTestId("tracking-screen");
    await expect(screen.getByRole("heading", { level: 1, name: "Tracking" })).toBeVisible();
    await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);

    // Event delivery per platform. An unreported metric is Unknown, never 0.
    for (const name of ["Meta", "TikTok", "Google Ads"]) await expect(screen.getByRole("region", { name, exact: true })).toBeVisible();
    const tiktok = screen.getByRole("region", { name: "TikTok", exact: true });
    await expect(tiktok).toContainText("Not reported by TikTok");
    await expect(tiktok.getByText("Unknown")).toBeVisible();
    await expect(tiktok.getByTestId("failure-tiktok")).toContainText("Duplicate event_id");
    await expect(tiktok).toHaveAttribute("data-health", scenario === "bosta" ? "delayed" : "attention");
    await expect(screen.getByRole("region", { name: "Meta", exact: true })).toContainText("Event match quality");
    await expect(screen.getByRole("region", { name: "Meta", exact: true })).toContainText("Orders without an event");
    await expect(screen.getByText("Purchase events sent per day")).toBeVisible();

    // Funnel by device and source, then a session with its detail.
    await page.getByRole("navigation", { name: "Tracking sections" }).getByRole("link", { name: "Storefront funnel" }).click();
    await expect(page).toHaveURL(/tab=funnel/);
    await expect(screen.getByRole("table", { name: "Funnel by device" })).toContainText("Mobile");
    // The device card is the same one the real store shows, fed from the demo's copy of the pixel devices response: mobile first, and no not-captured row inside the capture window.
    const devices = screen.getByTestId("device-breakdown");
    await expect(devices).toHaveAttribute("data-state", "captured");
    await expect(devices.getByRole("table", { name: "Sessions by device" })).toContainText("Mobile");
    await expect(devices.getByRole("table", { name: "Sessions by device" })).toContainText("Linked to an order");
    await expect(screen.getByRole("table", { name: "Funnel by source" })).toContainText("Google Ads");
    await screen.getByRole("table", { name: "Sessions", exact: true }).getByRole("button").first().click();
    const drawer = page.getByTestId("session-drawer");
    await expect(drawer.getByRole("list", { name: "Session events" })).toContainText("Landed");
    await expect(drawer).toContainText("Anonymous session");
    await page.keyboard.press("Escape");
    const text = await screen.getByRole("table", { name: "Sessions", exact: true }).innerText();
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+|\b\d{1,3}(\.\d{1,3}){3}\b/);

    // Attribution compared with platform-reported conversions.
    await page.getByRole("navigation", { name: "Tracking sections" }).getByRole("link", { name: "Attribution" }).click();
    await expect(page).toHaveURL(/tab=attribution/);
    await expect(screen.getByRole("table", { name: "Orders by source" })).toContainText("not attributed to an ad");
    await expect(screen.getByRole("table", { name: "Paths to purchase" })).toContainText("→");
    await expect(screen.getByRole("table", { name: "First-party orders compared with platform-reported conversions" })).toContainText("Platform-reported");
  });
}

test("behavior and attribution routes redirect to Tracking and keep filters", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/behavior/sessions?days=14");
  await expect(page).toHaveURL(/\/app\/tracking\?.*tab=funnel/);
  await expect(page).toHaveURL(/days=14/);
  await page.goto("/app/attribution?days=7");
  await expect(page).toHaveURL(/\/app\/tracking\?.*tab=attribution/);
  await page.goto("/app/behavior/sessions/S-12345?days=7");
  await expect(page).toHaveURL(/sessionId=S-12345/);
  await expect(page.getByRole("link", { name: "Back to the funnel" })).toHaveAttribute("href", /\/app\/tracking\?tab=funnel/);
});

test("Tracking comes right after Ads in the menu", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/tracking");
  await openWorkspaceNavigation(page);
  await expect(page.getByRole("navigation", { name: "Application navigation" }).locator("a.mx-nav-item")).toHaveText(["Home", "Advisor", "Brain", "Ads", "Business", "Finance", "Tracking", "Orders", "Reports", "Connections", "Settings"]);
});
