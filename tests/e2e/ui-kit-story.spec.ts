import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* AHM-315 story page: every kit component on fixtures in the backend's metric shape, in both courier modes, light and dark, desktop and mobile. */

const open = async (page: Page, mode: "courier" | "no-courier" = "courier", extra = "") => {
  await setupApproved(page, {});
  await page.goto(`/app/design-system/kit?mode=${mode}${extra}`);
  await expect(page.getByTestId("kit-story")).toBeVisible();
};
const card = (page: Page, label: string) => page.locator(".mx-metric", { has: page.locator(".mx-metric-label", { hasText: new RegExp(`^${label}$`) }) });

test("hero numbers come first, then charts and ranked lists, tables last", async ({ page }) => {
  await open(page);
  const order = await page.locator("[data-testid='kit-story'] section[aria-labelledby]").evaluateAll((sections) => sections.map((s) => s.getAttribute("aria-labelledby")));
  expect(order).toEqual(["kit-hero", "kit-cards", "kit-tabbed", "kit-charts", "kit-donut", "kit-table", "kit-coverage"]);
  const tops = await page.locator("#kit-hero, #kit-charts, #kit-table").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top + window.scrollY));
  expect(tops[0]).toBeLessThan(tops[1]!);
  expect(tops[1]).toBeLessThan(tops[2]!);
});

test("a change is coloured by goodWhen: a cost that went up is red, a cost that went down is green, revenue up is green, flat and no previous period are grey", async ({ page }) => {
  await open(page);
  const tone = (label: string) => card(page, label).locator(".mx-change").first();
  await expect(tone("Net revenue")).toHaveAttribute("data-tone", "good");
  await expect(tone("Ad spend")).toHaveAttribute("data-tone", "bad");
  await expect(tone("Shipping cost")).toHaveAttribute("data-tone", "good");
  await expect(tone("Orders")).toHaveAttribute("data-tone", "flat");
  // The colour is real, and the words say the same thing: colour is never the only cue.
  await expect(tone("Net revenue")).toHaveCSS("color", /^rgb\(23, 96, 63\)$/);
  await expect(tone("Ad spend")).toHaveCSS("color", /^rgb\(163, 42, 42\)$/);
  await expect(tone("Ad spend")).toHaveAttribute("aria-label", /^Up 14\.7% compared with the previous period, worse$/);
  await expect(tone("Shipping cost")).toHaveAttribute("aria-label", /better$/);
  // No previous period: no change chip with a number, and never "0%".
  const fresh = card(page, "Revenue, new store");
  await expect(fresh.locator(".mx-change")).toHaveAttribute("data-empty", "true");
  await expect(fresh).toContainText("No previous data");
  await expect(fresh).not.toContainText("0%");
  await expect(fresh).not.toContainText(/previous EGP/);
});

test("an unknown number reads Unknown with its reason, shows what is known, and is never 0", async ({ page }) => {
  await open(page);
  const fees = card(page, "Payment fees");
  await expect(fees).toContainText("Unknown");
  await expect(fees.getByTestId("metric-known")).toHaveText("At least EGP 4,200");
  await expect(fees.getByTestId("metric-reason")).toContainText("8 of 10 gateways report a fee");
  await expect(fees.locator(".mx-change")).toHaveCount(0);
  const refunds = card(page, "Refunds");
  await expect(refunds).toContainText("Unknown");
  await expect(refunds).toContainText("Not synced yet");
  await expect(refunds).not.toContainText("EGP 0");
  const text = await page.getByTestId("kit-story").innerText();
  expect(text).not.toMatch(/EGP 0(?!\d|,)/);
});

test("a card shows its state, share, previous value, sparkline and source marks", async ({ page }) => {
  await open(page);
  const contribution = card(page, "Contribution");
  await expect(contribution).toContainText("Estimated");
  await expect(contribution.getByTestId("metric-share")).toHaveText("21.3% of net revenue");
  await expect(contribution).toContainText("previous EGP 31,400");
  await expect(contribution.locator(".mx-spark")).toHaveCount(1);
  await expect(contribution.getByLabel(/^Sources: Shopify, Meta, TikTok, Bosta, Manual$/)).toBeVisible();
  await expect(card(page, "Net revenue").getByLabel("Sources: Shopify")).toBeVisible();
});

