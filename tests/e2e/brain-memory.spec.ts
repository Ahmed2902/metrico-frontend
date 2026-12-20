import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* Memory on the Brain page: read and write, the AI-save switch, Result due, Add outcome, archive, delete, and a viewer sees nothing. */
const scope = "/v1/stores/store_test_1";
const entry = (id: string, over: Record<string, unknown> = {}) => ({ id, kind: "NOTE", title: `Note ${id}`, body: "Body text", source: "USER", sourceClient: null, related: null, occurredOn: "2026-12-01", followUpOn: null, archived: false, createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z", ...over });

async function open(page: Page, role = "OWNER", initial = [entry("a"), entry("d", { kind: "DECISION", title: "Raise price", followUpOn: "2020-01-01", occurredOn: "2026-12-05" }), entry("ai", { source: "AI", sourceClient: "Claude", title: "Saved by AI", occurredOn: "2026-12-10" })]) {
  const calls: { method: string; url: string; body: unknown }[] = [];
  let items = initial; let ai = false;
  const rec = (m: string) => (r: { url(): string; postDataJSON(): unknown }) => { let body: unknown = null; try { body = r.postDataJSON(); } catch { /* none */ } calls.push({ method: m, url: new URL(r.url()).pathname, body }); };
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ id: "store_test_1", name: "Metrico Test Store", myshopifyDomain: "stride-test-store.myshopify.com", currencyCode: "USD", ianaTimezone: "UTC", role, shopifyConnected: true }] } },
    [`GET ${scope}/memory`]: (r: { url(): string }) => { const u = new URL(r.url()); calls.push({ method: "GET", url: u.pathname + u.search, body: null }); return { json: { items: u.searchParams.get("includeArchived") === "true" ? items : items.filter((i) => !(i as { archived: boolean }).archived), total: items.length, aiWriteEnabled: ai } }; },
    [`POST ${scope}/memory`]: (r: { url(): string; postDataJSON(): Record<string, unknown> }) => { rec("POST")(r); const b = r.postDataJSON(); if (String(b.body).includes("@")) return { status: 422, json: { message: "This looks like an email address. Memory should not hold personal data.", code: "MEMORY_SENSITIVE_TEXT" } }; const n = entry("new", b); items = [n, ...items]; return { json: n }; },
    [`PATCH ${scope}/memory/a`]: (r: { url(): string; postDataJSON(): Record<string, unknown> }) => { rec("PATCH")(r); const b = r.postDataJSON(); items = items.map((i) => (i.id === "a" ? { ...i, ...b } : i)); return { json: items.find((i) => i.id === "a") }; },
    [`DELETE ${scope}/memory/ai`]: (r: { url(): string; postDataJSON(): unknown }) => { rec("DELETE")(r); items = items.filter((i) => i.id !== "ai"); return { json: {} }; },
    [`PUT ${scope}/feature-flags/memory-ai-write`]: (r: { url(): string; postDataJSON(): { enabled: boolean } }) => { rec("PUT")(r); ai = r.postDataJSON().enabled; return { json: { enabled: ai } }; },
  } as never);
  await page.goto("/app/brain?tab=memory");
  await goLive(page);
  return calls;
}

test("the timeline shows kind, who saved it, and Result due on a decision whose follow-up date has come", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { level: 1, name: "Memory" })).toBeVisible();
  await expect(page.getByTestId("memory-d")).toContainText("Result due");
  await expect(page.getByTestId("memory-a")).not.toContainText("Result due");
  await expect(page.getByTestId("memory-a").getByTestId("memory-source")).toHaveText("Saved by you");
  await expect(page.getByTestId("memory-ai").getByTestId("memory-source")).toHaveText("Saved by Claude");
  await expect(page.getByText("never changes Shopify or your ad accounts")).toBeVisible();
});

test("adding a memory posts it, and a sensitive-text refusal is shown inline", async ({ page }) => {
  const calls = await open(page);
  await page.getByRole("button", { name: "Add memory" }).click();
  await page.getByLabel("Title").fill("Supplier");
  await page.getByLabel("What to remember").fill("Write to me at a@b.com");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("memory-error")).toContainText("email address");
  await page.getByLabel("What to remember").fill("Lead time is 21 days");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("memory-new")).toContainText("Supplier");
  expect(calls.find((c) => c.method === "POST" && (c.body as { body: string }).body === "Lead time is 21 days")).toBeTruthy();
});

test("archive, delete with a confirm, the Archived toggle and the AI switch", async ({ page }) => {
  const calls = await open(page);
  page.on("dialog", (d) => void d.accept());
  await page.getByTestId("memory-a").getByRole("button", { name: "Archive" }).click();
  await expect(page.getByTestId("memory-a")).toHaveCount(0);
  expect(calls.some((c) => c.method === "PATCH" && (c.body as { archived?: boolean }).archived === true)).toBe(true);
  await page.getByLabel("Archived").check();
  await expect(page.getByTestId("memory-a").getByRole("button", { name: "Restore" })).toBeVisible();
  await page.getByTestId("memory-ai").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByTestId("memory-ai")).toHaveCount(0);
  await page.getByRole("switch", { name: "Let my AI save to memory" }).click();
  await expect(page.getByRole("switch", { name: "Let my AI save to memory" })).toHaveAttribute("aria-checked", "true");
  expect(calls.some((c) => c.method === "PUT" && (c.body as { enabled: boolean }).enabled === true)).toBe(true);
});

test("Add outcome on a decision opens an outcome form that names the decision", async ({ page }) => {
  await open(page);
  await page.getByTestId("memory-d").getByRole("button", { name: "Add outcome" }).click();
  await expect(page.getByLabel("Kind", { exact: true })).toHaveValue("OUTCOME");
  await expect(page.getByLabel("What to remember")).toHaveValue(/Raise price/);
});

test("an admin can write but cannot flip the AI switch; a viewer gets Not available for your role", async ({ page }) => {
  await open(page, "ADMIN");
  await expect(page.getByRole("button", { name: "Add memory" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "Let my AI save to memory" })).toBeDisabled();
});

test("a viewer sees Not available for your role", async ({ page }) => {
  await open(page, "VIEWER");
  await expect(page.getByTestId("restricted-state").first()).toContainText("Not available for your role");
});
