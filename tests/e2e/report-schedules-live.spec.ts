import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

const scope = "/v1/stores/store_test_1/report-schedules";
const member = (id: string, name: string, email: string) => ({ id: `rc-${id}`, kind: "MEMBER", userId: id, name, email, unsubscribed: false });
const outside = (email: string, unsubscribed = false) => ({ id: `rc-${email}`, kind: "EXTERNAL", userId: null, name: null, email, unsubscribed });
const sched = (id: string, over: Record<string, unknown> = {}) => ({
  id, reportType: "WEEKLY_BUSINESS_REVIEW", title: "Weekly business review", frequency: "WEEKLY", weekday: 1, dayOfMonth: null, sendTime: "08:00", timezone: "UTC", format: "EMAIL_PDF", enabled: true,
  nextSendAt: "2026-12-14T08:00:00.000Z", lastRunAt: "2026-12-07T08:00:00.000Z", lastResult: "SENT", lastError: null, recipients: [member("u1", "Mona", "mona@example.test"), outside("buyer@example.test", true)], ...over,
});

async function open(page: Page, routes: Record<string, unknown> = {}, role = "OWNER") {
  await setupApproved(page, { [`GET ${scope}`]: { json: { schedules: [sched("s1")] } }, "GET /v1/stores": { json: { stores: [{ id: "store_test_1", name: "Test store", currencyCode: "EGP", ianaTimezone: "UTC", role, shopifyConnection: { status: "ACTIVE" } }] } }, ...routes } as never);
  await page.goto("/app/reports");
  await goLive(page);
  await page.goto("/app/reports?tab=scheduled");
  await expect(page.getByTestId("schedules-live")).toBeVisible();
}

test("each schedule says when it sends, to whom, what the period is and when it sends next in store time", async ({ page }) => {
  await open(page);
  const s = page.getByTestId("schedule-s1");
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  await expect(s).toContainText("Every Monday at 08:00");
  await expect(s).toContainText("PDF attached");
  await expect(s).toContainText("Covers the 7 days before the send day.");
  await expect(s).toContainText("1 member, 1 outside address");
  await expect(page.getByTestId("next-s1")).toContainText("Mon, Dec 14");
  await expect(page.getByTestId("next-s1")).toContainText("store time");
  await expect(page.getByTestId("result-s1")).toHaveText("Sent");
  await expect(s.getByLabel("Recipients of Weekly business review")).toContainText("Mona (mona@example.test)");
  await expect(s.getByLabel("Recipients of Weekly business review")).toContainText("buyer@example.test · unsubscribed");
});

test("a failed send is red with its reason, a partial one is named, and a blocked one says nothing was sent and why", async ({ page }) => {
  await open(page, { [`GET ${scope}`]: { json: { schedules: [
    sched("f", { lastResult: "FAILED", lastError: "The email service refused the message after 5 attempts." }),
    sched("p", { lastResult: "SENT_PARTIAL", lastError: null }),
    sched("b", { lastResult: "SKIPPED_BLOCKED", lastError: "Shopify has never synced." }),
    sched("n", { lastResult: null, lastRunAt: null }),
  ] } } });
  await expect(page.getByTestId("result-f")).toHaveText("Failed");
  await expect(page.getByTestId("result-detail-f")).toContainText("The email service refused the message after 5 attempts.");
  await expect(page.getByTestId("result-p")).toHaveText("Partial");
  await expect(page.getByTestId("result-b")).toHaveText("Skipped: not enough data");
  await expect(page.getByTestId("result-detail-b")).toContainText("Shopify has never synced.");
  await expect(page.getByTestId("result-n")).toHaveText("Not sent yet");
});

test("a paused schedule has no next send, and pause and resume send only the enabled flag", async ({ page }) => {
  const bodies: unknown[] = [];
  let paused = false;
  await open(page, {
    [`GET ${scope}`]: () => ({ json: { schedules: [sched("s1", paused ? { enabled: false, nextSendAt: null } : {})] } }),
    [`PATCH ${scope}/s1`]: (r: { postData(): string | null }) => { bodies.push(JSON.parse(r.postData() ?? "{}")); paused = !paused; return { json: sched("s1") }; },
  });
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByTestId("schedule-s1")).toHaveAttribute("data-enabled", "false");
  await expect(page.getByTestId("next-s1")).toContainText("Paused");
  await expect(page.getByTestId("schedule-s1")).toContainText("Paused");
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByTestId("schedule-s1")).toHaveAttribute("data-enabled", "true");
  expect(bodies).toEqual([{ enabled: false }, { enabled: true }]);
});

