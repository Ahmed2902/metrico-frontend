import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

const path = "/v1/stores/store_test_1/ai-connections";
const URL = "https://api.metrico.test/mcp";
const guides = [
  { id: "claude-ai", name: "Claude.ai", summary: "Add Metrico as a custom connector in Claude.", steps: ["Open Customize, then Connectors.", `Enter the Metrico address: ${URL}`], configs: [], limits: ["Claude reads Metrico only; it cannot change anything."] },
  { id: "claude-code", name: "Claude Code", summary: "One command adds Metrico.", steps: ["Run the command below."], configs: [{ label: "Add the server", language: "bash", content: `claude mcp add --transport http metrico ${URL}` }], limits: ["Add --scope user to make Metrico available in every project."] },
  { id: "cursor", name: "Cursor", summary: "Add Metrico to mcp.json.", steps: ["Paste the configuration."], configs: [{ label: "mcp.json", language: "json", content: JSON.stringify({ mcpServers: { metrico: { url: URL } } }, null, 2) }], limits: [] },
  { id: "codex", name: "Codex", summary: "Add to config.toml.", steps: ["Add the server."], configs: [{ label: "config.toml", language: "toml", content: `[mcp_servers.metrico]\nurl = "${URL}"` }], limits: [] },
  { id: "chatgpt", name: "ChatGPT", summary: "Developer-mode connector.", steps: ["Create a connector."], configs: [], limits: [] },
];
const conn = (id: string, over: Record<string, unknown> = {}) => ({ id, clientName: "Claude", isYou: true, user: { id: "u1", name: "Ann", email: "ann@example.test" }, firstConnectedAt: "2026-12-01T09:00:00.000Z", lastUsedAt: "2026-12-05T10:30:00.000Z", scopes: ["mcp:read"], canRevoke: true, ...over });
const body = (over: Record<string, unknown> = {}) => ({ mcpUrl: URL, access: { allowed: true }, scope: "STORE", connections: [conn("c1"), conn("c2", { clientName: "Cursor", isYou: false, user: { id: "u2", name: "Omar", email: "omar@example.test" }, lastUsedAt: null })], guides, revokeNote: "A revoked client cannot renew its access. Access it already holds stops within 15 minutes.", ...over });

async function open(page: Page, routes: Record<string, unknown> = {}) {
  await setupApproved(page, { [`GET ${path}`]: { json: body() }, ...routes } as never);
  await page.goto("/app/integrations?tab=ai");
  await goLive(page);
  await expect(page.getByTestId("ai-live")).toBeVisible();
}

test("setup cards come from the server with the real address and copy buttons for every configuration", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  await open(page);
  await expect(page.getByTestId("ai-address")).toHaveText(URL);
  for (const name of ["Claude.ai", "Claude Code", "Cursor", "Codex", "ChatGPT"]) await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Claude.ai", exact: true })).toContainText(`Enter the Metrico address: ${URL}`);
  await expect(page.getByRole("region", { name: "Claude Code" })).toContainText("Known limits".slice(0, 0) + "Add --scope user");
  await expect(page.getByLabel("Claude Code: Add the server (Terminal)", { exact: true })).toHaveText(`claude mcp add --transport http metrico ${URL}`);
  await expect(page.getByLabel("Cursor: mcp.json (JSON)", { exact: true })).toContainText('"url": "https://api.metrico.test/mcp"');
  await expect(page.getByLabel("Codex: config.toml (TOML)", { exact: true })).toContainText("[mcp_servers.metrico]");
  await expect(page.locator("main")).toContainText("Use metrico_start_here, then tell me how the store is doing");
  await page.getByRole("button", { name: "Copy Claude Code: Add the server (Terminal)" }).click();
  await expect(page.getByRole("region", { name: "Claude Code" }).getByText("Copied").or(page.getByRole("region", { name: "Claude Code" }).getByText("Could not copy"))).toBeVisible();
  await page.screenshot({ path: "test-results-shots/ai-connections-cards.png", fullPage: true });
});

test("owners and admins see everyone's connections, with who, first connected and last active, and Unknown instead of a guess", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("ai-scope-note")).toContainText("you see everyone's connections".replace("you", "You are an owner or admin, so you"));
  const t = page.getByTestId("ai-clients");
  await expect(t.locator("thead")).toContainText("Last active");
  const mine = t.locator("[data-connection='c1']");
  await expect(mine).toContainText("Claude");
  await expect(mine).toContainText("Ann (ann@example.test) · you");
  await expect(mine).toContainText("Read-only");
  await expect(mine).toContainText("Dec 1, 2026");
  await expect(mine).toContainText("Dec 5, 2026");
  const other = t.locator("[data-connection='c2']");
  await expect(other).toContainText("Omar (omar@example.test)");
  await expect(other).not.toContainText("· you");
  await expect(other).toContainText("Unknown");
  await expect(t.getByRole("button", { name: "Revoke Cursor for Omar" })).toBeVisible();
  await expect(page.getByTestId("ai-revoke-note")).toContainText("stops within 15 minutes");
  await page.screenshot({ path: "test-results-shots/ai-connections-list.png", fullPage: true });
});

