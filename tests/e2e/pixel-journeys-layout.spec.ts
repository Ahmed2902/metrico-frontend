import { expect, test } from "@playwright/test";
import { setupApproved, scope, session } from "./helpers/approved-fixture";
import { testStore } from "./helpers/mock-api";
test("sessions end at the visit list and open dedicated complete visit details", async ({
  page,
}) => {
  await setupApproved(page);
  await page.goto("/app/tracking/classic/sessions");
  await expect(
    page.getByRole("heading", { name: "Sessions", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Visit timeline" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: /Open visit/ }).click();
  await expect(page).toHaveURL(/sessions\/session-1/);
  await expect(
    page.getByRole("heading", { name: "Visit timeline", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Products viewed", exact: true }),
  ).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Retention expires");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 2,
    ),
  ).toBe(true);
});

test("calendar date filters are sent as valid store-timezone timestamps, including checkout and source filters", async ({
  page,
}) => {
  const seen: URL[] = [];
  await setupApproved(page, {
    "GET /v1/stores": {
      json: {
        stores: [
          {
            ...testStore,
            ianaTimezone: "Africa/Cairo",
            pixelInstallation: { status: "ACTIVE" },
          },
        ],
      },
    },
    [`GET ${scope}/pixel/sessions`]: (request) => {
      const url = new URL(request.url());
      seen.push(url);
      const from = url.searchParams.get("from") ?? "";
      const to = url.searchParams.get("to") ?? "";
      if (
        !/^\d{4}-\d{2}-\d{2}T.*Z$/.test(from) ||
        !/^\d{4}-\d{2}-\d{2}T.*Z$/.test(to)
      )
        return {
          status: 400,
          json: { error: { message: "Expected ISO datetime" } },
        };
      return {
        json: {
          items: [session],
          pagination: { page: 1, limit: 25, total: 1 },
        },
      };
    },
  });
  await page.goto(
    "/app/tracking/classic/sessions?from=2026-10-24&to=2026-10-24&days=1",
  );
  await expect(page.getByRole("link", { name: /Open visit/ })).toBeVisible();
  expect(seen[0]!.searchParams.get("from")).toBe("2026-10-23T21:00:00.000Z");
  expect(seen[0]!.searchParams.get("to")).toBe("2026-10-24T20:59:59.999Z");
  await page.getByLabel("Traffic source").selectOption("TIKTOK");
  await page.getByLabel("Checkout progress").selectOption("NOT_COMPLETED");
  await expect
    .poll(() =>
      seen.some(
        (url) =>
          url.searchParams.get("source") === "TIKTOK" &&
          url.searchParams.get("checkoutCompleted") === "false",
      ),
    )
    .toBe(true);
  await expect(page.getByText("Sessions could not be loaded.")).toHaveCount(0);
});
