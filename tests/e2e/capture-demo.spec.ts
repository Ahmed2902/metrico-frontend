import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { testStore } from "./helpers/mock-api";

/* Not a test: captures the real app's demo mode for the landing page. It only runs for `npm run capture:demo` (CAPTURE_DEMO=1),
   which then turns the PNGs into the optimised WebP files in public/demo. The app is shown as it is, on the Bosta demo store, with sample data. */
const OUT = process.env.CAPTURE_OUT ?? "tmp/demo-capture";
type Page = import("@playwright/test").Page;
const title = (name: string) => (p: Page) => p.getByRole("heading", { level: 1, name });
const SCREENS: { id: string; path: string; ready: (p: Page) => import("@playwright/test").Locator }[] = [
  { id: "home", path: "/app", ready: title("Home") },
  { id: "money", path: "/app/finance", ready: (p) => p.getByText("Net margin").first() },
  { id: "ads", path: "/app/ads", ready: title("Ads") },
  { id: "stock", path: "/app/business?tab=products", ready: (p) => p.getByText("Top products").first() },
  { id: "delivery", path: "/app/orders?tab=delivery", ready: (p) => p.getByText("Where shipped orders end up").first() },
  { id: "visitors", path: "/app/tracking?tab=funnel&days=30", ready: (p) => p.getByTestId("device-breakdown") },
];
/** The demo store sells in Egyptian pounds, so the store it is shown in does too: one currency in every picture. The features a store has are on, so the menus are the real ones. */
const store = {
  "GET /v1/stores": { json: { stores: [{ ...testStore, currencyCode: "EGP", ianaTimezone: "Africa/Cairo" }] } },
  [`GET /v1/stores/${testStore.id}/feature-flags`]: { json: { flags: { "profit-and-loss": true, "who-owes-what": true, expenses: true, "month-closing": true, "vat-report": true, "courier-profit": true, "cash-forecast": false } } },
};

/** The test store has a test name; the pictures show a plain sample store, without developer badges or motion. */
async function tidy(page: Page) {
  await page.addStyleTag({ content: "nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; } *, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }" });
  // The test store has a test name and an old sync date; the demo shows a plain sample store.
  await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeValue?.includes("Metrico Test Store")) node.nodeValue = node.nodeValue.replace("Metrico Test Store", "Sample store");
      if (node.nodeValue?.includes("Shopify synced")) node.nodeValue = "Shopify synced 2 hours ago";
      if (/^Synced [A-Z]/.test(node.nodeValue ?? "")) node.nodeValue = "Synced 2 hours ago";
    }
  });
}

test.skip(!process.env.CAPTURE_DEMO, "run with npm run capture:demo");

for (const [kind, viewport] of [["desktop", { width: 1280, height: 800 }], ["mobile", { width: 390, height: 844 }]] as const) {
  test(`capture the demo screens (${kind})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion: "reduce", isMobile: kind === "mobile", hasTouch: kind === "mobile" });
    // The app's own light theme, to match the landing page.
    await context.addInitScript(() => window.localStorage.setItem("stride-workspace-theme-v2", "light"));
    const page = await context.newPage();
    mkdirSync(OUT, { recursive: true });
    await setupApproved(page, store);
    for (const screen of SCREENS) {
      // Home is the hero picture; it is taken a little wider, so its header has room.
      if (kind === "desktop") await page.setViewportSize(screen.id === "home" ? { width: 1440, height: 900 } : viewport);
      await page.goto(screen.path);
      await expect(screen.ready(page).first()).toBeVisible({ timeout: 30_000 });
      await page.getByLabel("Data shown").selectOption("bosta").catch(() => undefined);
      await tidy(page);
      await screen.ready(page).first().waitFor();
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/${screen.id}-${kind}.png` });
    }
    await context.close();
  });
}

/* The close-ups in the highlight tiles: one card of the app each, cut out as it is. */
const CARDS = [
  { id: "card-delivery", path: "/app/orders?tab=delivery", title: "Where shipped orders end up", theme: "light" },
  { id: "card-profit", path: "/app", title: "Net profit", and: "Previous period", theme: "light" },
  { id: "card-products", path: "/app/business?tab=products", title: "Top products", height: 760, theme: "light" },
  { id: "card-ads", path: "/app/ads", title: "Ad spend and ROAS", theme: "dark" },
  // As it is on a phone, where it is tall enough to read in a tile.
  { id: "card-next", path: "/app", title: "Do this first", width: 390, theme: "dark" },
] as { id: string; path: string; title: string; and?: string; /** The most of it that is wanted, in pixels of the picture. */ height?: number; /** The window it is taken in. */ width?: number; theme: string }[];

test("capture the cards", async ({ browser }) => {
  test.setTimeout(120_000);
  for (const card of CARDS) {
    const context = await browser.newContext({ viewport: { width: card.width ?? 1440, height: 2400 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
    await context.addInitScript((theme) => window.localStorage.setItem("stride-workspace-theme-v2", theme), card.theme);
    const page = await context.newPage();
    await setupApproved(page, store);
    await page.goto(card.path);
    await page.getByLabel("Data shown").selectOption("bosta");
    const box = page.locator("section, article, .mx-card").filter({ has: page.getByText(card.title, { exact: true }) }).filter({ hasText: card.and ?? card.title }).last();
    await box.waitFor({ timeout: 30_000 });
    await tidy(page);
    await page.waitForTimeout(900);
    const at = (await box.boundingBox())!;
    await page.screenshot({ path: `${OUT}/${card.id}.png`, clip: { ...at, height: Math.min(at.height, (card.height ?? Infinity) / 2) } });
    await context.close();
  }
});
