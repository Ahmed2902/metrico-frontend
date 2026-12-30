import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { startLive } from "./helpers/live";
import { ids } from "./helpers/marketing-fixture";
test.setTimeout(60000);
const screens = [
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
    // An ad's page is the real store's own.
    if (path!.startsWith("/app/ads/")) await startLive(page);
    await setupApproved(page);
    await page.goto(path!);
    await expect(
      page.getByRole("heading", { level: 1, name: new RegExp(title!) }),
    ).toBeVisible();
    // Nothing is folded away, except the setup steps of a connection card, which are the same ones as on real data.
    await expect(page.locator("main details:not(.mx-step > details)")).toHaveCount(0);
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
