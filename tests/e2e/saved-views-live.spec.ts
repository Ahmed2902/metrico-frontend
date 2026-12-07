import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";
const view = (id: string, name: string, over: Record<string, unknown> = {}) => ({ id, name, area: "ORDERS", visibility: "PERSONAL", params: { days: "7" }, query: "days=7", isMine: true, canEdit: true, canChangeVisibility: true, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z", ...over });

type Api = { views: Record<string, unknown>[]; urls: string[]; posts: Record<string, unknown>[]; patches: { id: string; body: Record<string, unknown> }[]; deletes: string[]; failPost?: { status: number; code: string; message: string } };
async function open(page: Page, api: Api, path = "/app/orders?days=14&compare=none") {
  await setupApproved(page, {
    [`GET ${scope}/saved-views`]: (r: { url(): string }) => { api.urls.push(r.url()); return { json: { views: api.views } }; },
    [`POST ${scope}/saved-views`]: (r: { postData(): string | null }) => {
      const body = JSON.parse(r.postData() ?? "{}");
      api.posts.push(body);
      if (api.failPost) return { status: api.failPost.status, json: { message: api.failPost.message, code: api.failPost.code } };
      const made = view(`new-${api.posts.length}`, body.name, { visibility: body.visibility, params: body.params, query: new URLSearchParams(body.params).toString() });
      api.views.push(made);
      return { status: 201, json: made };
    },
  } as never);
  for (const v of api.views) {
    const id = v.id as string;
    await page.route(`**/v1/stores/store_test_1/saved-views/${id}`, async (route) => {
      const m = route.request().method();
      if (m === "PATCH") { const body = JSON.parse(route.request().postData() ?? "{}"); api.patches.push({ id, body }); Object.assign(v, body); await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(v) }); }
      else if (m === "DELETE") { api.deletes.push(id); api.views = api.views.filter((x) => x.id !== id); await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ deleted: true }) }); }
      else await route.continue();
    });
  }
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto(path);
  await expect(page.getByTestId("saved-views")).toBeVisible();
}
const fresh = (views: Record<string, unknown>[] = []): Api => ({ views, urls: [], posts: [], patches: [], deletes: [] });

test("the menu lists this screen's views, asks for the right area, and shows who can see each one", async ({ page }) => {
  const api = fresh([view("v1", "Last week", { query: "days=7&compare=none" }), view("v2", "Team default", { visibility: "TEAM", isMine: false, canEdit: false, canChangeVisibility: false })]);
  await open(page, api);
  await page.getByRole("button", { name: "Saved views" }).click();
  expect(api.urls[0]).toContain("area=ORDERS");
  const list = page.getByTestId("saved-views-list");
  await expect(list.locator("[data-view='v1']")).toContainText("Only me");
  await expect(list.locator("[data-view='v2']")).toContainText("Team");
  await expect(list.locator("[data-view='v2']")).toContainText("Shared by a teammate. Only they or an admin can change it.");
  await expect(list.locator("[data-view='v2']").getByRole("button")).toHaveCount(1);
  await expect(list.locator("[data-view='v1']").getByRole("button", { name: "Delete Last week" })).toBeVisible();
});

test("opening a view goes to its query and the filters change", async ({ page }) => {
  const api = fresh([view("v1", "Last week", { query: "days=7&compare=none" })]);
  await open(page, api);
  await page.getByRole("button", { name: "Saved views" }).click();
  await page.getByTestId("view-v1").click();
  await expect(page).toHaveURL(/days=7/);
  await expect(page).toHaveURL(/compare=none/);
  await expect(page.getByTestId("saved-views-panel")).toHaveCount(0);
});

test("saving keeps the current filters (not the panel that was open) under the name and visibility chosen", async ({ page }) => {
  const api = fresh();
  await open(page, api, "/app/money?days=14&compare=none&orderId=abc&shipmentId=s1&forecast=v1");
  await page.getByRole("button", { name: "Saved views" }).click();
  await expect(page.getByTestId("saved-views-empty")).toBeVisible();
  await page.getByLabel("View name").fill("Two weeks");
  await page.getByLabel("Who can see this view").selectOption("TEAM");
  await page.getByRole("button", { name: "Save view" }).click();
  await expect.poll(() => api.posts.length).toBe(1);
  expect(api.posts[0]).toEqual({ name: "Two weeks", area: "MONEY", visibility: "TEAM", params: { days: "14", compare: "none" } });
  await expect(page.getByTestId("saved-views-notice")).toContainText("Saved “Two weeks”.");
  await expect(page.getByTestId("saved-views-list")).toContainText("Two weeks");
});

