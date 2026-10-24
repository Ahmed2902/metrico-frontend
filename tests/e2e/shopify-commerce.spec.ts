import { expect, test } from "@playwright/test";
import { setupApproved, scope } from "./helpers/approved-fixture";
test("one commerce report contains sales, customers, discounts and returns without ad requests", async ({
  page,
}) => {
  const ads: string[] = [];
  page.on("request", (r) => {
    if (/advertising|integrations\/(tiktok|meta|google)/.test(r.url()))
      ads.push(r.url());
  });
  await setupApproved(page);
  await page.goto("/app/reports");
  for (const title of [
    "Net order sales over time",
    "Customer order mix",
    "Discounts by product",
    "Refunds by product",
    "Customer segments",
    "Performance comparison",
  ])
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
  await expect(
    page.getByLabel("Analytics period", { exact: true }),
  ).toHaveCount(1);
  expect(ads).toEqual([]);
});
test("inventory contains stock and locations without planning, runway or reviews", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await setupApproved(page);
  await page.goto("/app/inventory/availability");
  await expect(page).toHaveURL(/app\/inventory$/);
  await expect(
    page.getByRole("heading", { name: "Inventory", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Locations", exact: true }),
  ).toBeVisible();
  await expect(page.locator("main")).not.toContainText("runway");
  await expect(page.locator("main")).not.toContainText("Stock to review");
  await expect(page.locator("main details")).toHaveCount(0);
  expect(
    requests.some(
      (r) =>
        r.includes("inventory-planning") || r.includes("/commerce/snapshot"),
    ),
  ).toBe(false);
});
test("orders paginate and expose test orders only when explicitly selected", async ({
  page,
}) => {
  const reads: URL[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/shopify/orders?")) reads.push(new URL(r.url()));
  });
  await setupApproved(page);
  await page.goto("/app/orders");
  await expect(page.getByRole("link", { name: "#1048" })).toBeVisible();
  expect(reads[0]!.searchParams.get("isTest")).toBe("false");
  const filtered = page.waitForResponse(
    (response) =>
      response.url().includes("/shopify/orders?") &&
      !new URL(response.url()).searchParams.has("isTest"),
  );
  await page.getByLabel("Test order filter").selectOption("all");
  await filtered;
  await expect
    .poll(() => reads.some((r) => !r.searchParams.has("isTest")))
    .toBe(true);
  await page.getByRole("link", { name: "#1048" }).click();
  await expect(page).toHaveURL(/app\/orders\/order-1/);
  await expect(
    page.getByRole("heading", { name: "Refund history" }),
  ).toBeVisible();
});
test("collection selection requests a server-filtered page and resets pagination", async ({
  page,
}) => {
  const queries: URLSearchParams[] = [];
  await setupApproved(page, {
    [`GET ${scope}/analytics/collections`]: {
      json: {
        items: [{ collection: { id: "collection-1", title: "Winter" } }],
      },
    },
  });
  page.on("request", (r) => {
    if (r.url().includes("/analytics/products?"))
      queries.push(new URL(r.url()).searchParams);
  });
  await page.goto("/app/products");
  await page
    .getByLabel("Collection", { exact: true })
    .selectOption("collection-1");
  await expect
    .poll(() =>
      queries.some(
        (q) =>
          q.get("collectionId") === "collection-1" && q.get("page") === "1",
      ),
    )
    .toBe(true);
});
