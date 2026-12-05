/* Setup snippets for each AI client. Metrico exposes one read-only MCP endpoint (Streamable HTTP with OAuth). */
export type AiClientId = "claude-ai" | "chatgpt" | "claude-code" | "cursor" | "codex";

export type AiClientSetup = { id: AiClientId; name: string; steps: string[]; configLabel: string | null; config: string | null; link?: { label: string; href: string } };

export function aiClientSetups(endpoint: string): AiClientSetup[] {
  return [
    { id: "claude-ai", name: "Claude.ai", steps: ["Open Settings, then Connectors.", "Add a custom connector and paste the Metrico address.", "Sign in and approve read-only access to your store."], configLabel: "Metrico address", config: endpoint, link: { label: "Open Claude connectors", href: "https://claude.ai/settings/connectors" } },
    { id: "chatgpt", name: "ChatGPT", steps: ["Open Settings, then Connectors, and add a custom connector.", "Paste the Metrico address.", "Sign in and approve read-only access."], configLabel: "Metrico address", config: endpoint, link: { label: "Open ChatGPT connectors", href: "https://chatgpt.com/plugins" } },
    { id: "claude-code", name: "Claude Code", steps: ["Run this command in your terminal.", "Start Claude Code and run /mcp to sign in."], configLabel: "Terminal command", config: `claude mcp add --transport http metrico ${endpoint}` },
    { id: "cursor", name: "Cursor", steps: ["Open Settings, then MCP, and add a server.", "Paste this into your mcp.json.", "Sign in when Cursor asks."], configLabel: "mcp.json", config: JSON.stringify({ mcpServers: { metrico: { url: endpoint } } }, null, 2) },
    { id: "codex", name: "Codex", steps: ["Add this to your Codex config file.", "Restart Codex and sign in when asked."], configLabel: "config.toml", config: `[mcp_servers.metrico]\nurl = "${endpoint}"` },
  ];
}
