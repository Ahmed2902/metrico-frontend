import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { ids } from "./helpers/marketing-fixture";
test.setTimeout(60000);
const screens = [
  ["/app/overview/classic", "Your store at a glance"],
  ["/app/products/classic", "Products"],
  ["/app/products/classic/inventory", "Inventory"],
  ["/app/orders/classic", "Orders"],
  ["/app/reports/classic", "Commerce reporting"],
  ["/app/tracking/classic/sessions", "Sessions"],
  ["/app/tracking/classic/attribution", "Where purchases come from"],
  ["/app/ads/classic/campaigns", "Campaigns"],
  ["/app/ads/classic/ads", "Ads & destinations"],
  ["/app/products/classic/product_1", "Classic Black Hoodie"],
  ["/app/orders/classic/order-1", "#1048"],
  ["/app/tracking/classic/sessions/session-1", "Visit on"],
  [`/app/ads/ads/${ids.ad}`, "Weekend ride"],
  ["/app/integrations", "Connections"],
  ["/app/settings", "Settings & billing"],
  ["/app/integrations?tab=ai", "Connections"],
  ["/app/testing", "Test your setup"],
];
for (const [path, title] of screens)
  test(`approved screen ${path} renders without overflow or runtime errors`, async ({
    page,
  }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await setupApproved(page);
    await page.goto(path!);
    await expect(
      page.getByRole("heading", { level: 1, name: new RegExp(title!) }),
    ).toBeVisible();
    await expect(page.locator("main details")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 2,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`approved-${path!.replace(/[^A-Za-z0-9]+/g, "-")}.png`),
      fullPage: true,
      animations: "disabled",
    });
  });
