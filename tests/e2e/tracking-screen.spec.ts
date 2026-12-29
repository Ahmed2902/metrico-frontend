import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import courierDemo from "./fixtures/demo-server/courier.json" with { type: "json" };
import { openWorkspaceNavigation } from "./helpers/mock-api";

/** The one session the recorded demo store opened. */
const SESSION = Object.keys(courierDemo).map((k) => /^\/tracking\/sessions\/([^?~]+)/.exec(k)?.[1]).find(Boolean)!;

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Tracking renders event delivery, funnel, sessions and attribution for the ${scenario} store`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/tracking?days=30");
    const screen = page.getByTestId("tracking-screen");
    await expect(screen.getByRole("heading", { level: 1, name: "Tracking" })).toBeVisible();
    await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);

    // Event delivery per platform. A platform that is not set up says so and has no figures.
    for (const name of ["Meta", "TikTok", "Google Ads"]) await expect(screen.getByRole("region", { name, exact: true })).toBeVisible();
    const tiktok = screen.getByRole("region", { name: "TikTok", exact: true });
    await expect(tiktok).toContainText(/Accepted\s*\d+/);
    await expect(screen.getByRole("region", { name: "Meta", exact: true }).getByText("Nothing is sent to this platform yet.")).toBeVisible();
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
    await expect(screen.getByRole("table", { name: "Funnel by source" })).toContainText("TikTok ads");
    await page.goto(`/app/tracking?tab=funnel&sessionId=${SESSION}`);
    const drawer = page.getByTestId("session-drawer");
    await expect(drawer.getByTestId("session-hero")).toContainText(SESSION);
    await expect(drawer).toContainText("Where it came from");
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
  await expect(page.getByTestId("tracking-screen")).toBeVisible();
});

test("Tracking comes right after Ads in the menu", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/tracking");
  await openWorkspaceNavigation(page);
  await expect(page.getByRole("navigation", { name: "Application navigation" }).locator("a.mx-nav-item")).toHaveText(["Home", "Advisor", "Brain", "Ads", "Business", "Finance", "Tracking", "Orders", "Reports", "Connections", "Settings"]);
});
