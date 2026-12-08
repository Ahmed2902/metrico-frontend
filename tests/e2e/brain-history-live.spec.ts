import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* Settings > Business Brain: each saved section can show who changed it, when, and what changed. */
const scope = "/v1/stores/store_test_1";
const KEYS = { "brand-voice": "BRAND_VOICE", goals: "GOALS", rules: "RULES", notes: "NOTES", seasonality: "SEASONALITY", competitors: "COMPETITORS", "ad-policy": "AD_POLICY", personas: "PERSONAS", "product-facts": "PRODUCT_FACTS" } as const;
const EMPTY: Record<string, unknown> = { "brand-voice": { voice: "", tone: "" }, goals: { targetMarginPercent: null, targetCostPerOrder: null, targetRoas: null, monthlyRevenueTarget: null }, rules: { items: [] }, notes: { items: [] }, seasonality: { items: [] }, competitors: { items: [] }, "ad-policy": { approvedClaims: [], bannedWords: [] }, personas: { items: [] }, "product-facts": { items: [] } };

type Version = { version: number; value: unknown; previousValue: unknown; changedByUserId: string | null; changedAt: string };
async function open(page: Page, history: Record<string, Version[] | (() => { status: number; json: unknown })>, opts: { saved?: Record<string, number>; members?: unknown } = {}) {
  const calls: string[] = [];
  const saved = opts.saved ?? {};
  const routes: Record<string, (r: Request) => { status?: number; json: unknown }> = {
    [`GET ${scope}/business-brain`]: () => ({ json: { currencyCode: "EGP", sections: Object.fromEntries((Object.keys(KEYS) as (keyof typeof KEYS)[]).map((slug) => [KEYS[slug], { slug, value: EMPTY[slug], version: saved[slug] ?? 0, updatedAt: saved[slug] ? "2026-12-05T09:30:00Z" : null, updatedByUserId: null }])) } }),
    [`GET ${scope}/members`]: () => (opts.members as { status: number; json: unknown }) ?? { json: { members: [{ userId: "u1", name: "Mona Hassan", email: "mona@example.com", role: "OWNER" }, { userId: "u2", name: null, email: "sara@example.com", role: "ADMIN" }] } },
  };
  for (const slug of Object.keys(KEYS)) {
    routes[`GET ${scope}/business-brain/${slug}/history`] = (request) => {
      calls.push(`${slug}?${new URL(request.url()).searchParams.get("limit")}`);
      const h = history[slug];
      if (typeof h === "function") return h();
      return { json: { section: KEYS[slug as keyof typeof KEYS], slug, versions: h ?? [] } };
    };
  }
  await setupApproved(page, routes as never);
  await page.goto("/app/settings?tab=brain");
  await goLive(page);
  await expect(page.getByTestId("brain-live")).toBeVisible();
  return calls;
}

test("a section that was never saved has no history to open", async ({ page }) => {
  await open(page, {});
  await expect(page.getByTestId("brain-history-goals")).toHaveCount(0);
});

test("history is asked for only when it is opened, and lists who, when and what changed, newest first", async ({ page }) => {
  const calls = await open(page, {
    rules: [
      { version: 3, value: { items: [{ id: "a", text: "Never discount bundles or kits" }, { id: "c", text: "No weekend promos" }] }, previousValue: { items: [{ id: "a", text: "Never discount bundles" }, { id: "b", text: "Free shipping over 1000" }] }, changedByUserId: "u1", changedAt: "2026-12-05T09:30:00Z" },
      { version: 2, value: { items: [{ id: "a", text: "Never discount bundles" }, { id: "b", text: "Free shipping over 1000" }] }, previousValue: { items: [{ id: "a", text: "Never discount bundles" }] }, changedByUserId: "u2", changedAt: "2026-12-03T08:00:00Z" },
      { version: 1, value: { items: [{ id: "a", text: "Never discount bundles" }] }, previousValue: null, changedByUserId: "gone", changedAt: "2026-12-01T08:00:00Z" },
    ],
  }, { saved: { rules: 3 } });
  expect(calls).toHaveLength(0);
  const box = page.getByTestId("brain-history-rules");
  await box.getByRole("button", { name: "Show history of rules" }).click();
  const list = page.getByTestId("brain-history-list-rules");
  expect(calls).toEqual(["rules?20"]);
  await expect(list.locator("li[data-version]")).toHaveCount(3);
  const v3 = list.locator('[data-version="3"]');
  await expect(v3).toContainText("Mona Hassan");
  await expect(v3).toContainText("Rule changed: \"Never discount bundles or kits\"");
  await expect(v3).toContainText("Rule added: \"No weekend promos\"");
  await expect(v3).toContainText("Rule removed: \"Free shipping over 1000\"");
  // A member without a name is shown by email; someone no longer on the team is "A team member".
  await expect(list.locator('[data-version="2"]')).toContainText("sara@example.com");
  await expect(list.locator('[data-version="2"]')).toContainText("Rule added: \"Free shipping over 1000\"");
  await expect(list.locator('[data-version="1"]')).toContainText("A team member");
  await expect(list.locator('[data-version="1"]')).toContainText("First saved version.");
  await box.getByRole("button", { name: "Hide history of rules" }).click();
  await expect(list).toHaveCount(0);
});

