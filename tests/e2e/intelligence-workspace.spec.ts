import { expect, test } from "@playwright/test";
import { setupApproved, scope } from "./helpers/approved-fixture";
import { testStore } from "./helpers/mock-api";
import { dashboard } from "./helpers/home-fixture";
const recommendation = {
  occurrenceKey: "decision-1",
  category: "COMMERCE_HEALTH",
  title: "Review winter discounts",
  summary: "Discounted sales rose this period.",
  suggestedAction: "Review the active offer.",
  lifecycleState: "OPEN",
};
test("brief and actions are integrated into Overview and can be marked reviewed", async ({
  page,
}) => {
  let state = "OPEN";
  await setupApproved(page, {
    [`GET ${scope}/analytics/unified/decisions`]: () => ({
      json: { recommendations: [{ ...recommendation, lifecycleState: state }] },
    }),
    [`PATCH ${scope}/intelligence/recommendations/lifecycle`]: (request) => {
      state = request.postDataJSON().state;
      return { json: { state } };
    },
  });
  await page.goto("/app/intelligence");
  await expect(page).toHaveURL(/app\/overview$/);
  await page.goto("/app/overview/classic");
  await expect(
    page.getByRole("heading", { name: "What changed" }),
  ).toBeVisible();
  await expect(
    page.getByText("Review winter discounts", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(
    page.getByRole("button", { name: "Mark as open" }),
  ).toBeVisible();
});

test("one order produces top product rows and attention findings show named, quantified reasoning and the curved funnel", async ({
  page,
}, info) => {
  const stock = {
    ...recommendation,
    ruleId: "unified_inventory_paid_spend_conflict",
    occurrenceKey: "stock-risk",
    category: "INVENTORY_SPEND_CONFLICT",
    entityType: "PRODUCT",
    entityName: "Everyday shirt",
    severity: "HIGH",
    evidence: {
      currency: "USD",
      mappedPaidSpend: 120.5,
      inventory: { state: "STOCKOUT_RISK", available: 3, daysCover: 1.5 },
      campaignNames: ["Winter launch"],
    },
    summary: "Stock is STOCKOUT_RISK",
  };
  await setupApproved(page, {
    [`GET ${scope}/analytics/dashboard`]: {
      json: {
        ...dashboard,
        overview: {
          ...dashboard.overview,
          commerce: {
            ...dashboard.overview.commerce,
            current: { ...dashboard.overview.commerce.current, orders: 1 },
          },
        },
        sections: {
          ...dashboard.sections,
          topProducts: {
            available: true,
            data: [
              {
                product: { id: "shirt-1", title: "Everyday shirt" },
                orderCount: 1,
                netUnits: 2,
                netRevenue: 98.5,
              },
            ],
          },
        },
      },
    },
    [`GET ${scope}/analytics/unified/decisions`]: {
      json: { recommendations: [stock] },
    },
  });
  await page.goto("/app/overview/classic");
  const products = page.getByRole("region", {
    name: "Top products",
    exact: true,
  });
  await expect(products.getByText("Everyday shirt")).toBeVisible();
  await expect(products).not.toContainText("No product sales");
  const attention = page.getByRole("region", { name: "What needs attention" });
  await expect(
    attention.getByText("Running low", { exact: true }),
  ).toBeVisible();
  await expect(attention).toContainText("Everyday shirt");
  await expect(attention).toContainText("Winter launch");
  await expect(
    attention.getByText("Units available", { exact: true }),
  ).toBeVisible();
  await expect(attention).not.toContainText("STOCKOUT_RISK");
  const funnel = page.getByRole("region", { name: "Storefront funnel" });
  await expect(funnel.getByRole("img")).toHaveAttribute(
    "aria-label",
    /Visits: 10.*Linked purchase: 2/,
  );
  await expect(
    funnel.locator(".storefront-funnel-summary strong").first(),
  ).toHaveText("20.0%");
  await page.screenshot({
    path: info.outputPath("overview-attention-funnel.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-stride-theme",
    "dark",
  );
  await page.screenshot({
    path: info.outputPath("overview-attention-funnel-dark.png"),
    fullPage: true,
  });
});

test("an unavailable top-products section does not pretend there are no sales", async ({
  page,
}) => {
  await setupApproved(page, {
    [`GET ${scope}/analytics/dashboard`]: {
      json: {
        ...dashboard,
        sections: {
          ...dashboard.sections,
          topProducts: { available: false, data: null },
        },
      },
    },
  });
  await page.goto("/app/overview/classic");
  await expect(
    page.getByRole("region", { name: "Top products" }),
  ).toContainText("Top products could not be loaded.");
  await expect(
    page.getByRole("region", { name: "Top products" }),
  ).not.toContainText("No product sales");
});
test("failed review saves remain retryable and members have no review writes", async ({
  page,
}) => {
  await setupApproved(page, {
    [`GET ${scope}/analytics/unified/decisions`]: {
      json: { recommendations: [recommendation] },
    },
    [`PATCH ${scope}/intelligence/recommendations/lifecycle`]: {
      status: 503,
      json: { message: "Unavailable" },
    },
  });
  await page.goto("/app/overview/classic");
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Could not save your review" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Mark reviewed" }),
  ).toBeEnabled();
});
test("read-only members see actions without management controls", async ({
  page,
}) => {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "MEMBER" }] } },
    [`GET ${scope}/analytics/unified/decisions`]: {
      json: { recommendations: [recommendation] },
    },
  });
  await page.goto("/app/overview/classic");
  await expect(
    page.getByText("Review winter discounts", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark reviewed" })).toHaveCount(
    0,
  );
});
