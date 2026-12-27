import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Settings > General > Report emails: one field and two switches, the same schedules as the weekly and monthly review on the Reports page. */
const path = "/v1/stores/store_test_1/report-schedules/emails";
const off = { on: false, scheduleId: null, nextSendAt: null, lastResult: null };
const on = { on: true, scheduleId: "s1", nextSendAt: "2026-12-14T13:00:00.000Z", lastResult: "SENT" };
const state = (over: Record<string, unknown> = {}) => ({ canSend: true, emails: [], unsubscribed: [], weekly: off, monthly: off, ...over });
async function open(page: Page, routes: Record<string, unknown>, role = "OWNER") {
  await setupApproved(page, { "GET /v1/stores": { json: { stores: [{ ...testStore, role, ianaTimezone: "America/New_York" }] } }, ...routes } as never);
  await page.goto("/app/settings");
  await goLive(page);
  await expect(page.getByTestId("notifications-card")).toBeVisible();
}

test("a merchant types an email, turns on every week, and sees when the next one goes out in store time", async ({ page }) => {
  let now = state(); const sent: unknown[] = [];
  await open(page, { [`GET ${path}`]: () => ({ json: now }), [`PUT ${path}`]: (r: { postDataJSON(): { emails: string[] } }) => { const b = r.postDataJSON(); sent.push(b); now = state({ emails: b.emails, weekly: { ...on, lastResult: null } }); return { json: now }; } });
  const card = page.getByTestId("report-emails-card"), field = card.getByLabel("Send to"), save = card.getByRole("button", { name: "Save" });
  await expect(save).toBeDisabled();
  await field.fill("not an email");
  await save.click();
  await expect(card.getByRole("alert")).toContainText("not email addresses");
  await field.fill("Me@Example.com, partner@example.com");
  await save.click();
  // Nothing is made on the server yet, so an address with no report has nowhere to go.
  await expect(card.getByRole("alert")).toHaveText("Turn on every week or every month, so there is a report to send.");
  expect(sent).toEqual([]);
  await card.getByRole("switch", { name: "Every week" }).click();
  await expect(card.getByTestId("report-emails-weekly")).toContainText("Will be on after you save.");
  await save.click();
  await expect.poll(() => sent).toEqual([{ emails: ["me@example.com", "partner@example.com"], weekly: true, monthly: false }]);
  await expect(card.getByTestId("report-emails-weekly")).toContainText("Next one: Monday, Dec 14, 8:00 AM, store time");
  await expect(card.getByRole("status")).toHaveText("Saved.");
  await expect(card.getByRole("link")).toHaveAttribute("href", "/app/reports?tab=scheduled");
});

test("the last result, the people who asked not to get it, and a server that cannot send are all said", async ({ page }) => {
  await open(page, { [`GET ${path}`]: { json: state({ canSend: false, emails: ["me@example.com"], unsubscribed: ["old@example.com"], weekly: { ...on, lastResult: "FAILED" }, monthly: on }) } });
  const card = page.getByTestId("report-emails-card");
  await expect(card.getByTestId("report-emails-cannot-send")).toContainText("Email sending is not set up on the server yet");
  await expect(card.getByTestId("report-emails-unsubscribed")).toHaveText("old@example.com asked not to get these emails, so nothing is sent there.");
  await expect(card.getByTestId("report-emails-weekly")).toContainText("Failed");
  await expect(card.getByTestId("report-emails-weekly")).not.toContainText("Next one");
  await expect(card.getByTestId("report-emails-monthly")).toContainText("Sent");
});

test("an analyst reads it and cannot change it", async ({ page }) => {
  await open(page, { [`GET ${path}`]: { json: state({ emails: ["me@example.com"], weekly: on }) } }, "ANALYST");
  const card = page.getByTestId("report-emails-card");
  await expect(card.getByLabel("Send to")).toBeDisabled();
  await expect(card.getByRole("switch", { name: "Every week" })).toBeDisabled();
  await expect(card.getByTestId("report-emails-locked")).toHaveText("Only owners and admins can change this.");
  await expect(card.getByRole("button", { name: "Save" })).toHaveCount(0);
});

test("a server without report emails shows no card", async ({ page }) => {
  await open(page, { [`GET ${path}`]: { status: 404, json: { message: "Not found", code: "NOT_FOUND" } } });
  await expect(page.getByTestId("report-emails-card")).toHaveCount(0);
});

test("a merchant can see the email before it is sent, in a frame where nothing can run", async ({ page }) => {
  const asked: string[] = [];
  await open(page, { [`GET ${path}`]: { json: state({ emails: ["me@example.com"], weekly: on }) }, [`GET ${path}/preview`]: (r: { url(): string }) => { asked.push(new URL(r.url()).search); return { json: { report: "weekly", period: { from: "2026-12-07", to: "2026-12-13" }, subject: "Your week: 3 things to do", text: "x", html: "<h1>Hello store</h1><a href='/app/settings' target='_self'>Open Metrico</a><script>parent.document.title='x'</script>", content: {} } }; } });
  await page.getByRole("button", { name: "See the weekly email" }).click();
  const d = page.getByRole("dialog", { name: "Your weekly email" });
  await expect(d).toContainText("Your week: 3 things to do");
  await expect(d.locator("iframe")).toHaveAttribute("sandbox", "");
  await expect(d.frameLocator("iframe").getByRole("heading")).toHaveText("Hello store");
  // A link in it does nothing: the email stays.
  await d.frameLocator("iframe").getByRole("link", { name: "Open Metrico" }).click();
  await page.waitForTimeout(400);
  await expect(d.frameLocator("iframe").getByRole("heading")).toHaveText("Hello store");
  await expect(d).toContainText("Nothing was sent");
  expect(asked[0]).toBe("?report=weekly");
});

test("a viewer cannot see money, so there is no email to open", async ({ page }) => {
  await open(page, { [`GET ${path}`]: { json: state({ weekly: on }) } }, "VIEWER");
  await expect(page.getByTestId("report-emails-card")).toBeVisible();
  await expect(page.getByRole("button", { name: /See the .* email/ })).toHaveCount(0);
});
