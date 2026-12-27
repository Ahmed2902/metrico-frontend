import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { financeBody } from "./helpers/finance-live-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Finance > Returns: every returned order nobody said anything about, and the two answers. Without one, net profit stays Unknown. */
const at = "/v1/stores/store_test_1/costs/returns", URL_ = "/app/finance?tab=returns";
type Row = Record<string, unknown>;
const order = (n: number, over: Row = {}) => ({ orderId: `o${n}`, name: `#${1000 + n}`, orderDate: "2026-03-02", lastRefundDate: "2026-03-09", currency: "EGP", refundedAmount: 450, returnedUnits: 1, restockedUnits: 0, items: [{ title: `Linen shirt ${n}`, sku: `LS-${n}`, returnedUnits: 1, restockedUnits: 0 }], ...over });
function server(orders: Row[]) {
  let open = [...orders];
  const sent: { path: string; body: Row }[] = [], asked: string[] = [], routes: Record<string, unknown> = {
    [`GET ${at}/open`]: (r: Request) => { const q = new URL(r.url()).searchParams, limit = Number(q.get("limit")), page = Number(q.get("page") ?? 1); asked.push(q.toString()); return { json: { range: null, total: open.length, page, limit, hasMore: page * limit < open.length, orders: open.slice((page - 1) * limit, page * limit) } }; },
  };
  const take = (id: string, path: string) => (r: Request) => { sent.push({ path, body: r.postDataJSON() as Row }); open = open.filter((o) => o.orderId !== id); return { json: {} }; };
  for (const o of orders) { const id = String(o.orderId); routes[`PUT ${at}/orders/${id}/inspection`] = take(id, `${id}/inspection`); routes[`POST ${at}/orders/${id}/costs`] = take(id, `${id}/costs`); }
  return { routes, sent, asked };
}
async function open(page: Page, s: ReturnType<typeof server>, { path = URL_, role = "OWNER", routes = {} as Row } = {}) {
  await setupApproved(page, { ...s.routes, ...routes, "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } } } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto(path);
}
const row = (page: Page, id: string) => page.locator(`[data-order="${id}"]`);

test("an answer is saved with one tap, stays in view, and can be changed back", async ({ page }) => {
  const s = server([order(1), order(2, { returnedUnits: 3, restockedUnits: 1, refundedAmount: null, items: [{ title: "Wool scarf", sku: null, returnedUnits: 3, restockedUnits: 1 }] })]);
  await open(page, s);
  await expect(page.getByRole("heading", { name: "2 returned orders need an answer" })).toBeVisible();
  await expect(row(page, "o1")).toContainText("Ordered Mar 2, 2026, refunded Mar 9. EGP 450 given back. Shopify has not put it back in stock.");
  await expect(row(page, "o2")).toContainText("3 × Wool scarf");
  await expect(row(page, "o2")).toContainText("Amount given back: Unknown. Shopify put 1 of 3 items back in stock.");
  await expect(row(page, "o1").getByRole("link", { name: "#1001" })).toHaveAttribute("href", "/app/orders?orderId=o1");
  // Nothing is chosen before the merchant does.
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(0);
  const answers = page.getByRole("group", { name: "#1001 What happened to the item?" });
  await answers.getByRole("button", { name: "Lost" }).click();
  await expect(row(page, "o1").getByRole("status")).toHaveText("Saved as lost. You can still change it here.");
  await expect(answers.getByRole("button", { name: "Lost" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "1 returned order needs an answer" })).toBeVisible();
  await answers.getByRole("button", { name: "Back in stock" }).click();
  await expect(row(page, "o1").getByRole("status")).toContainText("Saved as back in stock. You can still change it here. Put it back in stock in Shopify too.");
  await row(page, "o2").getByRole("button", { name: "Lost" }).click();
  await expect(row(page, "o2").getByRole("status")).toContainText("Shopify put 1 of 3 items back in stock, so the product cost of that one is not counted. Correct the stock in Shopify.");
  await expect(page.getByRole("heading", { name: "Every return has an answer" })).toBeVisible();
  expect(s.sent).toEqual([{ path: "o1/inspection", body: { condition: "LOST" } }, { path: "o1/inspection", body: { condition: "RECOVERABLE" } }, { path: "o2/inspection", body: { condition: "LOST" } }]);
});

test("a cost can be added, with where it comes from, and is never counted twice", async ({ page }) => {
  let fail = true;
  const s = server([order(1)]), save = s.routes[`POST ${at}/orders/o1/costs`] as (r: Request) => unknown, ids: unknown[] = [];
  await open(page, s, { routes: { [`POST ${at}/orders/o1/costs`]: (r: Request) => { ids.push((r.postDataJSON() as Row).eventId); if (fail) { fail = false; return { status: 500, json: { message: "The server is busy." } }; } return save(r); } } });
  await row(page, "o1").getByRole("button", { name: "Add what the return cost you, #1001" }).click();
  const form = page.getByRole("form", { name: "Cost of the return of #1001" });
  await form.getByRole("button", { name: "Add this cost" }).click();
  await expect(form.getByRole("alert").getByRole("listitem")).toHaveCount(2);
  await form.getByLabel("What it was for").selectOption({ label: "Handling" });
  await form.getByLabel("Amount (EGP)").fill("75.5");
  await form.getByLabel("Where the amount comes from").fill("Courier note 12");
  await form.getByRole("button", { name: "Add this cost" }).click();
  await expect(form.getByRole("alert")).toBeVisible();
  await form.getByRole("button", { name: "Add this cost" }).click();
  await expect(row(page, "o1").getByRole("status")).toHaveText('EGP 75.50 for "Handling" is added.');
  // The same id both times: the server counts it once.
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
  expect(s.sent[0]!.body).toMatchObject({ component: "HANDLING", amount: 75.5, reference: "Courier note 12" });
  // What happened to the item can still be said, and the cost stays.
  await row(page, "o1").getByRole("button", { name: "Lost" }).click();
  await expect(row(page, "o1").getByRole("status")).toContainText("Saved as lost.");
  await expect(row(page, "o1").getByRole("status")).toContainText('EGP 75.50 for "Handling" is added.');
});

test("show more never skips an order after some were answered", async ({ page }) => {
  const s = server(Array.from({ length: 40 }, (_, i) => order(i + 1)));
  await open(page, s);
  await expect(page.locator("[data-order]")).toHaveCount(25);
  for (const id of ["o1", "o2", "o3"]) { await row(page, id).getByRole("button", { name: "Back in stock" }).click(); await expect(row(page, id)).toHaveAttribute("data-done", ""); }
  await page.getByRole("button", { name: "Show more" }).click();
  await expect(page.locator("[data-order]")).toHaveCount(28);
  await page.getByRole("button", { name: "Show more" }).click();
  await expect(page.locator("[data-order]")).toHaveCount(40);
  await expect(page.getByRole("button", { name: "Show more" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "37 returned orders need an answer" })).toBeVisible();
});

test("no more orders are asked for while an answer is being saved, and no answer while they are read", async ({ page }) => {
  const s = server(Array.from({ length: 40 }, (_, i) => order(i + 1))), save = s.routes[`PUT ${at}/orders/o1/inspection`] as (r: Request) => unknown, list = s.routes[`GET ${at}/open`] as (r: Request) => unknown;
  let saved = () => {}, read = () => {};
  const saving = new Promise<void>((done) => { saved = done; }), reading = new Promise<void>((done) => { read = done; });
  await open(page, s, { routes: { [`PUT ${at}/orders/o1/inspection`]: async (r: Request) => { await saving; return save(r); }, [`GET ${at}/open`]: async (r: Request) => { if (new URL(r.url()).searchParams.get("page")) await reading; return list(r); } } });
  const more = page.getByRole("button", { name: /Show more|Loading/ });
  await row(page, "o1").getByRole("button", { name: "Lost" }).click();
  await expect(more).toBeDisabled();
  saved();
  await expect(more).toBeEnabled();
  await more.click();
  await expect(row(page, "o2").getByRole("button", { name: "Lost" })).toBeDisabled();
  read();
  await expect(row(page, "o2").getByRole("button", { name: "Lost" })).toBeEnabled();
  await expect(page.locator("[data-order]")).toHaveCount(26);
});

test("a link for one month shows that month, with a way to all of them", async ({ page }) => {
  const s = server([]);
  await open(page, s, { path: `${URL_}&month=2026-02` });
  await expect(page.getByText("Every returned order of February 2026 has an answer.")).toBeVisible();
  expect(s.asked.at(-1)).toBe("from=2026-02-01&to=2026-02-28&limit=25");
  await page.getByRole("link", { name: "Show every month" }).click();
  await expect(page.getByText("When a customer returns something, the order shows here.")).toBeVisible();
  expect(s.asked.at(-1)).toBe("limit=25");
});

test("an analyst reads the list and gets no buttons; a refusal is said in words", async ({ page }) => {
  await open(page, server([order(1)]), { role: "ANALYST" });
  await expect(page.getByText("Only owners and admins can answer.")).toBeVisible();
  await expect(row(page, "o1")).toBeVisible();
  await expect(row(page, "o1").getByRole("button")).toHaveCount(0);
});

test("a role without money, and a list that fails to load", async ({ page }) => {
  const s = server([order(1)]);
  await open(page, s, { role: "VIEWER" });
  await expect(page.getByText("Not available for your role").first()).toBeVisible();
  await expect(page.locator("[data-order]")).toHaveCount(0);
  expect(s.asked).toEqual([]);
});

test("a list that fails can be asked again, and a refused answer changes nothing", async ({ page }) => {
  let down = true;
  const s = server([order(1)]), list = s.routes[`GET ${at}/open`] as (r: Request) => unknown;
  await open(page, s, { routes: { [`GET ${at}/open`]: (r: Request) => (down ? { status: 500, json: { message: "The server is busy." } } : list(r)), [`PUT ${at}/orders/o1/inspection`]: { status: 403, json: { message: "Your role cannot change this." } } } });
  await expect(page.getByRole("alert").filter({ hasText: "Could not load your returned orders" })).toBeVisible();
  down = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await row(page, "o1").getByRole("button", { name: "Lost" }).click();
  await expect(row(page, "o1").getByRole("alert")).toBeVisible();
  await expect(row(page, "o1").locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "1 returned order needs an answer" })).toBeVisible();
});

