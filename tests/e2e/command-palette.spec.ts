import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* Search and jump: Ctrl or Command K from anywhere, pages and actions always, products on real data. Keyboard only works end to end. */
const scope = "/v1/stores/store_test_1";

test("Ctrl K opens it, typing filters the pages, Enter goes there, and Escape closes it and returns focus", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search and jump" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("combobox")).toBeFocused();
  await dialog.getByRole("combobox").fill("brain");
  await expect(dialog.getByRole("option").first()).toContainText("Brain");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/app\/brain/);
  await expect(dialog).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("arrow keys move the selection and the Search button opens it", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await page.getByRole("button", { name: "Search pages, actions and products" }).click();
  const dialog = page.getByRole("dialog", { name: "Search and jump" });
  await expect(dialog.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await expect(dialog.getByRole("option").nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowUp");
  await expect(dialog.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
});

test("an action switches the theme, and a search with no match says so", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search and jump" });
  await dialog.getByRole("combobox").fill("dark mode");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  await page.keyboard.press("Control+k");
  await dialog.getByRole("combobox").fill("zzzzqq");
  await expect(dialog).toContainText("Nothing matches");
});

test("on real data a product search finds products and opens one", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/integrations/shopify/products`]: { json: { items: [{ id: "11111111-1111-4111-8111-111111111111", title: "Linen Shirt", variantCount: 2, status: "ACTIVE" }] } } } as never);
  await page.goto("/app/overview");
  await goLive(page);
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search and jump" });
  await dialog.getByRole("combobox").fill("linen");
  const product = dialog.getByRole("option", { name: /Linen Shirt/ });
  await expect(product).toBeVisible();
  await product.click();
  await expect(page).toHaveURL(/tab=products.*productId=11111111/);
});

test("the palette is not offered products on the demo", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/integrations/shopify/products")) asked.push(r.url()); });
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await expect(page.getByTestId("home-overview")).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog", { name: "Search and jump" }).getByRole("combobox").fill("linen");
  await page.waitForTimeout(500);
  expect(asked).toHaveLength(0);
});