test("a new schedule needs a recipient, rejects bad addresses, then sends the documented body", async ({ page }) => {
  const posts: Record<string, unknown>[] = [];
  await open(page, {
    "GET /v1/stores/store_test_1/members": { json: { members: [{ userId: "u1", name: "Mona", email: "mona@example.test", role: "OWNER" }, { userId: "u2", name: null, email: "omar@example.test", role: "MEMBER" }] } },
    [`POST ${scope}`]: (r: { postData(): string | null }) => { posts.push(JSON.parse(r.postData() ?? "{}")); return { status: 201, json: sched("s2") }; },
  });
  await page.getByRole("button", { name: "New schedule" }).click();
  const form = page.getByTestId("schedule-form");
  await form.getByRole("button", { name: "Save schedule" }).click();
  await expect(page.getByTestId("schedule-problem")).toContainText("Choose at least one person");
  await form.getByLabel("Outside email addresses").fill("good@example.test, nope");
  await form.getByRole("button", { name: "Save schedule" }).click();
  await expect(page.getByTestId("schedule-problem")).toContainText("nope");
  expect(posts).toHaveLength(0);
  await form.getByLabel("Outside email addresses").fill("Good@Example.test; good@example.test\nsecond@example.test");
  await form.getByLabel("Schedule report").selectOption("MONEY_SUMMARY");
  await form.getByLabel("Frequency").selectOption("MONTHLY");
  await form.getByLabel("Day of month").fill("31");
  await expect(form).toContainText("In shorter months it is sent on the last day.");
  await form.getByLabel("Send time").fill("09:30");
  await form.getByLabel("Link to the report (valid 30 days)").check();
  await form.getByLabel("Mona (mona@example.test)").check();
  await form.getByLabel("omar@example.test").check();
  await form.getByRole("button", { name: "Save schedule" }).click();
  await expect.poll(() => posts.length).toBe(1);
  expect(posts[0]).toEqual({ reportType: "MONEY_SUMMARY", frequency: "MONTHLY", weekday: null, dayOfMonth: 31, sendTime: "09:30", format: "EMAIL_LINK", memberUserIds: ["u1", "u2"], externalEmails: ["good@example.test", "second@example.test"] });
  await expect(page.getByTestId("schedules-notice")).toContainText("Schedule created.");
  await expect(page.getByTestId("schedule-form")).toHaveCount(0);
});

test("weekly sends the weekday and the server's reason is shown when it refuses (invalid, over the limit)", async ({ page }) => {
  const posts: Record<string, unknown>[] = [];
  let answer = 0;
  await open(page, {
    "GET /v1/stores/store_test_1/members": { status: 404, json: { message: "Not found" } },
    [`POST ${scope}`]: (r: { postData(): string | null }) => { posts.push(JSON.parse(r.postData() ?? "{}")); answer += 1; return answer === 1 ? { status: 400, json: { message: "Every member recipient must belong to this store", code: "REPORT_SCHEDULE_INVALID" } } : { status: 409, json: { message: "At most 20 scheduled reports per store", code: "REPORT_SCHEDULE_LIMIT" } }; },
  });
  await page.getByRole("button", { name: "New schedule" }).click();
  const form = page.getByTestId("schedule-form");
  await expect(form.getByTestId("members-unavailable")).toContainText("The team list could not be loaded");
  await form.getByLabel("Weekday").selectOption("5");
  await form.getByLabel("Outside email addresses").fill("a@example.test");
  await form.getByRole("button", { name: "Save schedule" }).click();
  await expect(page.getByTestId("schedule-problem")).toContainText("Every member recipient must belong to this store");
  expect(posts[0]).toMatchObject({ frequency: "WEEKLY", weekday: 5, dayOfMonth: null, memberUserIds: [], externalEmails: ["a@example.test"] });
  await form.getByRole("button", { name: "Save schedule" }).click();
  await expect(page.getByTestId("schedule-problem")).toContainText("At most 20 scheduled reports per store");
});

