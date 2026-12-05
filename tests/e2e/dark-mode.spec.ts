import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* Dark mode must not mix light and dark surfaces: the canvas, the top bar and the cards are dark, and text on each has
   enough contrast. Run for every area, since they share the same shell and tokens. */
const AREAS = ["/app/overview", "/app/advisor", "/app/ads", "/app/tracking", "/app/products", "/app/customers", "/app/money", "/app/orders", "/app/reports", "/app/integrations", "/app/settings?tab=costs"];

test("dark mode keeps every area readable: dark canvas, top bar and cards with contrasting text", async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => { try { window.localStorage.setItem("stride-workspace-theme-v2", "dark"); } catch { /* ignore */ } });
  await setupApproved(page, {});
  for (const path of AREAS) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-stride-theme", "dark");
    await page.waitForTimeout(700);
    const report = await page.evaluate(() => {
      const parse = (c: string) => { const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 1]; return { r: m[0]!, g: m[1]!, b: m[2]!, a: m[3] ?? 1 }; };
      const lum = ({ r, g, b }: { r: number; g: number; b: number }) => { const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const bgOf = (el: Element | null) => { let e: Element | null = el; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0.5) return c; e = e.parentElement; } return { r: 255, g: 255, b: 255, a: 1 }; };
      const out: Record<string, number> = {};
      const content = document.querySelector(".app-content");
      out.canvas = lum(bgOf(content));
      const top = document.querySelector(".app-topbar, .stride-v2-topbar");
      const topBg = lum(bgOf(top));
      out.topBar = topBg;
      const topText = top?.querySelector("button, strong, span, a");
      out.topContrast = topText ? ratio(topBg, lum(parse(getComputedStyle(topText).color))) : 21;
      const card = document.querySelector(".mx-card, .mx-kpi, .mx-report-card");
      out.card = card ? lum(bgOf(card)) : 0;
      const h1 = document.querySelector("h1");
      out.h1Contrast = h1 ? ratio(lum(bgOf(h1)), lum(parse(getComputedStyle(h1).color))) : 21;
      return out;
    });
    expect(report.canvas, `${path}: page canvas is dark`).toBeLessThan(0.1);
    expect(report.topBar, `${path}: top bar is dark`).toBeLessThan(0.1);
    expect(report.topContrast, `${path}: top bar text is readable`).toBeGreaterThan(4.5);
    expect(report.card, `${path}: cards are dark`).toBeLessThan(0.1);
    expect(report.h1Contrast, `${path}: heading is readable`).toBeGreaterThan(7);
  }
});
