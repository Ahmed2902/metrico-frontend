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
  "/app/behavior/journeys": "/app/behavior/sessions",
};

const expectedThemeTokens = {
  light: {
    text3: "#616872",
    text4: "#687079",
    accent: "#355cde",
    commerce: "#355cde",
    paid: "#6d5bd0",
    profit: "#087955",
    info: "#355cde",
    warning: "#a85f00",
    danger: "#b42336",
    v2Green: "#087955",
    v2Blue: "#355cde",
    v2Amber: "#a85f00",
    v2Red: "#b42336",
  },
  dark: {
    text3: "#c2c2c9",
    text4: "#b1b1bb",
    accent: "#91a8ff",
    commerce: "#91a8ff",
    paid: "#b9adff",
    profit: "#74d6aa",
    info: "#91a8ff",
    warning: "#f2bf69",
    danger: "#ff9aa7",
    v2Green: "#74d6aa",
    v2Blue: "#91a8ff",
    v2Amber: "#f2bf69",
    v2Red: "#ff9aa7",
  },
} as const;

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
  test(`${route} keeps the Frontend V2 theme and responsive recovery layout`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await installSignedInApiMock(page, {
      "GET /v1/stores": { json: { stores: [{ ...testStore, pixelInstallation: { status: "ACTIVE" } }] } },
    });
    await page.route("**/v1/stores/store_test_1/**", async (request) => {
      if (new URL(request.request().url()).pathname.endsWith("/billing")) return request.fallback();
      await request.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ message: "Temporarily unavailable. Please retry.", code: "TEST_UNAVAILABLE" }) });
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
    const navigation = await page.goto(route);

    const redirectTarget = redirectedRoutes[route];
    if (redirectTarget) {
      await expect(page).toHaveURL(new RegExp(`${redirectTarget.replaceAll("/", "\\/")}(?:\\?.*)?$`), { timeout: 10_000 });
    }

    if (route === "/app/ads/tiktok" && !launchFeatures.tiktok) {
      expect(navigation?.status()).toBe(404);
      await expect(page.locator(".app-content").getByRole("heading", { name: "This workspace view isn’t available." })).toBeVisible();
      await expect(page.getByRole("link", { name: "Return to overview" })).toHaveAttribute("href", "/app/overview");
      await expect(page.getByRole("navigation", { name: "Primary navigation", exact: true })).toHaveCount(0);
      return;
    }
    await expect(page.locator(".app-content")).toBeVisible();
    await expect(page.locator(".app-content h1, .app-content .state-panel > strong").first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Metrico could not render this workspace view.")).toHaveCount(0);

    for (const theme of ["light", "dark"] as const) {
      if (await page.locator("html").getAttribute("data-stride-theme") !== theme) {
        await page.getByRole("button", { name: `Switch to ${theme} mode` }).click();
      }
      await expect(page.locator("html")).toHaveAttribute("data-stride-theme", theme);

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
      expect(tokens, `${route} / ${theme} Frontend V2 semantic tokens`).toEqual(expectedThemeTokens[theme]);

      const surfaces = page.locator(".app-content .state-panel, .app-content .surface-card, .app-content .v1-data-surface");
      // Read one DOM snapshot; asynchronous recovery can replace a loading panel.
      const appearances = await surfaces.evaluateAll(elements => elements.map(element => {
          const style = getComputedStyle(element);
          const canvas = document.createElement("canvas");
          canvas.width = 1; canvas.height = 1;
          const context = canvas.getContext("2d")!;
          context.fillStyle = getComputedStyle(element.closest(".stride-workspace")!).backgroundColor;
          context.fillRect(0, 0, 1, 1);
          context.fillStyle = style.backgroundColor; context.fillRect(0, 0, 1, 1);
          const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data;
          return { brightness: (r + g + b) / 3, alpha, foreground: style.color, background: style.backgroundColor };
      }));
      for (const appearance of appearances) {
        expect(appearance.alpha).toBe(255);
        expect(appearance.foreground).not.toBe(appearance.background);
        // Error/warning panels keep semantic tint; all surfaces still follow the selected theme.
        if (theme === "light") expect(appearance.brightness).toBeGreaterThan(200);
        else expect(appearance.brightness).toBeLessThan(80);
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
