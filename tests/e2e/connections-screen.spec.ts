import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Connections on demo data shows the demo status and no real connection cards for the ${scenario} store`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/integrations");
    await expect(page.getByRole("heading", { level: 1, name: "Connections" })).toBeVisible();
    // Demo data never mixes with the real store: the real connection cards are not shown, and the page says so.
    await expect(page.getByTestId("connections-demo-note")).toContainText("demo data");
    await expect(page.getByTestId("bosta-card")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Connection sections" }).getByRole("link", { name: "Data sources" })).toHaveAttribute("aria-current", "page");
    const status = page.getByTestId("source-status");
    await expect(status.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);
    for (const source of ["Shopify", "Meta Ads", "Google Ads (Beta)", "TikTok Ads", "Bosta", "Paymob", "Kashier"]) await expect(status.getByRole("rowheader", { name: new RegExp(`^${source.replace(/[()]/g, "\\$&")}`) })).toBeVisible();
    await expect(status.locator('tr[data-source="bosta"]')).toContainText("Unverified");
    for (const gateway of ["paymob", "kashier"]) await expect(status.locator(`tr[data-source="${gateway}"]`)).toContainText("Unverified");
    await expect(status.locator('tr[data-source="kashier"]')).toContainText("Not connected");
    await expect(status.locator('tr[data-source="paymob"]')).toContainText(scenario === "bosta" ? "Connected" : "Not connected");
    await expect(status).toContainText("Bosta, Paymob and Kashier are shown as reported and marked Unverified");
    await expect(status).not.toContainText("Bosta is the only courier");
    if (scenario === "bosta") {
      await expect(status.locator('tr[data-source="bosta"]')).toContainText("Connected");
      await expect(status.locator('tr[data-source="tiktok"]')).toContainText("Needs attention");
    } else {
      // No fake connect button on demo data: connecting is real, on real data only.
      await expect(status.getByRole("button", { name: "Connect Bosta" })).toHaveCount(0);
      await expect(page.getByTestId("connections-demo-note")).toContainText("Real data");
      await expect(status.locator('tr[data-source="bosta"]')).toContainText("Not connected");
    }
  });

  test(`AI connections: setup cards, copyable config and revoke for the ${scenario} store`, async ({ page }) => {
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
    // A sample of what the assistant sees from the read-only money summary tool, with the demo's own numbers.
    const sample = clients.locator('[data-client="ai-claude"]').getByTestId("ai-sample");
    await expect(sample).toContainText("metrico_get_money_summary");
    await expect(sample).toContainText("What did I really make last week, after ads?");
    await expect(sample.getByLabel("Answer, sample data")).toContainText("Net revenue");
    if (scenario === "bosta") await expect(sample).toContainText("Paymob, Unverified");
    if (scenario === "bosta") {
      await expect(clients.locator('[data-client="ai-codex"]')).toContainText("Never used");
      await clients.getByRole("button", { name: "Revoke Cursor" }).click();
      await expect(clients.locator('[data-client="ai-cursor"]')).toHaveCount(0);
    }
    await clients.getByRole("button", { name: "Revoke Claude.ai" }).click();
    await expect(clients.locator('[data-client="ai-claude"]')).toHaveCount(0);
  });
}

test("the old developer/mcp route redirects to AI connections and keeps request_id", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/developer/mcp?request_id=abc123");
  await expect(page).toHaveURL(/\/app\/integrations\?.*tab=ai/);
  await expect(page).toHaveURL(/request_id=abc123/);
  await expect(page.getByTestId("ai-connections")).toBeVisible();
});
