import { PageHeader } from "@/shared/components/ui/PageHeader";
import { apiBaseUrl } from "@/shared/lib/api-url";

const tools = [
  "Store and commerce performance reads",
  "Advertising performance reads",
  "Product × Ads intelligence",
  "Recommendations and findings",
  "Inventory and data-health context",
];

export default function McpDeveloperPage() {
  const endpoint = `${apiBaseUrl()}/mcp`;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Developer"
        title="MCP access"
        description="Connect supported AI clients to Stride's read-only Model Context Protocol server. MCP is intentionally separated from merchant data-source connections."
      />

      <section className="developer-grid" aria-label="MCP developer settings">
        <article className="developer-card developer-card-wide">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] opacity-60">Remote server</span>
          <h2 className="mt-2">Stride MCP endpoint</h2>
          <p>Use this HTTPS endpoint when configuring ChatGPT, Claude, or another compatible remote MCP client.</p>
          <div className="developer-endpoint">
            <code>{endpoint}</code>
            <span className="status-badge">READ ONLY</span>
          </div>
        </article>

        <article className="developer-card">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] opacity-60">Access model</span>
          <h2 className="mt-2">Store-scoped OAuth</h2>
          <p>The connected store is derived from the OAuth token rather than accepted from tool input.</p>
          <ul className="developer-list">
            <li>Read-only scope.</li>
            <li>Store membership is revalidated on every request.</li>
            <li>Revoked membership stops access immediately.</li>
            <li>No ad or commerce mutations are exposed.</li>
          </ul>
        </article>

        <article className="developer-card">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] opacity-60">Available context</span>
          <h2 className="mt-2">What clients can inspect</h2>
          <p>MCP exposes the same normalized read layer used by the Stride workspace.</p>
          <ul className="developer-list">
            {tools.map((tool) => <li key={tool}>{tool}</li>)}
          </ul>
        </article>

        <article className="developer-card developer-card-wide">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] opacity-60">Setup</span>
          <h2 className="mt-2">Connect an MCP client</h2>
          <ol className="developer-list">
            <li>Open the remote MCP / custom connector settings in your client.</li>
            <li>Use the Stride MCP endpoint shown above.</li>
            <li>Complete OAuth and choose the Stride store you are authorized to access.</li>
            <li>Confirm the client reports Stride tools as available before starting analysis.</li>
          </ol>
        </article>
      </section>
    </div>
  );
}
