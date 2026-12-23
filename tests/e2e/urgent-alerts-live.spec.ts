import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Settings > Notifications: which urgent alerts are emailed, the quiet hours and the last ones (AHM-299). */
const scope = "/v1/stores/store_test_1";
const alerts = (over: Record<string, unknown> = {}) => ({ enabled: true, settings: { adsNoOrders: true, adFunds: true, refusals: false, guardrails: true, quietFromHour: 23, quietToHour: 8 }, recent: [{ id: "u1", type: "AD_FUNDS", headline: "TikTok shop has less than a day of ad spend left", detail: null, screen: "Ads", status: "SENT", createdAt: "2026-12-22T09:05:00Z", sentAt: "2026-12-22T09:06:00Z" }], recentRestricted: false, ...over });
async function open(page: Page, role: string, answer: unknown, extra: Record<string, unknown> = {}) {
  await setupApproved(page, { "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } }, [`GET ${scope}/feature-flags`]: { json: { flags: { "business-alerts": true } } }, [`GET ${scope}/urgent-alerts`]: answer, ...extra } as never);
  await page.goto("/app/settings");
  await goLive(page);
  await expect(page.getByTestId("notifications-card")).toBeVisible();
}

test("an owner turns one alert on and changes the quiet hours: only what changed is sent", async ({ page }) => {
  const sent: unknown[] = [];
  await open(page, "OWNER", { json: alerts() }, { [`PUT ${scope}/urgent-alerts/settings`]: (r: { postDataJSON(): unknown }) => { sent.push(r.postDataJSON()); return { json: {} }; } });
  const card = page.getByTestId("urgent-alerts");
  const refusals = card.getByRole("switch", { name: "Many refused parcels" });
  await expect(refusals).toHaveAttribute("aria-checked", "false");
  await refusals.click();
  await expect(refusals).toHaveAttribute("aria-checked", "true");
  await expect(card.getByTestId("urgent-message")).toHaveText("Saved.");
  await expect(card.getByTestId("quiet-note")).toContainText("from 23:00 to 08:00");
  await card.getByLabel("Quiet from").selectOption("8");
  await expect(card.getByTestId("quiet-note")).toContainText("No quiet time");
  expect(sent).toEqual([{ refusals: true }, { quietFromHour: 8 }]);
  await expect(card.getByTestId("urgent-recent")).toContainText("Emailed");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("a save that is refused goes back to what is stored and says so", async ({ page }) => {
  await open(page, "ADMIN", { json: alerts() }, { [`PUT ${scope}/urgent-alerts/settings`]: { status: 403, json: { code: "FORBIDDEN", message: "Forbidden" } } });
  const funds = page.getByRole("switch", { name: "Ad money running out" });
  await funds.click();
  await expect(page.getByTestId("urgent-message")).toContainText("Only owners and admins");
  await expect(funds).toHaveAttribute("aria-checked", "true");
});

test("a Viewer can read it, cannot change it, and is told money alerts are left out", async ({ page }) => {
  await open(page, "VIEWER", { json: alerts({ recent: [], recentRestricted: true }) });
  const card = page.getByTestId("urgent-alerts");
  await expect(card.getByRole("switch", { name: "Ad money running out" })).toBeDisabled();
  await expect(card.getByLabel("Quiet from")).toBeDisabled();
  await expect(card).toContainText("Alerts about money are not shown for your role.");
});

test("a server without urgent alerts leaves the card as it was", async ({ page }) => {
  await open(page, "OWNER", { status: 404, json: { code: "NOT_FOUND", message: "x" } });
  await expect(page.getByRole("switch", { name: "Business alerts" })).toBeEnabled();
  await expect(page.getByTestId("urgent-alerts")).toHaveCount(0);
});
