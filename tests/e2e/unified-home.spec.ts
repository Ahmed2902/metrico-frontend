import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

import { dashboard, unifiedHome, decisions } from "./helpers/home-fixture";

test("Overview uses unified same-currency economics and a provider-neutral paid-media snapshot", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: unifiedHome(true) },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: decisions },
  });
  await page.goto("/app/overview/classic");

  const paidSpend = page.locator(".v3-metric-card").filter({ has: page.getByText("Paid spend", { exact: true }) });
  const mer = page.locator(".v3-metric-card").filter({ has: page.getByText("Blended MER", { exact: true }) });
  const contribution = page.locator(".v3-metric-card").filter({ has: page.getByText("Contribution after ads", { exact: true }) });
  await expect(paidSpend).toContainText("$300.00");
  await expect(mer).toContainText("6.67×");
  await expect(contribution).toContainText("$600.00");

  await expect(page.getByRole("heading", { name: "Revenue and commerce trend" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What deserves attention" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Paid media" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Revenue" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Orders" }).click();
  await expect(page.getByRole("img", { name: "Orders daily trend" })).toBeVisible();

  const paidMedia = page.locator(".home-paid-media-card");
  await expect(paidMedia.getByText("Meta", { exact: true })).toBeVisible();
  await expect(paidMedia.getByText("Google Ads", { exact: true })).toBeVisible();
  await expect(paidMedia).toContainText("$120.00");
  await expect(paidMedia).toContainText("$180.00");
  await expect(paidMedia).toContainText("6.67×");
  await expect(paidMedia).toContainText("5.00×");
  const google = paidMedia.locator(".home-provider-card").filter({ has: page.getByText("Google Ads", { exact: true }) });
  await expect(google).toHaveAttribute("href", /provider=GOOGLE_ADS/);
  await expect(google).toHaveAttribute("href", /currency=USD/);
  await expect(google).toHaveAttribute("href", /days=30/);
  await expect(page.getByText(/Confidence/i)).toHaveCount(0);
  await expect(page.getByText(/Evidence quality/i)).toHaveCount(0);
});

test("Overview keeps missing paid-media evidence unavailable and localizes the warning", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: unifiedHome(false) },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: { ...decisions, dataQuality: { confidence: "LOW", items: [] } } },
  });
  await page.goto("/app/overview/classic");

  const paidSpend = page.locator(".v3-metric-card").filter({ has: page.getByText("Paid spend", { exact: true }) });
  const mer = page.locator(".v3-metric-card").filter({ has: page.getByText("Blended MER", { exact: true }) });
  const contribution = page.locator(".v3-metric-card").filter({ has: page.getByText("Contribution after ads", { exact: true }) });
  await expect(paidSpend).toContainText("Unavailable");
  await expect(mer).toContainText("Unavailable");
  await expect(contribution).toContainText("Unavailable");

  const paidMedia = page.locator(".home-paid-media-card");
  const google = paidMedia.locator(".home-provider-card").filter({ has: page.getByText("Google Ads", { exact: true }) });
  await expect(google).toContainText("Unavailable");
  await expect(paidMedia.locator(".home-media-note")).toContainText("Google Ads evidence is missing for the selected period.");
  await expect(paidMedia.locator(".home-media-note")).toContainText("never treated as zero");
});

test("Overview preserves its custom evidence window when opening Intelligence", async ({ page }) => {
  const decisionRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: unifiedHome(true) },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": (request) => {
      decisionRequests.push(new URL(request.url()));
      return { json: decisions };
    },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { status: 503, json: { message: "Not needed for scope assertion", code: "TEST_FIXTURE" } },
  });

  await page.goto("/app/overview/classic");
  await page.getByLabel("Analytics period").selectOption("CUSTOM");
  const custom = page.getByRole("group", { name: "Custom analytics date range" });
  await custom.getByLabel("From").fill("2026-09-05");
  await custom.getByLabel("To").fill("2026-09-20");
  await custom.getByRole("button", { name: "Apply" }).click();

  await expect.poll(() => decisionRequests.at(-1)?.searchParams.get("from")).toBe("2026-09-05");
  expect(decisionRequests.at(-1)?.searchParams.get("to")).toBe("2026-09-20");
  expect(decisionRequests.at(-1)?.searchParams.get("days")).toBe("16");

  const openAll = page.getByRole("link", { name: "View all →" });
  expect(new URL((await openAll.getAttribute("href"))!, "https://stride.test").searchParams.get("provider") ?? "ALL").toBe("ALL");
  await expect(openAll).toHaveAttribute("href", /from=2026-09-05/);
  await expect(openAll).toHaveAttribute("href", /to=2026-09-20/);
  await openAll.click();

  await expect(page).toHaveURL(/\/app\/intelligence\?/);
  expect(new URL(page.url()).searchParams.get("provider") ?? "ALL").toBe("ALL");
  await expect.poll(() => decisionRequests.at(-1)?.searchParams.get("from")).toBe("2026-09-05");
  expect(decisionRequests.at(-1)?.searchParams.get("to")).toBe("2026-09-20");
  expect(decisionRequests.at(-1)?.searchParams.get("days")).toBe("16");
});