test("editing keeps the members already on the schedule even when the team list is not available", async ({ page }) => {
  const patches: Record<string, unknown>[] = [];
  await open(page, {
    "GET /v1/stores/store_test_1/members": { status: 404, json: { message: "Not found" } },
    [`PATCH ${scope}/s1`]: (r: { postData(): string | null }) => { patches.push(JSON.parse(r.postData() ?? "{}")); return { json: sched("s1") }; },
  });
  await page.getByRole("button", { name: "Edit" }).click();
  const form = page.getByTestId("schedule-form");
  await expect(form.getByLabel("Mona (mona@example.test)")).toBeChecked();
  await expect(form.getByLabel("Outside email addresses")).toHaveValue("buyer@example.test");
  await form.getByLabel("Send time").fill("07:15");
  await form.getByRole("button", { name: "Save schedule" }).click();
  await expect.poll(() => patches.length).toBe(1);
  expect(patches[0]).toMatchObject({ sendTime: "07:15", memberUserIds: ["u1"], externalEmails: ["buyer@example.test"], weekday: 1 });
  await expect(page.getByTestId("schedules-notice")).toContainText("Schedule saved.");
});

test("Send now queues one delivery, Delete asks first, and the history lists each delivery", async ({ page }) => {
  const calls: string[] = [];
  await open(page, {
    [`POST ${scope}/s1/run`]: () => { calls.push("run"); return { status: 202, json: { queued: true } }; },
    [`DELETE ${scope}/s1`]: () => { calls.push("delete"); return { json: { deleted: true } }; },
    [`GET ${scope}/s1/deliveries`]: { json: { deliveries: [
      { id: "d1", dueAt: "2026-12-07T08:00:00.000Z", status: "FAILED", attempts: 5, result: "FAILED", lastError: "Provider refused", reportId: null, periodFrom: "2026-11-30", periodTo: "2026-12-06", finishedAt: null },
      { id: "d2", dueAt: "2026-11-30T08:00:00.000Z", status: "SENT", attempts: 1, result: "SENT", lastError: null, reportId: "r1", periodFrom: "2026-11-23", periodTo: "2026-11-29", finishedAt: null },
    ] } },
  });
  await page.getByRole("button", { name: "Send Weekly business review now" }).click();
  await expect(page.getByTestId("schedules-notice")).toContainText("Queued");
  expect(calls).toEqual(["run"]);
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.getByTestId("delivery-d1")).toContainText("Failed · Failed · 5 attempts · covers Nov 30 to Dec 6, 2026 · Provider refused");
  await expect(page.getByTestId("delivery-d2")).toContainText("1 attempt");
  page.once("dialog", (d) => void d.dismiss());
  await page.getByRole("button", { name: "Delete Weekly business review" }).click();
  expect(calls).toEqual(["run"]);
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Delete Weekly business review" }).click();
  await expect.poll(() => calls).toEqual(["run", "delete"]);
});

test("members can read schedules but not add, change, pause, send or delete", async ({ page }) => {
  await open(page, {}, "MEMBER");
  await expect(page.getByTestId("schedules-readonly")).toBeVisible();
  for (const name of ["New schedule", "Edit", "Pause", "Resume"]) await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Send .* now/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "History" })).toBeVisible();
});

test("an empty list and a failed load are different states, and the failure can be retried", async ({ page }) => {
  let fail = true;
  await open(page, { [`GET ${scope}`]: () => (fail ? { status: 500, json: { message: "Could not read schedules", code: "INTERNAL" } } : { json: { schedules: [] } }) });
  await expect(page.getByText("Could not read schedules")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).last().click();
  await expect(page.getByText("No scheduled reports")).toBeVisible();
});