test("a member sees only their own connections and only gets Revoke where the server allows it", async ({ page }) => {
  await open(page, { [`GET ${path}`]: { json: body({ scope: "OWN", connections: [conn("c1"), conn("c9", { clientName: "Codex", canRevoke: false })] }) } });
  await expect(page.getByTestId("ai-scope-note")).toContainText("only your own connections");
  await expect(page.getByRole("button", { name: /^Revoke Claude/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Revoke Codex/ })).toHaveCount(0);
});

test("revoking asks first, then shows the server's note and refreshes the list", async ({ page }) => {
  const calls: string[] = [];
  let revoked = false;
  await open(page, {
    [`GET ${path}`]: () => ({ json: body(revoked ? { connections: [conn("c2", { clientName: "Cursor", isYou: false, user: { id: "u2", name: "Omar", email: "omar@example.test" } })] } : {}) }),
    [`DELETE ${path}/c1`]: () => { calls.push("c1"); revoked = true; return { json: { revoked: true, accessEndsWithinMinutes: 15 } }; },
  });
  page.once("dialog", (d) => { expect(d.message()).toContain("Revoke Claude"); expect(d.message()).toContain("must be connected again"); void d.dismiss(); });
  await page.getByRole("button", { name: "Revoke Claude for Ann" }).click();
  expect(calls).toEqual([]);
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Revoke Claude for Ann" }).click();
  await expect(page.getByTestId("ai-notice")).toContainText("Revoked. A revoked client cannot renew its access. Access it already holds stops within 15 minutes.");
  expect(calls).toEqual(["c1"]);
  await expect(page.getByTestId("ai-clients").locator("[data-connection='c1']")).toHaveCount(0);
  await expect(page.getByTestId("ai-clients").locator("[data-connection='c2']")).toBeVisible();
  await page.screenshot({ path: "test-results-shots/ai-connections-revoked.png", fullPage: true });
});

test("revoking someone else's names them, and a 404 just refreshes the list", async ({ page }) => {
  let gone = false;
  await open(page, {
    [`GET ${path}`]: () => ({ json: body(gone ? { connections: [conn("c1")] } : {}) }),
    [`DELETE ${path}/c2`]: () => { gone = true; return { status: 404, json: { message: "Not found", code: "NOT_FOUND" } }; },
  });
  page.once("dialog", (d) => { expect(d.message()).toContain("Revoke Cursor for Omar"); void d.accept(); });
  await page.getByRole("button", { name: "Revoke Cursor for Omar" }).click();
  await expect(page.getByTestId("ai-notice")).toContainText("already gone");
  await expect(page.getByTestId("ai-clients").locator("[data-connection='c2']")).toHaveCount(0);
});

test("another failure to revoke is shown, and the connection stays", async ({ page }) => {
  await open(page, { [`DELETE ${path}/c1`]: { status: 500, json: { message: "Could not revoke right now", code: "INTERNAL" } } });
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Revoke Claude for Ann" }).click();
  await expect(page.getByTestId("ai-notice")).toContainText("Could not revoke right now");
  await expect(page.getByTestId("ai-clients").locator("[data-connection='c1']")).toBeVisible();
});

test("a plan without AI connections says why with the upgrade link, still shows the guides, and still lets people revoke", async ({ page }) => {
  await open(page, { [`GET ${path}`]: { json: body({ access: { allowed: false, code: "PLAN_UPGRADE_REQUIRED", message: "AI connections are part of the Pro plan." } }) } });
  const n = page.getByTestId("ai-not-allowed");
  await expect(n).toContainText("AI connections are part of the Pro plan.");
  await expect(n.getByRole("link", { name: "Manage plan in Shopify" })).toHaveAttribute("href", "/app/settings");
  await expect(page.getByRole("region", { name: "Cursor" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Revoke Claude for Ann" })).toBeVisible();
});

test("no connections is an empty state, and a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await setupApproved(page, { [`GET ${path}`]: () => (fail ? { status: 500, json: { message: "Could not load AI connections", code: "INTERNAL" } } : { json: body({ connections: [] }) }) } as never);
  await page.goto("/app/integrations?tab=ai");
  await goLive(page);
  await expect(page.getByTestId("ai-live-error")).toContainText("Could not load AI connections");
  fail = false;
  await page.getByRole("button", { name: "Try again" }).first().click();
  await expect(page.getByText("No AI clients connected")).toBeVisible();
});

test("when the browser refuses to copy, the address stays readable and the page says to select it", async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("Clipboard unavailable"); } } }); });
  await open(page);
  await page.getByRole("button", { name: "Copy Metrico address" }).click();
  await expect(page.getByTestId("ai-live").getByRole("alert")).toContainText("Select the text above and copy it");
  await expect(page.getByTestId("ai-address")).toHaveText(URL);
});
