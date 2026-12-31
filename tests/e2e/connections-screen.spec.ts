import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Connections on demo data follows the demo store for the ${scenario} store`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/integrations");
    await expect(page.getByRole("heading", { level: 1, name: "Connections" })).toBeVisible();
    // Demo data never mixes with the real store, and the page says which one this is.
    await expect(page.getByTestId("connections-demo-note")).toContainText("demo data");
    await expect(page.getByRole("navigation", { name: "Connection sections" }).getByRole("link", { name: "Data sources" })).toHaveAttribute("aria-current", "page");
    await page.getByLabel("Data shown").selectOption(scenario);
    // The courier and the gateways follow the demo store. What each source card says is in demo-account.spec.ts.
    const badge = (card: string) => page.getByTestId(card).locator(".mx-source-badges");
    await expect(badge("bosta-card")).toHaveText(scenario === "bosta" ? "Connected" : "Not connected");
    await expect(badge("gateway-paymob")).toHaveText(scenario === "bosta" ? "Connected" : "Not connected");
    await expect(badge("gateway-kashier")).toHaveText(scenario === "bosta" ? "Not connected" : "Connected");
    // Connecting is real, on real data only.
    if (scenario === "no-courier") await expect(page.getByTestId("bosta-card").getByRole("button", { name: "Connect", exact: true })).toBeDisabled();
    await expect(page.getByTestId("connections-demo-note")).toContainText("Real data");
  });

  test(`AI connections: setup cards, copyable config and a locked revoke for the ${scenario} store`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/integrations?tab=ai");
    await expect(page.getByRole("heading", { level: 1, name: "Connections" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Connect your AI assistant", exact: true })).toBeVisible();
    await expect(page.getByLabel("Connection address")).toHaveValue(/\/mcp$/);
    const ai = page.getByTestId("ai-connections");
    await expect(ai.getByTestId("preview-data-badge")).toBeVisible();
    for (const name of ["Claude.ai", "ChatGPT", "Claude Code", "Cursor", "Codex"]) await expect(ai.getByRole("region", { name, exact: true })).toBeVisible();
    await expect(ai.getByRole("region", { name: "Claude Code" })).toContainText("claude mcp add --transport http metrico");
    await expect(ai.getByLabel("Cursor: mcp.json")).toContainText('"mcpServers"');
    await expect(ai.getByLabel("Codex: config.toml")).toContainText("[mcp_servers.metrico]");
    await ai.getByRole("region", { name: "Claude Code" }).getByRole("button", { name: "Copy" }).click();
    await expect(ai.getByRole("region", { name: "Claude Code" }).getByRole("status")).toHaveText("Copied");
    await page.getByLabel("Data shown").selectOption(scenario);
    const clients = ai.getByTestId("ai-clients");
    await expect(clients.locator('[data-client="ai-claude"]')).toContainText("Last used");
    // A sample of what the assistant sees from the read-only money summary tool, with the demo store's own numbers.
    const sample = clients.locator('[data-client="ai-claude"]').getByTestId("ai-sample");
    await expect(sample).toContainText("metrico_get_money_summary");
    await expect(sample).toContainText("What did I really make this month?");
    await expect(sample.getByLabel("Answer, sample data")).toContainText("Net sales");
    // The same amount as Home shows.
    const kept = /You kept (EGP [\d,]+)\./.exec(await sample.innerText())?.[1];
    expect(kept).toBeTruthy();
    await page.goto("/app");
    await page.getByLabel("Data shown").selectOption(scenario);
    await expect(page.getByTestId("home-screen")).toContainText(kept!);
    await page.goto("/app/integrations?tab=ai");
    await page.getByLabel("Data shown").selectOption(scenario);
    if (scenario === "bosta") {
      await expect(clients.locator('[data-client="ai-codex"]')).toContainText("Never used");
      await expect(clients.getByRole("button", { name: "Revoke Cursor" })).toBeDisabled();
    }
    await expect(clients.getByRole("button", { name: "Revoke Claude.ai" })).toBeDisabled();
    await expect(clients.locator('[data-client="ai-claude"]')).toContainText("Demo data cannot be changed.");
  });
}

test("the old developer/mcp route redirects to AI connections and keeps request_id", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/developer/mcp?request_id=abc123");
  await expect(page).toHaveURL(/\/app\/integrations\?.*tab=ai/);
  await expect(page).toHaveURL(/request_id=abc123/);
  await expect(page.getByTestId("ai-connections")).toBeVisible();
});