test("the unsubscribe page does it with a POST, no sign-in, and says so; repeating is harmless", async ({ page }) => {
  const seen: { method: string; url: string; auth: string | undefined }[] = [];
  await page.route("**/v1/public/report-schedules/unsubscribe/**", async (route) => { const r = route.request(); seen.push({ method: r.method(), url: r.url(), auth: r.headers()["authorization"] }); await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ unsubscribed: true }) }); });
  await page.goto("/unsubscribe/reports/tok_abc");
  await expect(page.getByTestId("unsubscribe-done")).toContainText("You will no longer receive this report");
  expect(seen[0].method).toBe("POST");
  expect(seen[0].url).toContain("/v1/public/report-schedules/unsubscribe/tok_abc");
  expect(seen[0].auth).toBeUndefined();
  await page.reload();
  await expect(page.getByTestId("unsubscribe-done")).toBeVisible();
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toContain("noindex");
  expect(await page.locator('meta[name="referrer"]').getAttribute("content")).toBe("no-referrer");
});

test("an unknown unsubscribe link is said plainly, and a network failure is retryable without claiming success", async ({ page }) => {
  await page.route("**/v1/public/report-schedules/unsubscribe/bad", (route) => route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ message: "not found" }) }));
  await page.goto("/unsubscribe/reports/bad");
  await expect(page.getByTestId("unsubscribe-invalid")).toContainText("This link is not valid");
  await expect(page.getByTestId("unsubscribe-done")).toHaveCount(0);
  let fail = true;
  await page.route("**/v1/public/report-schedules/unsubscribe/net", (route) => (fail ? route.abort() : route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ unsubscribed: true }) })));
  await page.goto("/unsubscribe/reports/net");
  await expect(page.getByTestId("unsubscribe-failed")).toContainText("Nothing has changed yet");
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("unsubscribe-done")).toBeVisible();
});

/* AHM-294 ready-made reports */
const tmpl = (key: string, title: string, over: Record<string, unknown> = {}) => ({ key, title, description: `${title} description`, reportType: "X", frequency: "DAILY", weekday: null, dayOfMonth: null, sendTime: "08:00", format: "EMAIL_PDF", needsCourier: false, available: true, unavailableReason: null, ...over });
const templates = { courierConnected: false, templates: [tmpl("MORNING_PROFIT_BRIEF", "Morning profit brief"), tmpl("WEEKLY_REFUSAL_WATCH", "Weekly refusal watch", { needsCourier: true, available: false, unavailableReason: "Needs a courier" })] };

test("ready-made reports turn on and send a sample; one that needs a courier stays off and says why", async ({ page }) => {
  const calls: string[] = [];
  await open(page, {
    [`GET ${scope}/templates`]: { json: templates },
    [`POST ${scope}/templates/MORNING_PROFIT_BRIEF/turn-on`]: () => { calls.push("on"); return { status: 201, json: sched("s9") }; },
    [`POST ${scope}/templates/MORNING_PROFIT_BRIEF/sample`]: () => { calls.push("sample"); return { status: 202, json: { sent: true, to: "you", period: null } }; },
  });
  const box = page.getByTestId("report-templates");
  const off = box.locator("li[data-template='WEEKLY_REFUSAL_WATCH']");
  await expect(off.getByTestId("template-reason-WEEKLY_REFUSAL_WATCH")).toHaveText("Needs a courier");
  await expect(off.getByRole("button", { name: "Turn on" })).toBeDisabled();
  const on = box.locator("li[data-template='MORNING_PROFIT_BRIEF']");
  await on.getByRole("button", { name: "Email me a sample" }).click();
  await expect(page.getByTestId("templates-notice")).toContainText("sample is on its way");
  await on.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByTestId("templates-notice")).toContainText("Turned on");
  expect(calls).toEqual(["sample", "on"]);
});

