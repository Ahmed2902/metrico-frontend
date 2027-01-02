import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goDemo, startLive } from "./helpers/live";
import { fullStore, thinStore } from "./helpers/recorded-live";

/* The real pages are as good as the demo: a full store shows the same cards, and a new store with little data stays readable. */
const PAGES = ["/app/overview", "/app/ads", "/app/ads?tab=creatives", "/app/ads?tab=regions", "/app/business?tab=products", "/app/business?tab=customers", "/app/business?tab=funnel", "/app/finance", "/app/finance?tab=expenses", "/app/finance?tab=profit-and-loss", "/app/tracking", "/app/tracking?tab=attribution", "/app/orders"];
/** Drawn, and not changing any more: a page read too early would pass every check below. */
const settled = async (page: Page) => {
  await expect(page.locator("main h1").first()).toBeVisible();
  let last = -1;
  await expect.poll(async () => { const now = (await page.locator("main").innerText()).length, still = now === last && now > 400; last = now; return still && (await page.locator('main [aria-busy="true"]').count()) === 0; }, { intervals: [500], timeout: 20_000 }).toBe(true);
};
const main = (page: Page) => page.locator("main");

for (const path of PAGES) {
  test(`a store with little data: ${path} says nothing is broken and never writes Unknown as a figure`, async ({ page }) => {
    await startLive(page);
    await setupApproved(page, thinStore());
    await page.goto(path);
    await settled(page);
    await expect(main(page).getByText(/Could not (load|read)|did not return|undefined|NaN/)).toHaveCount(0);
    // The word is there for assistive technology only; on screen a missing figure is a dash.
    const written = await main(page).evaluate((m) => {
      const walk = document.createTreeWalker(m, NodeFilter.SHOW_TEXT), out: string[] = [];
      for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.textContent!.trim() === "Unknown" && !n.parentElement!.closest(".mx-visually-hidden")) out.push(n.parentElement!.outerHTML);
      return out;
    });
    expect(written).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("what net profit waits for is listed with where to set it, under the graph on Home and at the top of Finance", async ({ page }) => {
  await startLive(page);
  await setupApproved(page, thinStore());
  await page.goto("/app/overview");
  const note = page.getByTestId("hero-panel").getByTestId("incomplete-note");
  await expect(note.getByRole("listitem")).toHaveText([/Product costs: missing on \d+ of 3 products in your orders\. Add product costs/, /Payment fees: not known\. Set your payment fees/, /Meta is connected, but its spend was never read\. Open Connections/]);
  // The graph is there all the same, and the box above the page is not said a second time.
  await expect(page.getByTestId("hero-panel").locator("rect[data-layer='current']").first()).toBeVisible();
  await expect(page.getByTestId("profit-gaps")).toHaveCount(0);
  {
    await page.goto("/app/finance");
    const box = page.getByTestId("profit-gaps");
    await expect(box.getByRole("listitem")).toHaveText([/2 sold units have no product cost\. Add product costs/, /2 orders have no payment fee\. Set your payment fees/, /Meta is connected, but its spend was never read\. Open Connections/]);
    await expect(box.getByRole("link", { name: "Add product costs" })).toHaveAttribute("href", "/app/finance?tab=expenses&view=settings");
  }
});

test("nothing unknown is drawn as 0, and a running total is not added up", async ({ page }) => {
  await startLive(page);
  await setupApproved(page, thinStore());
  await page.goto("/app/overview");
  await expect(page.getByTestId("month-so-far").locator(".mx-perf-headline strong")).toHaveText("USD 1,132");
  await expect(page.locator(".mx-donut-center strong").first()).toHaveText("—");
  await page.goto("/app/finance");
  await expect(page.getByTestId("money-table").locator("caption")).toHaveText("Amounts in USD");
  // Costs are missing, so profit can only be lower than what is known: never "at least".
  await expect(page.getByTestId("at-least-profit")).toHaveText(/^USD 905 with what is known$/);
});

test("connected ad channels with no campaigns say so once", async ({ page }) => {
  await startLive(page);
  await setupApproved(page, thinStore());
  await page.goto("/app/ads");
  await expect(page.getByTestId("no-campaigns")).toHaveText("Meta and TikTok are connected. They have no campaigns yet.");
  await expect(page.getByTestId("ad-manager")).toContainText("No campaigns yet");
  await expect(main(page).getByText("Not reported by this platform")).toHaveCount(0);
});

test("a full store shows the same cards on real data as in the demo", async ({ page }) => {
  test.setTimeout(120_000);
  await startLive(page);
  await setupApproved(page, fullStore());
  const titles = async (path: string) => { await page.goto(path); await settled(page); return main(page).locator("h2, h3, thead th").evaluateAll((all) => [...new Set(all.map((e) => e.textContent!.trim()))].sort()); };
  // These are about the real store itself, so the demo has none.
  const own = ["Finish setting up", "Sync health", "Who sends your purchase events"];
  const live: Record<string, string[]> = {};
  for (const path of PAGES) live[path] = await titles(path);
  await goDemo(page);
  for (const path of PAGES) expect(live[path]!.filter((t) => !own.includes(t)), path).toEqual(await titles(path));
});

for (const font of ["the font of the app", "a much wider font"]) test(`on a phone the names in Where gross sales go are not cut off in ${font}`, async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  // The words take the room they need in the font the device draws them in, which is not always ours.
  if (font === "a much wider font") await page.addInitScript(() => { const add = () => { const s = document.createElement("style"); s.textContent = ".mx-flow-svg text { font-family: monospace !important; letter-spacing: 1.5px; }"; document.documentElement.append(s); }; if (document.documentElement) add(); else document.addEventListener("readystatechange", add, { once: true }); });
  await startLive(page);
  await setupApproved(page, thinStore());
  await page.goto("/app/finance");
  const chart = page.getByTestId("gross-flow").locator("svg");
  await expect(chart.getByText("VAT collected from customers", { exact: true })).toBeVisible();
  await expect(async () => {
    const box = (await chart.boundingBox())!;
    for (const words of await chart.locator(".mx-flow-end > text").all()) { const b = (await words.boundingBox())!; expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 0.5); }
  }).toPass({ timeout: 5000 });
});

test("the demo has an order whose costs are in profit, and one that waits for its price", async ({ page }) => {
  await startLive(page);
  await setupApproved(page, fullStore());
  await page.goto("/app/finance");
  await goDemo(page);
  await page.goto("/app/finance?tab=expenses&view=order");
  const orders = page.getByRole("listitem", { name: "Purchase from Giza Trading" });
  await expect(orders).toHaveCount(2);
  await expect(orders.filter({ hasText: /Used in your profit since .+, averaged with the stock you had left\./ })).toHaveCount(1);
  const waiting = orders.filter({ hasText: "Add the price so your profit can use it." });
  await expect(waiting).toHaveCount(1);
  await expect(waiting.getByRole("button", { name: /^Edit costs/ })).toBeDisabled();
});

test("the demo has lost and damaged stock, and a packaging warning", async ({ page }) => {
  await startLive(page);
  await setupApproved(page, fullStore());
  await page.goto("/app/finance");
  await goDemo(page);
  await page.goto("/app/finance?tab=expenses");
  await expect(page.locator('[data-kind="STOCK_LOSS"]')).toHaveCount(2);
  await expect(page.getByTestId("cost-warnings")).toContainText("Check your packaging costs");
});