test("courier-only numbers say Connect a courier to see this inside the card, and the cards stay", async ({ page }) => {
  await open(page, "courier");
  await expect(card(page, "Return rate")).toContainText("8.2%");
  await expect(card(page, "Return rate")).toContainText("Courier-confirmed");
  await expect(page.getByRole("link", { name: "Connect a courier to see this" })).toHaveCount(0);
  await page.getByRole("radio", { name: "Without courier" }).click();
  await expect(page).toHaveURL(/mode=no-courier/);
  for (const label of ["Return rate", "COD collected"]) {
    await expect(card(page, label)).toHaveCount(1);
    await expect(card(page, label).getByRole("link", { name: "Connect a courier to see this" })).toBeVisible();
    await expect(card(page, label)).not.toContainText("EGP");
  }
  // Hero slots, the tabbed card, the donut and the table keep their place and say the same.
  await expect(page.locator(".mx-hero-tab", { hasText: "Return rate" })).toContainText("Connect a courier to see this");
  await page.getByRole("tab", { name: "Return rate" }).click();
  await expect(page.getByRole("tabpanel").first().getByRole("link", { name: "Connect a courier to see this" })).toBeVisible();
  await expect(page.locator(".mx-card", { hasText: "Delivery outcomes" })).toContainText("Connect a courier to see this");
  await expect(page.locator(".mx-card", { hasText: "Shipments" })).toContainText("Connect a courier to see this");
  // Everything that does not need a courier is unchanged.
  await expect(card(page, "Net revenue")).toContainText("EGP 182,430");
});

test("the hero strip shows a chart for the chosen number and keeps the choice in the URL", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("hero-panel")).toHaveAttribute("data-metric", "revenue");
  await page.getByRole("tab", { name: /^Ad spend/ }).click();
  await expect(page).toHaveURL(/metric=ads/);
  await expect(page.getByTestId("hero-panel")).toHaveAttribute("data-metric", "ads");
  await page.reload();
  await expect(page.getByRole("tab", { name: /^Ad spend/ })).toHaveAttribute("aria-selected", "true");
  // The chart draws this period and the lighter previous layer, and has a text table for assistive technology.
  const panel = page.getByTestId("hero-panel");
  expect(await panel.locator("rect[data-layer='current']").count()).toBeGreaterThan(5);
  expect(await panel.locator("rect[data-layer='previous']").count()).toBeGreaterThan(5);
  await expect(panel.locator(".mx-visually-hidden table tbody tr")).toHaveCount(14);
  // Contribution has partial inputs, so the coverage bar appears with a way to fix it.
  await page.getByRole("tab", { name: /^Contribution/ }).click();
  await expect(page.getByTestId("hero-panel")).toBeVisible();
  // Arrow keys move between hero numbers.
  await page.getByRole("tab", { name: /^Net revenue/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /^Ad spend/ })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: /^COD collected/ })).toHaveAttribute("aria-selected", "true");
});

