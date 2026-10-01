import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

test("shared quick-view drawer primitives stay fixed and visible", async ({ page }) => {
  await installSignedInApiMock(page);
  await page.goto("/app/settings");

  await page.locator(".stride-workspace").evaluate((workspace) => {
    const backdrop = document.createElement("button");
    backdrop.className = "stride-detail-drawer-backdrop";
    backdrop.setAttribute("aria-label", "Close test drawer");

    const drawer = document.createElement("aside");
    drawer.className = "stride-detail-drawer";
    drawer.innerHTML = `
      <header class="stride-detail-drawer-header">
        <div><span class="drawer-eyebrow">Shared primitive</span><h2>Drawer title</h2><p>Drawer description</p></div>
        <button class="drawer-close-button" type="button">×</button>
      </header>
      <div class="stride-detail-drawer-body">Body</div>
    `;

    workspace.append(backdrop, drawer);
  });

  const backdrop = page.locator(".stride-detail-drawer-backdrop");
  const drawer = page.locator(".stride-detail-drawer");
  await expect(backdrop).toBeVisible();
  await expect(drawer).toBeVisible();

  expect(await backdrop.evaluate((element) => getComputedStyle(element).position)).toBe("fixed");
  expect(await drawer.evaluate((element) => getComputedStyle(element).position)).toBe("fixed");
  expect(Number(await drawer.evaluate((element) => getComputedStyle(element).zIndex))).toBeGreaterThan(
    Number(await backdrop.evaluate((element) => getComputedStyle(element).zIndex)),
  );

  const box = await drawer.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x + box!.width).toBeGreaterThanOrEqual((await page.viewportSize())!.width - 1);
  expect(box!.height).toBeGreaterThanOrEqual((await page.viewportSize())!.height - 1);
});

test("RankedBars live class contract renders tracks and truthful zero widths", async ({ page }) => {
  await installSignedInApiMock(page);
  await page.goto("/app/settings");

  await page.locator(".stride-workspace").evaluate((workspace) => {
    const ranked = document.createElement("div");
    ranked.className = "v3-ranked-bars";
    ranked.innerHTML = `
      <div class="v3-ranked-row">
        <div class="v3-ranked-copy"><span class="v3-ranked-position">1</span><div><strong>Paid item</strong><small>Meta</small></div><b>50</b></div>
        <div class="v3-ranked-track"><i class="v3-ranked-fill v3-bar-paid" style="width:50%"></i></div>
      </div>
      <div class="v3-ranked-row">
        <div class="v3-ranked-copy"><span class="v3-ranked-position">2</span><div><strong>Zero item</strong></div><b>0</b></div>
        <div class="v3-ranked-track"><i class="v3-ranked-fill v3-bar-info" style="width:0%"></i></div>
      </div>
    `;
    workspace.append(ranked);
  });

  const tracks = page.locator(".v3-ranked-track");
  const fills = page.locator(".v3-ranked-fill");
  await expect(tracks).toHaveCount(2);
  expect(await tracks.first().evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThan(0);

  const firstTrackWidth = await tracks.first().evaluate((element) => element.getBoundingClientRect().width);
  const firstFillWidth = await fills.first().evaluate((element) => element.getBoundingClientRect().width);
  expect(firstFillWidth).toBeGreaterThan(0);
  expect(firstFillWidth).toBeLessThan(firstTrackWidth);
  expect(await fills.nth(1).evaluate((element) => element.getBoundingClientRect().width)).toBe(0);
});
