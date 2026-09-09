import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

function px(value: string) {
  return Number.parseFloat(value.replace("px", ""));
}

test("workspace shell keeps navigation, controls and page typography readable", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": {
      status: 503,
      json: { message: "Analytics read model unavailable", code: "ANALYTICS_UNAVAILABLE" },
    },
  });

  await page.goto("/app/overview");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();

  const navLink = page.locator(".sidebar-nav a").first();
  const navIcon = navLink.locator("svg");
  const syncButton = page.getByRole("button", { name: "Sync data" });
  const pageTitle = page.getByRole("heading", { name: "Overview" });

  const metrics = await Promise.all([
    navLink.evaluate((element) => {
      const style = getComputedStyle(element);
      return { fontSize: style.fontSize, minHeight: style.minHeight };
    }),
    navIcon.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    }),
    syncButton.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { height: rect.height, fontSize: getComputedStyle(element).fontSize };
    }),
    pageTitle.evaluate((element) => getComputedStyle(element).fontSize),
  ]);

  expect(px(metrics[0].fontSize)).toBeGreaterThanOrEqual(13);
  expect(px(metrics[0].minHeight)).toBeGreaterThanOrEqual(40);
  expect(metrics[1].width).toBeGreaterThanOrEqual(19);
  expect(metrics[1].height).toBeGreaterThanOrEqual(19);
  expect(metrics[2].height).toBeGreaterThanOrEqual(36);
  expect(px(metrics[2].fontSize)).toBeGreaterThanOrEqual(12);
  expect(px(metrics[3])).toBeGreaterThanOrEqual(28);
});

test("shared tables, badges and inputs cannot collapse back to micro UI", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": {
      status: 503,
      json: { message: "Analytics read model unavailable", code: "ANALYTICS_UNAVAILABLE" },
    },
  });
  await page.goto("/app/overview");

  await page.locator(".app-content").evaluate((root) => {
    const fixture = document.createElement("div");
    fixture.setAttribute("data-readability-fixture", "true");
    fixture.innerHTML = `
      <table class="premium-table"><thead><tr><th>Metric</th></tr></thead><tbody><tr><td>Value</td></tr></tbody></table>
      <span class="status-badge">ACTIVE</span>
      <button class="secondary-button">Action</button>
      <input aria-label="Readability input" value="Readable" />
    `;
    root.appendChild(fixture);
  });

  const thFont = await page.locator("[data-readability-fixture] th").evaluate((el) => getComputedStyle(el).fontSize);
  const tdFont = await page.locator("[data-readability-fixture] td").evaluate((el) => getComputedStyle(el).fontSize);
  const badgeFont = await page.locator("[data-readability-fixture] .status-badge").evaluate((el) => getComputedStyle(el).fontSize);
  const buttonHeight = await page.locator("[data-readability-fixture] button").evaluate((el) => el.getBoundingClientRect().height);
  const input = page.getByLabel("Readability input");
  const inputMetrics = await input.evaluate((el) => ({ height: el.getBoundingClientRect().height, fontSize: getComputedStyle(el).fontSize }));

  expect(px(thFont)).toBeGreaterThanOrEqual(11);
  expect(px(tdFont)).toBeGreaterThanOrEqual(13);
  expect(px(badgeFont)).toBeGreaterThanOrEqual(10);
  expect(buttonHeight).toBeGreaterThanOrEqual(38);
  expect(inputMetrics.height).toBeGreaterThanOrEqual(38);
  expect(px(inputMetrics.fontSize)).toBeGreaterThanOrEqual(13);
});

test("readability pass does not leave a fixed desktop sidebar on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": {
      status: 503,
      json: { message: "Analytics read model unavailable", code: "ANALYTICS_UNAVAILABLE" },
    },
  });

  await page.goto("/app/overview");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();

  const sidebar = page.locator(".app-sidebar");
  const shell = page.locator(".app-shell");
  const sidebarMetrics = await sidebar.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { width: rect.width, position: getComputedStyle(element).position };
  });
  const shellDisplay = await shell.evaluate((element) => getComputedStyle(element).display);

  expect(sidebarMetrics.width).toBeGreaterThanOrEqual(380);
  expect(sidebarMetrics.width).toBeLessThanOrEqual(390);
  expect(sidebarMetrics.position).toBe("relative");
  expect(shellDisplay).toBe("block");
});
