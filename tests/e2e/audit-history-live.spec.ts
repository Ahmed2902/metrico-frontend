import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";
const U1 = "11111111-1111-4111-8111-111111111111";
const entry = (id: string, over: Record<string, unknown> = {}) => ({
  id, at: "2026-12-05T10:30:00.000Z", action: "team.role_changed", category: "TEAM", summary: "Ann changed Omar's role to Viewer", actor: { kind: "USER", userId: U1, label: "Ann" }, target: { type: "MEMBER", id: "opaque-1" }, metadata: { role: "VIEWER" }, ...over,
});
const catalogue = { categories: ["CONNECTIONS", "COSTS", "TEAM", "SHARING"], actions: [{ action: "team.role_changed", category: "TEAM", label: "Role changed" }, { action: "team.removed", category: "TEAM", label: "Person removed" }, { action: "costs.product_cost", category: "COSTS", label: "Product cost changed" }] };

async function open(page: Page, routes: Record<string, unknown> = {}, role = "OWNER") {
  const urls: string[] = [];
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } },
    [`GET ${scope}/audit`]: (r: { url(): string }) => { urls.push(r.url()); return { json: { items: [entry("e1"), entry("e2", { action: "connections.shopify_uninstalled", category: "CONNECTIONS", summary: "Shopify reported that the app was uninstalled", actor: { kind: "SYSTEM", userId: null, label: null }, target: null, metadata: null })], nextCursor: null } }; },
    [`GET ${scope}/audit/catalogue`]: { json: catalogue },
    [`GET ${scope}/members`]: { json: { members: [{ userId: U1, name: "Ann", email: "ann@example.test", role: "OWNER" }] } },
    ...routes,
  } as never);
  await page.goto("/app/settings?tab=history");
  await goLive(page);
  return urls;
}

test("the history lists who changed what, newest first, with the summary as the title and Metrico or Shopify for system entries", async ({ page }) => {
  await open(page);
  const list = page.getByTestId("audit-list");
  await expect(list.locator("[data-entry='e1']")).toContainText("Ann changed Omar's role to Viewer");
  await expect(list.locator("[data-entry='e1']")).toContainText("Ann · Dec 5, 2026");
  await expect(list.locator("[data-entry='e1']")).toContainText("Team");
  await expect(list.locator("[data-entry='e1']")).toContainText("Role: viewer");
  await expect(list.locator("[data-entry='e2']")).toContainText("Shopify · Dec 5, 2026");
  await expect(list.locator("[data-entry='e2']")).toContainText("Connections");
  await expect(list).not.toContainText("opaque-1");
  await expect(page.getByTestId("audit-note")).toContainText("read-only");
  await expect(page.getByRole("button", { name: /Edit|Delete/ })).toHaveCount(0);
});

test("filters go to the server: category, action, person and a period in the store's own days", async ({ page }) => {
  const urls = await open(page);
  await page.getByLabel("Category").selectOption("TEAM");
  await expect.poll(() => urls.some((u) => u.includes("category=TEAM"))).toBe(true);
  // Only the chosen category's actions are offered.
  await expect(page.getByLabel("Action", { exact: true }).locator("option")).toHaveText(["All actions", "Role changed", "Person removed"]);
  await page.getByLabel("Action", { exact: true }).selectOption("team.removed");
  await page.getByLabel("Who").selectOption(U1);
  await page.getByLabel("From date").fill("2026-12-01");
  await page.getByLabel("To date").fill("2026-12-05");
  await expect.poll(() => urls.some((u) => u.includes("action=team.removed") && u.includes(`actor=${U1}`) && u.includes("from=2026-12-01T") && u.includes("to=2026-12-06T"))).toBe(true);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByLabel("Category")).toHaveValue("");
});

test("Show more follows the cursor", async ({ page }) => {
  const urls: string[] = [];
  await open(page, { [`GET ${scope}/audit`]: (r: { url(): string }) => { urls.push(r.url()); const c = new URL(r.url()).searchParams.get("cursor"); return { json: { items: [entry(c ? "e9" : "e1")], nextCursor: c ? null : "cur1" } }; } });
  await page.getByRole("button", { name: "Show more" }).click();
  await expect.poll(() => urls.some((u) => u.includes("cursor=cur1"))).toBe(true);
  await expect(page.getByTestId("audit-list").locator("li")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Show more" })).toHaveCount(0);
});

test("an empty store says Nothing recorded yet; an empty filter says Nothing matches", async ({ page }) => {
  await open(page, { [`GET ${scope}/audit`]: { json: { items: [], nextCursor: null } } });
  await expect(page.getByText("Nothing recorded yet")).toBeVisible();
  await page.getByLabel("Category").selectOption("COSTS");
  await expect(page.getByText("Nothing matches these filters")).toBeVisible();
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await open(page, { [`GET ${scope}/audit`]: () => (fail ? { status: 500, json: { message: "Could not read the history", code: "INTERNAL" } } : { json: { items: [entry("e1")], nextCursor: null } }) });
  await expect(page.getByTestId("audit-error")).toContainText("Could not read the history");
  fail = false;
  await page.getByRole("button", { name: "Try again" }).first().click();
  await expect(page.getByTestId("audit-list")).toBeVisible();
});

test("analysts and viewers do not get the History tab, and the page explains and requests nothing", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (r) => calls.push(new URL(r.url()).pathname));
  await open(page, {}, "VIEWER");
  await expect(page.getByTestId("settings-history")).toContainText("Only owners and admins can see the history");
  await expect(page.getByRole("link", { name: "History" })).toHaveCount(0);
  expect(calls.some((p) => p.endsWith("/audit"))).toBe(false);
});

test("owners and admins see the History tab", async ({ page }) => {
  await open(page, {}, "ADMIN");
  await expect(page.getByRole("navigation", { name: "Settings sections" }).getByRole("link", { name: "History" })).toBeVisible();
});