test("only the weekly and monthly review are recommended, first; Turn on lets you pick the day and time, and the choice is saved on the new schedule", async ({ page }) => {
  const calls: string[] = [];
  const patches: Record<string, unknown>[] = [];
  const all = { courierConnected: false, templates: [tmpl("MORNING_PROFIT_BRIEF", "Morning profit brief"), tmpl("MONTHLY_REVIEW", "Monthly review", { frequency: "MONTHLY", dayOfMonth: 1, sendTime: "04:00" }), tmpl("DAILY_BRIEF", "Daily brief"), tmpl("WEEKLY_REVIEW", "Weekly review", { frequency: "WEEKLY", weekday: 7, sendTime: "04:00" })] };
  await open(page, {
    [`GET ${scope}/templates`]: { json: all },
    [`POST ${scope}/templates/WEEKLY_REVIEW/turn-on`]: () => { calls.push("on"); return { status: 201, json: sched("s9") }; },
    [`PATCH ${scope}/s9`]: (r: { postDataJSON(): Record<string, unknown> }) => { patches.push(r.postDataJSON()); return { json: sched("s9") }; },
    [`POST ${scope}/templates/WEEKLY_REVIEW/sample`]: () => { calls.push("sample"); return { status: 202, json: { sent: true, to: "you", period: null } }; },
  });
  const box = page.getByTestId("report-templates");
  await expect(box.locator("li").nth(0)).toHaveAttribute("data-template", "WEEKLY_REVIEW");
  await expect(box.locator("li").nth(1)).toHaveAttribute("data-template", "MONTHLY_REVIEW");
  await expect(box.locator("li[data-recommended='true']")).toHaveCount(2);
  await expect(box.locator("li[data-template='DAILY_BRIEF']")).not.toContainText("Recommended");
  const w = box.locator("li[data-template='WEEKLY_REVIEW']");
  await expect(w.getByLabel("Weekly review day")).toHaveValue("7");
  await expect(w.getByLabel("Weekly review time")).toHaveValue("04:00");
  await expect(w.getByTestId("template-week-note-WEEKLY_REVIEW")).toContainText("Sunday to Saturday");
  await w.getByRole("button", { name: "Email me a sample" }).click();
  await w.getByLabel("Weekly review day").selectOption("1");
  await w.getByLabel("Weekly review time").fill("06:30");
  await w.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByTestId("templates-notice")).toContainText("Turned on");
  expect(patches).toEqual([{ sendTime: "06:30", weekday: 1 }]);
  expect(calls).toEqual(["sample", "on"]);
});

test("the schedule form offers the new report types", async ({ page }) => {
  await open(page, { [`GET ${scope}/templates`]: { json: templates } });
  await page.getByRole("button", { name: "New schedule" }).click();
  const options = await page.getByLabel("Schedule report").locator("option").allTextContents();
  expect(options).toEqual(expect.arrayContaining(["Daily brief", "Weekly review", "Monthly review"]));
});

test("outside recipients are checked before anything is turned on, then saved on the new schedule", async ({ page }) => {
  const calls: string[] = [];
  const patches: Record<string, unknown>[] = [];
  const all = { courierConnected: false, templates: [tmpl("WEEKLY_REVIEW", "Weekly review", { frequency: "WEEKLY", weekday: 7, sendTime: "04:00" }), tmpl("MONTHLY_REVIEW", "Monthly review", { frequency: "MONTHLY", dayOfMonth: 1, sendTime: "04:00" })] };
  await open(page, {
    [`GET ${scope}/templates`]: { json: all },
    [`POST ${scope}/templates/WEEKLY_REVIEW/turn-on`]: () => { calls.push("on"); return { status: 201, json: sched("s9") }; },
    [`PATCH ${scope}/s9`]: (r: { postDataJSON(): Record<string, unknown> }) => { patches.push(r.postDataJSON()); return { json: sched("s9") }; },
  });
  const w = page.getByTestId("report-templates").locator("li[data-template='WEEKLY_REVIEW']");
  await expect(w.getByTestId("template-outside-WEEKLY_REVIEW")).toContainText("unsubscribe link");
  await w.getByLabel("Weekly review outside recipients").fill("bookkeeper@example.com, not-an-email");
  await w.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByTestId("templates-notice")).toContainText("not an email address");
  expect(calls).toEqual([]);
  await w.getByLabel("Weekly review outside recipients").fill("bookkeeper@example.com, Agency@Example.com bookkeeper@example.com");
  await w.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByTestId("templates-notice")).toContainText("Turned on");
  expect(calls).toEqual(["on"]);
  expect(patches).toEqual([{ externalEmails: ["bookkeeper@example.com", "agency@example.com"] }]);
});

