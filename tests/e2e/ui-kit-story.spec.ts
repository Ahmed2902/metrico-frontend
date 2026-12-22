import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* AHM-315 story page: every kit component on fixtures in the backend's metric shape, in both courier modes, light and dark, desktop and mobile. */

/** Opens the story. Sections that start collapsed on a phone are opened, unless the test is about that. */
const open = async (page: Page, mode: "courier" | "no-courier" = "courier", extra = "", expand = true) => {
  await setupApproved(page, {});
  await page.goto(`/app/design-system/kit?mode=${mode}${extra}`);
  await expect(page.getByTestId("kit-story")).toBeVisible();
  if (expand) {
    const closed = page.locator(".mx-collapsible-title button[aria-expanded='false']");
    // On a phone the lower sections close just after the page starts: wait for that, or they would close again behind the test.
    if ((page.viewportSize()?.width ?? 1280) <= 640) await expect(closed.first()).toBeVisible();
    while ((await closed.count()) > 0) await closed.first().click();
  }
};
const card = (page: Page, label: string) => page.locator(".mx-metric", { has: page.locator(".mx-metric-label", { hasText: new RegExp(`^${label}$`) }) });

test("hero numbers come first, then charts and ranked lists, tables last", async ({ page }) => {
  await open(page);
  const titles = await page.locator("[data-testid='kit-story'] .mx-collapsible-title").allInnerTexts();
  expect(titles.map((t) => t.replace(/[−+]$/, "").trim())).toEqual(["Hero tab strip", "KPI cards", "Tabbed card", "This period against the previous period", "Donut with legend and ranked list", "Filter chips and table", "Coverage bar"]);
  const tops = await page.locator(".mx-collapsible").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top + window.scrollY));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  // Hero strip first, the shipments table (the table) after the charts and the ranked list.
  const hero = (await page.locator(".mx-hero").boundingBox())!.y;
  const chart = (await page.locator(".mx-compare-svg").nth(1).boundingBox())!.y;
  const table = (await page.getByRole("table", { name: "Shipments" }).boundingBox())!.y;
  expect(hero).toBeLessThan(chart);
  expect(chart).toBeLessThan(table);
});

test("a change is coloured by goodWhen: a cost that went up is red, a cost that went down is green, revenue up is green, flat and no previous period are grey", async ({ page }) => {
  await open(page);
  const tone = (label: string) => card(page, label).locator(".mx-change").first();
  await expect(tone("Net revenue")).toHaveAttribute("data-tone", "good");
  await expect(tone("Ad spend")).toHaveAttribute("data-tone", "bad");
  await expect(tone("Shipping cost")).toHaveAttribute("data-tone", "good");
  await expect(tone("Orders")).toHaveAttribute("data-tone", "flat");
  // The colour is real, and the words say the same thing: colour is never the only cue.
  await expect(tone("Net revenue")).toHaveCSS("color", "rgb(11, 107, 71)");
  await expect(tone("Ad spend")).toHaveCSS("color", "rgb(168, 36, 44)");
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
  // The part that is known is not drawn as "At least": a number we do not fully have is Unknown.
  await expect(fees).not.toContainText("At least");
  await expect(fees).not.toContainText("4,200");
  await expect(fees.getByTestId("metric-reason")).toContainText("8 of 10 gateways report a fee");
  await expect(fees.locator(".mx-change")).toHaveCount(0);
  await page.getByRole("button", { name: "Show more (2)" }).click();
  const refunds = card(page, "Refunds");
  await expect(refunds).toContainText("Unknown");
  await expect(refunds).toContainText("Not synced yet");
  await expect(refunds).not.toContainText("EGP 0");
  const text = await page.getByTestId("kit-story").innerText();
  expect(text).not.toMatch(/EGP 0(?!\d|,)/);
});

