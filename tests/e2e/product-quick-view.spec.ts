import { expect, test } from "@playwright/test";
import { setupApproved, scope } from "./helpers/approved-fixture";
import { productSales } from "./helpers/product-fixture";
test("quick view opens full product details and restores focus when dismissed", async ({
  page,
}) => {
  await setupApproved(page);
  await page.goto("/app/products/classic");
  const opener = page.getByRole("button", { name: "Quick view", exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Classic Black Hoodie" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: /Open full product details/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await dialog.getByRole("link", { name: /Open full product details/ }).click();
  await expect(page).toHaveURL(/app\/products\/classic\/product_1/);
  await expect(
    page.getByRole("region", { name: "Variants", exact: true }),
  ).toContainText("$720.00");
});
test("variant sales match exact IDs rather than duplicated titles or SKUs", async ({
  page,
}) => {
  await setupApproved(page, {
    [`GET ${scope}/integrations/shopify/products/product_1/sales`]: {
      json: {
        ...productSales,
        variants: [
          {
            ...productSales.variants[0],
            variantId: "unrelated-id",
            variantTitle: "Small",
            sku: "HOOD-BLK-S",
            netSales: "99999",
          },
        ],
      },
    },
  });
  await page.goto("/app/products/classic/product_1");
  const region = page.getByRole("region", { name: "Variants", exact: true });
  await expect(region).toBeVisible();
  await expect(region).not.toContainText("99,999");
  await expect(
    region.getByRole("row").filter({ hasText: "Black / Small" }),
  ).toContainText("—");
});
test("full product and quick view share the explicitly selected reporting dates", async ({
  page,
}) => {
  const dates: string[] = [];
  await setupApproved(page, {
    [`GET ${scope}/integrations/shopify/products/product_1/sales`]: (
      request,
    ) => {
      dates.push(new URL(request.url()).search);
      return { json: productSales };
    },
  });
  await page.goto("/app/products/classic?from=2026-10-01&to=2026-10-14&days=14");
  await page.getByRole("button", { name: "Quick view", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /Open full product details/ })
    .click();
  await expect
    .poll(() =>
      dates.some(
        (d) => d.includes("from=2026-10-01") && d.includes("to=2026-10-14"),
      ),
    )
    .toBe(true);
});