test("more than ten outside people is refused", async ({ page }) => {
  const all = { courierConnected: false, templates: [tmpl("WEEKLY_REVIEW", "Weekly review", { frequency: "WEEKLY", weekday: 7, sendTime: "04:00" })] };
  await open(page, { [`GET ${scope}/templates`]: { json: all } });
  const w = page.getByTestId("report-templates").locator("li[data-template='WEEKLY_REVIEW']");
  await w.getByLabel("Weekly review outside recipients").fill(Array.from({ length: 11 }, (_, i) => `p${i}@example.com`).join(", "));
  await w.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByTestId("templates-notice")).toContainText("up to 10");
});

test("a Viewer cannot be picked for a report, and one already on it is said to be skipped and can be taken off", async ({ page }) => {
  const bodies: Record<string, unknown>[] = [];
  await open(page, {
    "GET /v1/stores/store_test_1/members": { json: { members: [{ userId: "u1", name: "Mona", email: "mona@example.test", role: "OWNER" }, { userId: "u2", name: "Omar", email: "omar@example.test", role: "VIEWER" }, { userId: "u3", name: "Sara", email: "sara@example.test", role: "VIEWER" }] } },
    [`GET ${scope}`]: { json: { schedules: [sched("s1", { recipients: [member("u1", "Mona", "mona@example.test"), member("u2", "Omar", "omar@example.test")] })] } },
    [`PATCH ${scope}/s1`]: (r: { postData(): string | null }) => { bodies.push(JSON.parse(r.postData() ?? "{}")); return { json: sched("s1") }; },
  });
  const to = page.getByRole("list", { name: "Recipients of Weekly business review" }).getByRole("listitem");
  await expect(to).toHaveText(["Mona (mona@example.test)", "Omar (omar@example.test) · skipped, because Viewers can't see money"]);
  await page.getByRole("button", { name: "Edit" }).click();
  const form = page.getByTestId("schedule-form");
  await expect(form.getByRole("checkbox", { name: /^Sara/ })).toBeDisabled();
  await expect(form.getByTestId("member-picker")).toContainText("Viewers can't see money");
  await form.getByRole("checkbox", { name: /^Omar/ }).uncheck();
  await form.getByRole("button", { name: "Save schedule" }).click();
  await expect.poll(() => bodies.length).toBe(1);
  expect(bodies[0]!.memberUserIds).toEqual(["u1"]);
});

test("ready-made reports stand under the headings of the server; one that needs an ad account says so and leads to Connections", async ({ page }) => {
  const list = [tmpl("DAILY_BRIEF", "Daily brief", { group: "BUSINESS" }), tmpl("WEEKLY_REVIEW", "Weekly review", { group: "BUSINESS", frequency: "WEEKLY", weekday: 7 }), tmpl("MONTH_END_PACK", "Month-end pack", { group: "MONEY", reportType: "MONTH_END_PACK", frequency: "MONTHLY", dayOfMonth: 1 }), tmpl("ADS_REPORT", "Ads report", { group: "ADS", needsAds: true, available: false, unavailableReason: "Needs an ad account" }), tmpl("SOMETHING_NEW", "Something new", { group: "NEW_GROUP" })];
  await open(page, { [`GET ${scope}/templates`]: { json: { courierConnected: false, templates: list } } });
  const box = page.getByTestId("report-templates");
  await expect(box.getByRole("heading", { level: 3 })).toHaveText(["Your business", "Money", "Ads", "More"]);
  await expect(box.getByRole("list", { name: "Ready-made reports: Your business" }).locator("li[data-template]").first()).toHaveAttribute("data-template", "WEEKLY_REVIEW");
  const ads = box.locator('li[data-template="ADS_REPORT"]');
  await expect(ads).toContainText("Needs an ad account");
  await expect(ads.getByRole("link", { name: "Open Connections" })).toHaveAttribute("href", "/app/integrations");
  await expect(ads.getByRole("button", { name: "Turn on" })).toBeDisabled();
  await expect(box.getByLabel("Month-end pack outside recipients")).toBeVisible();
});

test("the month-end pack can only be sent every month", async ({ page }) => {
  await open(page, { "GET /v1/stores/store_test_1/feature-flags": { json: { flags: { "profit-and-loss": true } } } });
  await page.getByRole("button", { name: "New schedule" }).click();
  await page.getByLabel("Schedule report").selectOption("MONTH_END_PACK");
  await expect(page.getByLabel("Frequency").locator("option")).toHaveText(["Every month"]);
});