test("on a phone nothing scrolls sideways and every control is big enough", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page, server([order(1, { name: "#1001-EXCHANGE-2026-LONG-NAME", items: [{ title: "Hand embroidered oversized Egyptian cotton galabeya with pockets", sku: "GALABEYA-COTTON-XXL-WHITE-001", returnedUnits: 2, restockedUnits: 0 }] })]));
  await row(page, "o1").getByRole("button", { name: /Add what the return cost you/ }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  for (const b of await page.getByTestId("returns-to-check").locator("button, a, input, select").all()) expect((await b.boundingBox())!.height, await b.innerText()).toBeGreaterThanOrEqual(44);
});

for (const known of [true, false]) test(`Money ${known ? "says nothing while every return has an answer" : "names open returns beside a net profit it cannot know, and leads here"}`, async ({ page }) => {
  const body = financeBody("known", "week") as { metrics: Record<string, Row> };
  if (!known) for (const key of ["returnLoss", "netProfit"]) body.metrics[key] = { ...(body.metrics[key] ?? body.metrics.netRevenue), value: null, state: "UNKNOWN", previous: null, change: null };
  await open(page, server([order(1)]), { path: "/app/finance", routes: { "GET /v1/stores/store_test_1/business-performance/money": { json: body } } });
  await expect(page.getByTestId("costs-row")).toBeVisible();
  const note = page.getByTestId("open-returns-note");
  if (known) { await expect(note).toHaveCount(0); await expect(page.getByRole("link", { name: "Check these returns" })).toHaveCount(0); return; }
  await expect(note).toContainText("Some returned orders have no answer yet, so what they cost you and your net profit are not known.");
  await expect(page.getByTestId("costs-return-fees").getByRole("link", { name: "Check these returns" })).toBeVisible();
  await note.getByRole("link", { name: "Check these returns" }).click();
  await expect(row(page, "o1")).toBeVisible();
});