test("a card shows its share, previous value, sparkline and source marks", async ({ page, isMobile }) => {
  await open(page);
  const contribution = card(page, "Contribution");
  // The state is not drawn: no Estimated, Assumed or Courier-confirmed badge anywhere.
  await expect(contribution).not.toContainText(/Estimated|Assumed|Courier-confirmed|Measured/);
  await expect(contribution.locator(".mx-spark")).toHaveCount(1);
  // The secondary detail is not extra text on the card: out of sight until hover or focus, and always there for assistive technology.
  const more = contribution.locator(".mx-metric-more");
  await expect(more).toHaveCSS("opacity", "0");
  await expect(contribution.getByTestId("metric-share")).toHaveText("21.3% of net revenue");
  await expect(more).toContainText("Previous EGP 31,400");
  await expect(contribution.getByLabel(/^Sources: Shopify, Meta, TikTok, Bosta, Manual$/)).toHaveCount(1);
  await expect(contribution.locator(".mx-sources")).toHaveCSS("opacity", "0");
  // A pointer reveals it on hover; on a touch screen a tap focuses the card, which does the same.
  if (isMobile) await contribution.tap(); else await contribution.hover();
  await expect(more).toHaveCSS("opacity", "1");
  await expect(contribution.locator(".mx-sources")).toHaveCSS("opacity", "1");
  // Keyboard focus reveals it too.
  await page.mouse.move(0, 0);
  await card(page, "Net revenue").focus();
  await expect(card(page, "Net revenue").locator(".mx-metric-more")).toHaveCSS("opacity", "1");
});

test("courier-only numbers say Connect a courier to see this inside the card, and the cards stay", async ({ page }) => {
  await open(page, "courier");
  await expect(card(page, "Return rate")).toContainText("8.2%");
  await expect(card(page, "Return rate")).not.toContainText("Courier-confirmed");
  await expect(page.getByRole("link", { name: "Connect a courier to see this" })).toHaveCount(0);
  await page.getByRole("radio", { name: "Without courier" }).click();
  await expect(page).toHaveURL(/mode=no-courier/);
  await page.getByRole("button", { name: "Show more (2)" }).click();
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
  await page.getByRole("tab", { name: /^Contribution/ }).click();
  await expect(page.getByTestId("hero-panel")).toBeVisible();
  // Arrow keys move between hero numbers.
  await page.getByRole("tab", { name: /^Net revenue/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /^Ad spend/ })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: /^Return rate/ })).toHaveAttribute("aria-selected", "true");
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
  await page.getByRole("button", { name: "Coverage bar" }).scrollIntoViewIfNeeded();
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
    const closed = page.locator(".mx-collapsible-title button[aria-expanded='false']");
    while ((await closed.count()) > 0) await closed.first().click();
    for (const theme of ["Light", "Dark"] as const) {
      await page.getByRole("radio", { name: theme }).click();
      await expect(page.locator("html")).toHaveAttribute("data-stride-theme", theme.toLowerCase());
      await expect(page.locator(".mx-metric").first()).toHaveCSS("background-color", theme === "Dark" ? /^rgb\((?:[0-9]|[1-3][0-9]), / : "rgb(246, 246, 247)");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      await page.getByTestId("kit-story").screenshot({ path: `artifacts/visual/kit-${project}-${mode}-${theme.toLowerCase()}.png` });
    }
  }
  await page.getByRole("radio", { name: "Light" }).click();
});

/* ---- Density: Analify's card types and order, but more compact and not crowded ---- */

test("the hero strip holds three to five numbers, and anything past five is not drawn", async ({ page }) => {
  await open(page);
  const tabs = page.getByRole("tablist", { name: "Headline numbers" }).getByRole("tab");
  expect(await tabs.count()).toBeGreaterThanOrEqual(3);
  expect(await tabs.count()).toBeLessThanOrEqual(5);
  await expect(tabs).toHaveText([/Net revenue/, /Ad spend/, /Contribution/, /Orders/, /Return rate/]);
});

test("the KPI grid shows eight cards, four to a row on a desktop, and the rest behind Show more", async ({ page, isMobile }) => {
  await open(page);
  const grid = page.getByRole("group", { name: "KPI cards" });
  await expect(grid.locator(".mx-metric")).toHaveCount(8);
  await expect(page.getByRole("button", { name: "Show more (2)" })).toBeVisible();
  const lefts = await grid.locator(".mx-metric").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
  // Four columns on a desktop (never five), two on a phone.
  expect(new Set(lefts).size).toBe(isMobile ? 2 : 4);
  await page.getByRole("button", { name: "Show more (2)" }).click();
  await expect(grid.locator(".mx-metric")).toHaveCount(10);
  await expect(page.getByRole("button", { name: /Show more/ })).toHaveCount(0);
});

