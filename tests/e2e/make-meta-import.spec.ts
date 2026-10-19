import { expect, test } from "@playwright/test";
import {
  installSignedInApiMock,
  testStore,
  testSession,
} from "./helpers/mock-api";
test.setTimeout(60_000);
test.skip(
  true,
  "Legacy key-import UI is preserved in source; the active merchant-owned flow is tested in make-meta-connection.spec.ts.",
);
const apiPath = "/v1/stores/store_test_1/automation/meta-insights";
const testKey = "mtr_import_" + "A".repeat(43);

async function setup(
  page: Parameters<typeof installSignedInApiMock>[0],
  role = "OWNER",
) {
  let enabled = false;
  await installSignedInApiMock(page, {
    "POST /v1/auth/dev-session": {
      json: { ...testSession, storeId: testStore.id },
    },
    "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } },
    "GET /v1/stores/store_test_1/integrations/shopify/status": {
      json: {
        store: testStore,
        connection: {
          status: "ACTIVE",
          scopes: ["read_orders"],
          apiVersion: "2026-07",
          installedAt: "2026-09-01",
          lastSyncedAt: "2026-10-18",
        },
        counts: {
          products: 2,
          variants: 2,
          inventoryLevels: 2,
          locations: 1,
          orders: 300,
        },
        orderHistory: {
          status: "SUCCEEDED",
          recordsRead: 300,
          recordsWritten: 300,
          finishedAt: "2026-10-18",
          lastError: null,
        },
        reconciliation: null,
      },
    },
    "GET /v1/stores/store_test_1/pixel/status": {
      json: { status: "NOT_INSTALLED" },
    },
    [`GET ${apiPath}`]: () => ({
      json: {
        enabled,
        keyHint: enabled ? "AAAAAA" : null,
        lastCheckedAt: null,
        lastReceivedAt: "2026-10-19T10:00:00Z",
        totalRows: 1,
        rows: [
          {
            accountId: "12345",
            accountName: "Independent account",
            date: "2026-10-18",
            currency: "EGP",
            spend: "12.5",
            impressions: "1000",
            clicks: "12",
            observedAt: "2026-10-19T10:00:00Z",
            receivedAt: "2026-10-19T10:00:00Z",
          },
        ],
      },
    }),
    [`POST ${apiPath}/key`]: () => {
      enabled = true;
      return { json: { token: testKey, keyHint: "AAAAAA" } };
    },
    [`DELETE ${apiPath}/key`]: () => {
      enabled = false;
      return { json: { enabled: false } };
    },
  });
}
test("optional import setup is explicit, maps account/day data and shows the key only now", async ({
  page,
}, info) => {
  await setup(page);
  const reads: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/automation/meta-insights")) reads.push(r.url());
  });
  await page.goto("/app/integrations");
  await expect(
    page.getByRole("button", { name: "Open import setup" }),
  ).toBeVisible();
  expect(reads).toEqual([]);
  await page.getByRole("button", { name: "Open import setup" }).click();
  await page
    .getByRole("button", { name: "Create import key", exact: true })
    .click();
  await expect(page.getByLabel("Import key · shown only now")).toHaveValue(
    testKey,
  );
  await expect(
    page.getByText("Key active · ending AAAAAA", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Hide key", exact: true }).click();
  await expect(page.getByLabel("Import key · shown only now")).toHaveCount(0);
  await expect(
    page.getByRole("cell", { name: "EGP 12.5", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/not independently verified by Metrico/),
  ).toBeVisible();
  await page
    .getByText("Step-by-step Make instructions", { exact: true })
    .click();
  await expect(page.getByText(/Account ID/).first()).toBeVisible();
  await page
    .getByText("Step-by-step Make instructions", { exact: true })
    .click();
  await page.screenshot({
    path: `artifacts/browser/make-import-${info.project.name}.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("revocation updates the setup and hides the transient key", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/app/integrations");
  await page.getByRole("button", { name: "Open import setup" }).click();
  await page
    .getByRole("button", { name: "Create import key", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Revoke import key", exact: true })
    .click();
  await expect(
    page.getByText("Import key revoked. Existing reports remain available."),
  ).toBeVisible();
  await expect(page.getByLabel("Import key · shown only now")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Create import key", exact: true }),
  ).toBeVisible();
});
test("members can inspect imported reports without key management controls", async ({
  page,
}) => {
  await setup(page, "MEMBER");
  await page.goto("/app/integrations");
  await page.getByRole("button", { name: "Open import setup" }).click();
  await expect(
    page.getByRole("button", { name: "Create import key", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("A store owner or admin can create or revoke the key."),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "EGP 12.5", exact: true }),
  ).toBeVisible();
});