test("goal changes read with their units and the store currency", async ({ page }) => {
  await open(page, { goals: [{ version: 2, value: { targetMarginPercent: 35, targetCostPerOrder: null, targetRoas: 3.5, monthlyRevenueTarget: 120000 }, previousValue: { targetMarginPercent: null, targetCostPerOrder: null, targetRoas: 3, monthlyRevenueTarget: null }, changedByUserId: "u1", changedAt: "2026-12-05T09:30:00Z" }] }, { saved: { goals: 2 } });
  await page.getByRole("button", { name: "Show history of goals" }).click();
  const v = page.getByTestId("brain-history-list-goals").locator('[data-version="2"]');
  await expect(v).toContainText("Target margin: not set → 35%");
  await expect(v).toContainText("Target ROAS: 3 → 3.5");
  await expect(v).toContainText("Monthly revenue target: not set → EGP 120,000");
});

test("a failed history read says so and retries; the rest of the Brain is unaffected", async ({ page }) => {
  let fail = true;
  await open(page, { notes: () => (fail ? { status: 500, json: { message: "Could not read the history", code: "INTERNAL" } } : { status: 200, json: { section: "NOTES", slug: "notes", versions: [{ version: 1, value: { items: [] }, previousValue: null, changedByUserId: "u1", changedAt: "2026-12-05T09:30:00Z" }] } }) }, { saved: { notes: 1 } });
  await page.getByRole("button", { name: "Show history of notes" }).click();
  const box = page.getByTestId("brain-history-notes");
  await expect(box.getByRole("alert")).toContainText("Could not read the history");
  await expect(page.getByTestId("brain-notes")).toBeVisible();
  fail = false;
  await box.getByRole("button", { name: "Try again" }).click();
  await expect(box).toContainText("First saved version.");
});

test("a role that cannot list members still gets the history, with people as a team member", async ({ page }) => {
  await open(page, { "ad-policy": [{ version: 2, value: { approvedClaims: ["Handmade", "Organic"], bannedWords: [] }, previousValue: { approvedClaims: ["Handmade"], bannedWords: ["cheap"] }, changedByUserId: "u1", changedAt: "2026-12-05T09:30:00Z" }] }, { saved: { "ad-policy": 2 }, members: { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } } });
  await page.getByRole("button", { name: "Show history of ad policy" }).click();
  const v = page.getByTestId("brain-history-list-ad-policy").locator('[data-version="2"]');
  await expect(v).toContainText("A team member");
  await expect(v).toContainText('Approved claim added: "Organic"');
  await expect(v).toContainText('Banned word removed: "cheap"');
});

test("the server's changedByName is used first, so a person who has left is still named", async ({ page }) => {
  await open(page, { notes: [{ version: 2, value: { items: [] }, previousValue: { items: [] }, changedByUserId: "gone", changedByName: "Sara Ali", changedAt: "2026-12-05T09:30:00Z" } as never] }, { saved: { notes: 2 } });
  await page.getByRole("button", { name: "Show history of notes" }).click();
  const v = page.getByTestId("brain-history-list-notes").locator('[data-version="2"]');
  await expect(v).toContainText("Sara Ali");
  await expect(v).not.toContainText("A team member");
});