/* The setting: what is said before it is switched on, what it leaves to answer, and the orders it counts. */
const setting = (on: boolean) => ({ backInStockUnlessLost: on, updatedAt: on ? "2026-12-25T10:00:00Z" : null });
function withSetting() {
  let on = false;
  const puts: unknown[] = [];
  const base = server([order(1), order(2)]);
  const list = () => (on ? [{ ...order(2), state: "COURIER_FEE_NOT_KNOWN" }, { ...order(1), state: "BY_SETTING" }] : [{ ...order(1), state: "NOT_CHECKED" }, { ...order(2), state: "NOT_CHECKED" }]);
  Object.assign(base.routes, {
    [`GET ${at}/open`]: () => ({ json: { total: 2, page: 1, limit: 25, hasMore: false, counts: on ? { unknown: 1, bySetting: 1 } : { unknown: 2, bySetting: 0 }, orders: list() } }),
    [`GET ${at}/setting`]: () => ({ json: setting(on) }),
    [`PUT ${at}/setting`]: (r: Request) => { puts.push(r.postDataJSON()); on = (r.postDataJSON() as { backInStockUnlessLost: boolean }).backInStockUnlessLost; return { json: setting(on) }; },
  });
  return { ...base, puts };
}

test("the setting says what it does before it is switched on, and leaves its orders to be marked as lost", async ({ page }) => {
  const s = withSetting();
  await open(page, s);
  const card = page.getByTestId("return-setting");
  await expect(card).toContainText("Off. Every return waits for your answer.");
  await expect(page.getByRole("heading", { name: "2 returned orders need an answer" })).toBeVisible();
  await card.getByRole("button", { name: "Switch it on…" }).click();
  const before = page.getByRole("group", { name: "Before you switch this on" });
  await expect(before.getByRole("listitem")).toHaveCount(4);
  await expect(before).toContainText("every month, past ones too");
  await expect(before).toContainText("does not bring back product cost");
  await before.getByRole("button", { name: "Cancel" }).click();
  expect(s.puts).toEqual([]);
  await card.getByRole("button", { name: "Switch it on…" }).click();
  await page.getByRole("button", { name: "Switch it on", exact: true }).click();
  await expect(card).toContainText("On. A return you have not answered counts as back in stock");
  await expect(page.getByRole("heading", { name: "1 returned order needs an answer" })).toBeVisible();
  await expect(page.getByTestId("by-setting-count")).toHaveText("1 order counts as back in stock by your setting.");
  await expect(row(page, "o1").getByTestId("row-state")).toContainText("by your setting. Not checked by anyone.");
  await expect(row(page, "o2").getByTestId("row-state")).toContainText("so it waits for your answer");
  // An order the setting counts can still be marked as lost, and does not change how many need an answer.
  await row(page, "o1").getByRole("button", { name: "Lost" }).click();
  await expect(row(page, "o1").getByRole("status")).toContainText("Saved as lost.");
  await expect(page.getByRole("heading", { name: "1 returned order needs an answer" })).toBeVisible();
  // Once answered it is no longer counted by the setting.
  await expect(page.getByTestId("by-setting-count")).toHaveCount(0);
  await card.getByRole("button", { name: "Switch it off" }).click();
  await expect(card).toContainText("Off.");
  expect(s.puts).toEqual([{ backInStockUnlessLost: true }, { backInStockUnlessLost: false }]);
});

test("an analyst sees the setting and cannot change it; a server without it shows nothing", async ({ page }) => {
  await open(page, withSetting(), { role: "ANALYST" });
  await expect(page.getByTestId("return-setting")).toContainText("Only owners and admins can change this.");
  await expect(page.getByTestId("return-setting").getByRole("button")).toHaveCount(0);
  await page.unroute("**/*");
  await open(page, server([order(1)]));
  await expect(row(page, "o1")).toBeVisible();
  await expect(page.getByTestId("return-setting")).toHaveCount(0);
});

test("the page starts with how many wait for an answer, and the count follows each answer", async ({ page }) => {
  await open(page, server([order(1), order(2)]));
  const waiting = page.getByTestId("returns-figures").locator(".mx-metric").first();
  await expect(waiting).toContainText("Waiting for your answer2");
  await row(page, "o1").getByRole("button", { name: "Lost" }).click();
  await expect(waiting).toContainText("Waiting for your answer1");
});