test("cards are calm but not loose: 16px padding, 12px gaps, a 22px value, a 13px label, table rows 32 to 36px", async ({ page, isMobile }) => {
  await open(page);
  const cardEl = card(page, "Net revenue");
  await expect(cardEl).toHaveCSS("padding-top", "16px");
  await expect(cardEl.locator(".mx-metric-value")).toHaveCSS("font-size", "22px");
  await expect(cardEl.locator(".mx-metric-label")).toHaveCSS("font-size", "13px");
  await expect(page.locator(".mx-metricgrid")).toHaveCSS("row-gap", "12px");
  await expect(page.locator(".mx-hero-strip")).toHaveCSS("column-gap", "12px");
  await expect(page.locator(".mx-hero-tab").first()).toHaveCSS("padding-top", "14px");
  await expect(page.locator(".mx-hero-value").first()).toHaveCSS("font-size", "22px");
  if (!isMobile) {
    // The shipments table sits in the sixth section.
    const row = page.locator("tr", { hasText: "#1048" });
    await row.scrollIntoViewIfNeeded();
    const height = (await row.boundingBox())!.height;
    expect(height).toBeGreaterThanOrEqual(32);
    expect(height).toBeLessThanOrEqual(36);
  }
});

test("the first screen at 1440 by 900 holds the hero strip and the first row of cards", async ({ page, isMobile }) => {
  test.skip(isMobile, "the 1440 by 900 rule is about a desktop screen");
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const hero = (await page.locator(".mx-hero").boundingBox())!;
  const firstRow = (await page.getByRole("group", { name: "KPI cards" }).locator(".mx-metric").first().boundingBox())!;
  expect(hero.y + hero.height).toBeLessThanOrEqual(900);
  expect(firstRow.y + firstRow.height).toBeLessThanOrEqual(900);
});

test("a card holds one idea and no explanation paragraph: no hint text, no notes on the card", async ({ page }) => {
  await open(page);
  for (const label of ["Net revenue", "Ad spend", "Shipping cost", "Orders", "Contribution"]) {
    const cardEl = card(page, label);
    await expect(cardEl.locator("p")).toHaveCount(0);
    await expect(cardEl).not.toContainText("Up is bad");
  }
  // A card has the value, one change chip and one sparkline: no second chart and no list.
  const cardEl = card(page, "Contribution");
  await expect(cardEl.locator(".mx-spark")).toHaveCount(1);
  await expect(cardEl.locator("table, ul.mx-ranked-list, .mx-compare")).toHaveCount(0);
});

test("lower sections collapse: after the third they start collapsed on a phone, any section collapses on a desktop, and the choice is remembered", async ({ page, isMobile }) => {
  await open(page, "courier", "", false);
  const toggle = (title: string) => page.getByRole("button", { name: title, exact: false }).filter({ has: page.locator(".mx-collapsible-icon") }).first();
  if (isMobile) {
    for (const title of ["Hero tab strip", "KPI cards", "Tabbed card"]) await expect(toggle(title)).toHaveAttribute("aria-expanded", "true");
    for (const title of ["This period against the previous period", "Donut with legend and ranked list", "Filter chips and table", "Coverage bar"]) await expect(toggle(title)).toHaveAttribute("aria-expanded", "false");
    // Opening one is remembered.
    await toggle("Coverage bar").click();
    await expect(toggle("Coverage bar")).toHaveAttribute("aria-expanded", "true");
    await page.reload();
    await expect(toggle("Coverage bar")).toHaveAttribute("aria-expanded", "true");
    await expect(toggle("Filter chips and table")).toHaveAttribute("aria-expanded", "false");
  } else {
    for (const title of ["Hero tab strip", "KPI cards", "Coverage bar"]) await expect(toggle(title)).toHaveAttribute("aria-expanded", "true");
    await toggle("Coverage bar").click();
    await expect(toggle("Coverage bar")).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator(".mx-coverage")).toBeHidden();
    await page.reload();
    await expect(toggle("Coverage bar")).toHaveAttribute("aria-expanded", "false");
    await toggle("Coverage bar").click();
    await expect(page.locator(".mx-coverage")).toBeVisible();
  }
});
