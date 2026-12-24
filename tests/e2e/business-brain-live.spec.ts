import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";
const KEYS: Record<string, string> = { "brand-voice": "BRAND_VOICE", goals: "GOALS", rules: "RULES", notes: "NOTES", seasonality: "SEASONALITY", competitors: "COMPETITORS", "ad-policy": "AD_POLICY", personas: "PERSONAS", "product-facts": "PRODUCT_FACTS" };
const EMPTY: Record<string, unknown> = {
  "brand-voice": { voice: "", tone: "" }, goals: { targetMarginPercent: null, targetCostPerOrder: null, targetRoas: null, monthlyRevenueTarget: null },
  rules: { items: [] }, notes: { items: [] }, seasonality: { items: [] }, competitors: { items: [] }, "ad-policy": { approvedClaims: [], bannedWords: [] }, personas: { items: [] }, "product-facts": { items: [] },
};

type Row = { value: unknown; version: number };
/** A tiny stand-in for the Business Brain API: one row per section, versions, and a 409 when the version is stale. */
function brainApi(initial: Record<string, Row> = {}, opts: { forbid?: boolean } = {}) {
  const rows: Record<string, Row> = { ...initial };
  const puts: { slug: string; body: { value: unknown; expectedVersion: number } }[] = [];
  const section = (slug: string) => ({ slug, value: rows[slug]?.value ?? EMPTY[slug], version: rows[slug]?.version ?? 0, updatedAt: rows[slug] ? "2026-12-05T09:30:00Z" : null, updatedByUserId: rows[slug] ? "user_2" : null });
  const overrides: Record<string, (r: import("@playwright/test").Request) => { status?: number; json: unknown }> = {
    [`GET ${scope}/business-brain`]: () => ({ json: { currencyCode: "EGP", sections: Object.fromEntries(Object.keys(KEYS).map((slug) => [KEYS[slug], section(slug)])) } }),
  };
  for (const slug of Object.keys(KEYS)) {
    overrides[`PUT ${scope}/business-brain/${slug}`] = (request) => {
      const body = request.postDataJSON() as { value: unknown; expectedVersion: number };
      puts.push({ slug, body });
      if (opts.forbid) return { status: 403, json: { message: "Only owners and admins can change the Business Brain.", code: "FORBIDDEN" } };
      const cur = rows[slug]?.version ?? 0;
      if (body.expectedVersion !== cur) return { status: 409, json: { message: "This section changed.", code: "BRAIN_VERSION_CONFLICT" } };
      const same = JSON.stringify(rows[slug]?.value ?? EMPTY[slug]) === JSON.stringify(body.value);
      if (!same) rows[slug] = { value: body.value, version: cur + 1 };
      return { json: { section: KEYS[slug], ...section(slug), changed: !same } };
    };
  }
  return { rows, puts, overrides };
}