test("on a screen with the shared filter bar the menu sits in it, and Money is its own area", async ({ page }) => {
  const api = fresh();
  await open(page, api, "/app/money?days=30");
  await expect(page.getByTestId("shared-filters").getByTestId("saved-views")).toBeVisible();
  await page.getByRole("button", { name: "Saved views" }).click();
  expect(api.urls[0]).toContain("area=MONEY");
});

test("the Delivery tab is its own area", async ({ page }) => {
  const api = fresh();
  await open(page, api, "/app/orders?tab=delivery&days=30");
  await page.getByRole("button", { name: "Saved views" }).click();
  expect(api.urls[0]).toContain("area=DELIVERY");
});

test("a name that is taken, an empty name and the limit each get a plain message", async ({ page }) => {
  const api = fresh();
  await open(page, api);
  await page.getByRole("button", { name: "Saved views" }).click();
  await page.getByRole("button", { name: "Save view" }).click();
  await expect(page.getByTestId("saved-views-notice")).toContainText("Give the view a name.");
  expect(api.posts).toHaveLength(0);
  api.failPost = { status: 409, code: "SAVED_VIEW_NAME_TAKEN", message: "taken" };
  await page.getByLabel("View name").fill("Dupe");
  await page.getByRole("button", { name: "Save view" }).click();
  await expect(page.getByTestId("saved-views-notice")).toContainText("You already have a view with this name here.");
  await page.getByLabel("Who can see this view").selectOption("TEAM");
  await page.getByRole("button", { name: "Save view" }).click();
  await expect(page.getByTestId("saved-views-notice")).toContainText("A team view with this name already exists here.");
  api.failPost = { status: 409, code: "SAVED_VIEW_LIMIT", message: "limit" };
  await page.getByRole("button", { name: "Save view" }).click();
  await expect(page.getByTestId("saved-views-notice")).toContainText("limit of 100 saved views");
});

test("rename, share and delete go to the server and update the list", async ({ page }) => {
  const api = fresh([view("v1", "Last week")]);
  await open(page, api);
  await page.getByRole("button", { name: "Saved views" }).click();
  await page.getByRole("button", { name: "Rename Last week" }).click();
  await page.getByLabel("New name").fill("Seven days");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect.poll(() => api.patches.length).toBe(1);
  expect(api.patches[0]).toEqual({ id: "v1", body: { name: "Seven days" } });
  await expect(page.getByTestId("saved-views-list")).toContainText("Seven days");
  await page.getByRole("button", { name: "Share with the team: Seven days" }).click();
  await expect.poll(() => api.patches.length).toBe(2);
  expect(api.patches[1]!.body).toEqual({ visibility: "TEAM" });
  await expect(page.getByTestId("saved-views-notice")).toContainText("now shared with the team");
  await page.getByRole("button", { name: "Delete Seven days" }).click();
  await expect.poll(() => api.deletes).toEqual(["v1"]);
  await expect(page.getByTestId("saved-views-empty")).toBeVisible();
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await setupApproved(page, { [`GET ${scope}/saved-views`]: () => (fail ? { status: 500, json: { message: "Could not read views", code: "INTERNAL" } } : { json: { views: [view("v1", "Last week")] } }) } as never);
  await page.goto("/app/orders");
  await goLive(page);
  await page.getByRole("button", { name: "Saved views" }).click();
  await expect(page.getByTestId("saved-views-panel").getByRole("alert")).toContainText("Could not read views");
  fail = false;
  await page.getByTestId("saved-views-panel").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("saved-views-list")).toContainText("Last week");
});

test("the menu is not shown on a demo store, or on a screen with no saved views", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders");
  await expect(page.getByTestId("orders-screen")).toBeVisible();
  await expect(page.getByTestId("saved-views")).toHaveCount(0);
  await page.goto("/app/money");
  await expect(page.getByTestId("shared-filters")).toBeVisible();
  await expect(page.getByTestId("saved-views")).toHaveCount(0);
});

test("a viewer can save a view for themselves only: no team option", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/saved-views`]: { json: { views: [] } }, "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } } } as never);
  await page.goto("/app/orders?days=14&compare=none");
  await goLive(page);
  await page.getByRole("button", { name: /Saved views/ }).first().click();
  await expect(page.getByTestId("views-personal-only")).toBeVisible();
  await expect(page.getByLabel("Who can see this view")).toHaveCount(0);
});