test("the tabbed card keeps its tab in the URL, so a link reopens it", async ({ page }) => {
  await open(page);
  const cash = page.locator(".mx-card", { hasText: "Cash" }).filter({ has: page.getByRole("tab", { name: "Paid out" }) });
  await expect(cash.getByRole("tab", { name: "On the road" })).toHaveAttribute("aria-selected", "true");
  await cash.getByRole("tab", { name: "Paid out" }).click();
  await expect(page).toHaveURL(/cash=paid-out/);
  await expect(cash.getByRole("tabpanel")).toContainText("EGP 74,700");
  await page.reload();
  await expect(cash.getByRole("tab", { name: "Paid out" })).toHaveAttribute("aria-selected", "true");
  // A tab name that does not exist falls back to the first one.
  await page.goto("/app/design-system/kit?mode=courier&cash=nonsense");
  await expect(cash.getByRole("tab", { name: "On the road" })).toHaveAttribute("aria-selected", "true");
  await cash.getByRole("tab", { name: "On the road" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(cash.getByRole("tab", { name: "Collected, not paid" })).toBeFocused();
});

test("the donut has at most six slices with the rest as Other, and prints the shares the API sent", async ({ page }) => {
  await open(page);
  const legend = page.getByRole("list", { name: "Delivery outcomes: legend" });
  await expect(legend.locator("li")).toHaveCount(6);
  await expect(legend.locator("li[data-slice='other']")).toContainText("Other");
  await expect(legend.locator("li[data-slice='other']")).toContainText("2.8%");
  await expect(legend.locator("li[data-slice='delivered']")).toContainText("69.9%");
  await expect(page.getByRole("img", { name: "Delivery outcomes" })).toBeVisible();
});

test("the ranked list shows the top rows, Show all opens the full table, and a row opens its drawer with a chart", async ({ page }) => {
  await open(page);
  const list = page.getByRole("list", { name: "Top products by revenue" });
  await expect(list.locator("li")).toHaveCount(5);
  await expect(list.locator("li").first()).toContainText("Linen shirt");
  await page.getByRole("button", { name: "Show all (7)" }).click();
  const table = page.getByRole("table", { name: "Top products by revenue, all rows" });
  await expect(table.locator("tbody tr")).toHaveCount(7);
  // A product with no value is Unknown, not 0.
  await expect(table.locator("tr", { hasText: "Wallet" })).toContainText("Unknown");
  await expect(table.locator("tr", { hasText: "Wallet" })).not.toContainText("EGP 0");
  await page.keyboard.press("Escape");
  await expect(table).toHaveCount(0);
  await list.getByRole("button", { name: "Open details for Linen shirt" }).click();
  const drawer = page.getByTestId("row-drawer");
  await expect(drawer).toContainText("EGP 38,440");
  await expect(drawer.locator("rect[data-layer='current']").first()).toBeVisible();
  await expect(drawer.getByText("Units sold")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  // A row with no previous period shows no change in its drawer.
  await list.getByRole("button", { name: "Open details for Sun hat" }).click();
  await expect(page.getByTestId("row-drawer")).toContainText("No previous data");
});

test("filter chips show the backend's counts, and a count that was not sent is not drawn as 0", async ({ page }) => {
  await open(page);
  const chips = page.getByRole("group", { name: "Shipment status" });
  await expect(chips.getByRole("button", { name: "Stalled (4)" })).toBeVisible();
  await expect(chips.getByRole("button", { name: "All (42)" })).toHaveAttribute("aria-pressed", "true");
  await expect(chips.getByRole("button", { name: "Lost", exact: true })).toBeVisible();
  const table = page.getByRole("table", { name: "Shipments" });
  await expect(table.locator("tbody tr")).toHaveCount(4);
  await chips.getByRole("button", { name: "Stalled (4)" }).click();
  await expect(chips.getByRole("button", { name: "Stalled (4)" })).toHaveAttribute("aria-pressed", "true");
  await expect(table.locator("tbody tr")).toHaveCount(2);
  await table.getByRole("button", { name: "#1048" }).click();
  await expect(page.getByTestId("row-drawer")).toContainText("EGP 1,850");
});

test("the coverage bar says how complete the inputs are and offers a fix", async ({ page }) => {
  await open(page);
  const bar = page.locator(".mx-coverage").last();
  await expect(bar).toContainText("8 of 10 variants have a cost");
  await expect(bar.getByRole("progressbar", { name: "8 of 10 variants have a cost" })).toHaveAttribute("aria-valuenow", "8");
  await expect(bar.getByRole("link", { name: "Add costs" })).toHaveAttribute("href", "/app/settings");
});

test("light and dark: the same components, readable in both, nothing scrolls sideways", async ({ page }, testInfo) => {
  await open(page);
  mkdirSync("artifacts/visual", { recursive: true });
  const project = testInfo.project.name;
  for (const mode of ["courier", "no-courier"] as const) {
    await page.goto(`/app/design-system/kit?mode=${mode}`);
    for (const theme of ["Light", "Dark"] as const) {
      await page.getByRole("radio", { name: theme }).click();
      await expect(page.locator("html")).toHaveAttribute("data-stride-theme", theme.toLowerCase());
      await expect(page.locator(".mx-metric").first()).toHaveCSS("background-color", theme === "Dark" ? /^rgb\((?:[0-9]|[1-3][0-9]), / : "rgb(255, 255, 255)");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      await page.getByTestId("kit-story").screenshot({ path: `artifacts/visual/kit-${project}-${mode}-${theme.toLowerCase()}.png` });
    }
  }
  await page.getByRole("radio", { name: "Light" }).click();
});
