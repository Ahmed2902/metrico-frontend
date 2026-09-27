import { readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";
import { launchFeatures } from "../../src/shared/config/features";

const redirectedRoutes: Record<string, string> = {
  "/app": "/app/overview",
  "/app/ads/meta": "/app/ads",
  "/app/ads/mappings": "/app/mappings",
  "/app/recommendations": "/app/intelligence",
};

const expectedThemeTokens = {
  light: {
    text3: "#5f6972",
    text4: "#626c75",
    accent: "#217a50",
    commerce: "#217a50",
    paid: "#735bc1",
    profit: "#1d744a",
    info: "#08739a",
    warning: "#8a5a12",
    danger: "#a83f3f",
    v2Green: "#217a50",
    v2Blue: "#08739a",
    v2Amber: "#8a5a12",
    v2Red: "#a83f3f",
  },
  dark: {
    text3: "#8f989f",
    text4: "#8f989f",
    accent: "#72d496",
    commerce: "#72d496",
    paid: "#aa94df",
    profit: "#7bdd9e",
    info: "#39b8e5",
    warning: "#e3b86d",
    danger: "#e58f8f",
    v2Green: "#72d496",
    v2Blue: "#39b8e5",
    v2Amber: "#e3b86d",
    v2Red: "#e58f8f",
  },
} as const;

// Discover routes so future list and detail pages inherit this coverage automatically.
function appRoutes(directory: string, route = "/app"): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      const segment = entry.name.startsWith("[") ? "theme-check" : entry.name;
      return appRoutes(path.join(directory, entry.name), `${route}/${segment}`);
    }
    return entry.name === "page.tsx" ? [route] : [];
  });
}

for (const route of appRoutes(path.join(process.cwd(), "src/app/app"))) {
  test(`${route} keeps the shared theme and responsive recovery layout`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await installSignedInApiMock(page, {
      "GET /v1/stores": { json: { stores: [{ ...testStore, pixelInstallation: { status: "ACTIVE" } }] } },
    });
    // Exercise retry/empty surfaces consistently without relying on live merchant data.
    await page.route("**/v1/stores/store_test_1/**", async (request) => {
      if (new URL(request.request().url()).pathname.endsWith("/billing")) return request.fallback();
      await request.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ message: "Temporarily unavailable. Please retry.", code: "TEST_UNAVAILABLE" }) });
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(route);

    const redirectTarget = redirectedRoutes[route];
    if (redirectTarget) {
      await expect(page).toHaveURL(new RegExp(`${redirectTarget.replaceAll("/", "\\/")}(?:\\?.*)?$`));
    }

    if (route === "/app/ads/tiktok" && !launchFeatures.tiktok) {
      await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
      return;
    }
    await expect(page.locator(".app-content")).toBeVisible();
    await expect(page.locator(".app-content h1, .app-content .state-panel > strong").first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Stride could not render this workspace view.")).toHaveCount(0);

    for (const theme of ["light", "dark"] as const) {
      if (await page.locator("html").getAttribute("data-stride-theme") !== theme) {
        await page.getByRole("button", { name: `Switch to ${theme} mode` }).click();
      }
      await expect(page.locator("html")).toHaveAttribute("data-stride-theme", theme);

      // Verify the final shared accessibility/semantic tokens are actually inherited on every route,
      // not merely declared in a stylesheet that can be lost to route-local chunk ordering.
      const tokens = await page.locator(".stride-workspace").evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          text3: style.getPropertyValue("--v3-text-3").trim().toLowerCase(),
          text4: style.getPropertyValue("--v3-text-4").trim().toLowerCase(),
          accent: style.getPropertyValue("--v3-accent").trim().toLowerCase(),
          commerce: style.getPropertyValue("--v3-commerce").trim().toLowerCase(),
          paid: style.getPropertyValue("--v3-paid").trim().toLowerCase(),
          profit: style.getPropertyValue("--v3-profit").trim().toLowerCase(),
          info: style.getPropertyValue("--v3-info").trim().toLowerCase(),
          warning: style.getPropertyValue("--v3-warning").trim().toLowerCase(),
          danger: style.getPropertyValue("--v3-danger").trim().toLowerCase(),
          v2Green: style.getPropertyValue("--v2-green").trim().toLowerCase(),
          v2Blue: style.getPropertyValue("--v2-blue").trim().toLowerCase(),
          v2Amber: style.getPropertyValue("--v2-amber").trim().toLowerCase(),
          v2Red: style.getPropertyValue("--v2-red").trim().toLowerCase(),
        };
      });
      expect(tokens, `${route} / ${theme} shared accessibility tokens`).toEqual(expectedThemeTokens[theme]);

      const surfaces = page.locator(".app-content .state-panel, .app-content .surface-card, .app-content .v1-data-surface");
      for (const surface of await surfaces.all()) {
        await expect(surface).toHaveCSS("background-color", theme === "dark" ? "rgb(36, 37, 34)" : "rgb(255, 255, 255)");
      }
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        const overflow = await page.evaluate(() => ({ width: window.innerWidth, content: document.documentElement.scrollWidth }));
        expect(overflow.content, `${route} / ${theme} / ${width}px`).toBeLessThanOrEqual(overflow.width + 1);
        await expect(page.getByRole("button", { name: `Switch to ${theme === "dark" ? "light" : "dark"} mode` })).toBeVisible();
      }
    }
    await page.screenshot({ path: testInfo.outputPath("dark-mobile.png") });
    expect(errors).toEqual([]);
  });
}