async function openBrain(page: Page, api: ReturnType<typeof brainApi>, role = "OWNER") {
  await setupApproved(page, { ...api.overrides, "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } } });
  await page.goto("/app/brain");
  await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  await goLive(page);
  await expect(page.getByTestId("brain-live")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
}

test("the real Business Brain loads empty sections as not saved, saves with the version it loaded, and bumps the version", async ({ page }) => {
  const api = brainApi({ "brand-voice": { value: { voice: "Warm and direct", tone: "Friendly" }, version: 2 } });
  await openBrain(page, api);

  const voice = page.getByTestId("brain-brand-voice");
  await expect(voice).toContainText("Version 2");
  await expect(voice.getByLabel("Brand voice", { exact: true })).toHaveValue("Warm and direct");
  await expect(page.getByTestId("brain-goals")).toContainText("Not saved yet");

  await voice.getByLabel("Brand voice", { exact: true }).fill("Warm, direct, never pushy");
  await voice.getByRole("button", { name: "Save brand voice" }).click();
  await expect(voice).toContainText("Version 3");
  await expect(voice.getByRole("status")).toHaveText("Saved.");
  expect(api.puts).toEqual([{ slug: "brand-voice", body: { value: { voice: "Warm, direct, never pushy", tone: "Friendly" }, expectedVersion: 2 } }]);

  // Saving the same thing again changes nothing, and the page says so.
  await voice.getByRole("button", { name: "Save brand voice" }).click();
  await expect(voice.getByRole("status")).toContainText("Nothing changed");
  await expect(voice).toContainText("Version 3");
});

test("goals left empty are sent as no goal (null), never 0", async ({ page }) => {
  const api = brainApi();
  await openBrain(page, api);
  const goals = page.getByTestId("brain-goals");
  await goals.getByLabel("Target margin (%)", { exact: true }).fill("35");
  await goals.getByRole("button", { name: "Save goals" }).click();
  await expect(goals).toContainText("Version 1");
  expect(api.puts[0]).toEqual({ slug: "goals", body: { value: { targetMarginPercent: 35, targetCostPerOrder: null, targetRoas: null, monthlyRevenueTarget: null, maxDailyAdSpend: null, maxDailyAdSpendMeta: null, maxDailyAdSpendTiktok: null, maxDailyAdSpendGoogle: null, maxCampaignSpendSharePercent: null, minCashPosition: null, minContributionMarginPercent: null, maxRefusalRatePercent: null, adFundsWarningDays: null }, expectedVersion: 0 } });

  await goals.getByLabel("Target ROAS", { exact: true }).fill("-2");
  await goals.getByRole("button", { name: "Save goals" }).click();
  await expect(goals.getByRole("alert")).toContainText("Target ROAS must be a number");
  expect(api.puts).toHaveLength(1);
});

test("when someone else saved first the section reloads their version and asks the person to reapply", async ({ page }) => {
  const api = brainApi({ rules: { value: { items: [{ id: "r1", text: "Never discount bundles" }] }, version: 1 } });
  await openBrain(page, api);
  const rules = page.getByTestId("brain-rules");
  await expect(rules.getByLabel("Rule 1", { exact: true })).toHaveValue("Never discount bundles");

  // A teammate saves while this person is editing.
  api.rows.rules = { value: { items: [{ id: "r1", text: "Never discount bundles" }, { id: "r2", text: "No emojis" }] }, version: 2 };
  await rules.getByLabel("Rule 1", { exact: true }).fill("Never discount anything");
  await rules.getByRole("button", { name: "Save rules" }).click();

  await expect(rules.getByRole("status")).toContainText("Someone else changed this section");
  await expect(rules).toContainText("Version 2");
  await expect(rules.getByLabel("Rule 2", { exact: true })).toHaveValue("No emojis");
  await expect(rules.getByLabel("Rule 1", { exact: true })).toHaveValue("Never discount bundles");

  // Reapplying with the new version works.
  await rules.getByLabel("Rule 1", { exact: true }).fill("Never discount anything");
  await rules.getByRole("button", { name: "Save rules" }).click();
  await expect(rules).toContainText("Version 3");
  expect(api.puts.at(-1)?.body.expectedVersion).toBe(2);
});

test("notes show who wrote them and are sent back with their ids; a new note is added", async ({ page }) => {
  const api = brainApi({ notes: { value: { items: [{ id: "n1", text: "Eid is our biggest week", authorName: "Mona", authorUserId: "u9", createdAt: "2026-11-20T08:00:00Z" }] }, version: 1 } });
  await openBrain(page, api);
  const notes = page.getByTestId("brain-notes");
  await expect(notes.getByTestId("note-author-1")).toContainText("Mona");
  await notes.getByRole("button", { name: "Add note" }).click();
  await notes.getByLabel("Note 2", { exact: true }).fill("Free shipping over EGP 800");
  await notes.getByRole("button", { name: "Save notes" }).click();
  await expect(notes).toContainText("Version 2");
  expect(api.puts[0]?.body.value).toEqual({ items: [{ id: "n1", text: "Eid is our biggest week" }, { text: "Free shipping over EGP 800" }] });
});

test("a persona with an email or phone number is stopped before anything is sent", async ({ page }) => {
  const api = brainApi();
  await openBrain(page, api);
  const personas = page.getByTestId("brain-personas");
  await personas.getByRole("button", { name: "Add persona" }).click();
  await personas.getByLabel("Persona 1 name", { exact: true }).fill("Gift buyers");
  await personas.getByLabel("Persona 1 description", { exact: true }).fill("Write to sara@example.com about gifts");
  await personas.getByRole("button", { name: "Save personas" }).click();
  await expect(personas.getByRole("alert")).toContainText("Remove any email address or phone number");
  expect(api.puts).toHaveLength(0);

  await personas.getByLabel("Persona 1 description", { exact: true }).fill("Shops before holidays, 25 to 34");
  await personas.getByRole("button", { name: "Save personas" }).click();
  await expect(personas).toContainText("Version 1");
});

test("seasons and competitors explain bad input in plain words", async ({ page }) => {
  const api = brainApi();
  await openBrain(page, api);
  const seasons = page.getByTestId("brain-seasonality");
  await seasons.getByRole("button", { name: "Add season" }).click();
  await seasons.getByLabel("Season 1 name", { exact: true }).fill("Ramadan");
  await seasons.getByLabel("Season 1 start", { exact: true }).fill("2027-03-19");
  await seasons.getByLabel("Season 1 end", { exact: true }).fill("2027-02-18");
  await seasons.getByRole("button", { name: "Save seasonality" }).click();
  await expect(seasons.getByRole("alert")).toContainText("the end date must not be before the start date");
  expect(api.puts).toHaveLength(0);
});

test("members who are not owners or admins see the Brain read only", async ({ page }) => {
  const api = brainApi({ rules: { value: { items: [{ id: "r1", text: "No emojis" }] }, version: 1 } });
  await openBrain(page, api, "MEMBER");
  await expect(page.getByTestId("brain-readonly")).toBeVisible();
  await expect(page.getByLabel("Rule 1", { exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: /^Save / })).toHaveCount(0);
});

test("a 403 on save turns the page read only instead of failing quietly", async ({ page }) => {
  const api = brainApi({}, { forbid: true });
  await openBrain(page, api);
  const voice = page.getByTestId("brain-brand-voice");
  await voice.getByLabel("Brand voice", { exact: true }).fill("Warm");
  await voice.getByRole("button", { name: "Save brand voice" }).click();
  await expect(voice.getByRole("alert")).toContainText("Only owners and admins");
  await expect(page.getByTestId("brain-readonly")).toBeVisible();
});

test("the demo Business Brain still works without the live switch", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/brain");
  await expect(page.getByTestId("brain-tab")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toBeVisible();
});

test("guardrails are a group in the goals editor: empty is no limit (null), a limit is sent with the goals", async ({ page }) => {
  const api = brainApi();
  await openBrain(page, api);
  const goals = page.getByTestId("brain-goals");
  await expect(goals.getByTestId("guardrail-fields")).toBeVisible();
  await goals.getByLabel("Lowest contribution margin (%)", { exact: true }).fill("20");
  await goals.getByLabel("Most to spend on Meta in a day", { exact: true }).fill("500");
  await goals.getByLabel("Largest share of ad spend on one campaign (%)", { exact: true }).fill("40");
  await expect(goals).toContainText("It is not your bank balance");
  await goals.getByRole("button", { name: "Save goals" }).click();
  await expect(goals).toContainText("Version 1");
  expect((api.puts[0] as unknown as { body: { value: Record<string, unknown> } }).body.value).toMatchObject({ minContributionMarginPercent: 20, maxDailyAdSpendMeta: 500, maxCampaignSpendSharePercent: 40, minCashPosition: null, maxDailyAdSpendTiktok: null, maxDailyAdSpend: null, maxRefusalRatePercent: null, adFundsWarningDays: null });
  await goals.getByLabel("Highest refusal rate (%)", { exact: true }).fill("150");
  await goals.getByRole("button", { name: "Save goals" }).click();
  await expect(goals.getByRole("alert")).toContainText("Highest refusal rate (%) must be 100 or less");
});
