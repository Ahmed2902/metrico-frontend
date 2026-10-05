import { McpConsent } from '@/modules/mcp/McpConsent';
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { apiBaseUrl } from "@/shared/lib/api-url";

const tools = [
  "Store and commerce performance reads",
  "Advertising performance reads",
  "Product × Ads intelligence",
  "Recommendations and findings",
  "Inventory and data-health context",
];

export default async function McpDeveloperPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const requestId = typeof params.request_id === 'string' ? params.request_id : '';
  const endpoint = `${apiBaseUrl()}/mcp`;

  return (
    <div className="feature-page developer-page">
      <PageHeader
        eyebrow="Developer"
        title="MCP access"
        description="Connect supported AI clients to Metrico's read-only Model Context Protocol server without exposing merchant write operations."
      />

      <section className="developer-hero" aria-label="MCP endpoint">
        <div>
          <span>Remote server</span>
          <h2>Metrico MCP endpoint</h2>
          <p>Use this HTTPS endpoint when configuring a compatible remote MCP client.</p>
        </div>
        <StatusBadge status="READ ONLY" tone="good" />
        <code className="developer-endpoint-value">{endpoint}</code>
      </section>

      <McpConsent initialRequestId={requestId} />
      <section className="developer-grid" aria-label="MCP developer settings">
        <article className="developer-card">
          <span>Access model</span>
          <h2>Store-scoped OAuth</h2>
          <p>The connected store is derived from the OAuth token rather than accepted from tool input.</p>
          <ul className="developer-list">
            <li>Read-only scope.</li>
            <li>Store membership is revalidated on every request.</li>
            <li>Revoked membership stops access immediately.</li>
            <li>No ad or commerce mutations are exposed.</li>
          </ul>
        </article>

        <article className="developer-card">
          <span>Available context</span>
          <h2>What clients can inspect</h2>
          <p>MCP exposes the same normalized read layer used by the Metrico workspace.</p>
          <ul className="developer-list">
            {tools.map((tool) => <li key={tool}>{tool}</li>)}
          </ul>
        </article>

        <article className="developer-card developer-card-wide">
          <span>Setup</span>
          <h2>Connect an MCP client</h2>
          <ol className="developer-list developer-steps">
            <li><b>1</b><div><strong>Open remote MCP settings</strong><p>Use your MCP client&apos;s remote MCP or custom connector configuration.</p></div></li>
            <li><b>2</b><div><strong>Add the Metrico endpoint</strong><p>Paste the server URL shown above without adding a store ID.</p></div></li>
            <li><b>3</b><div><strong>Complete OAuth</strong><p>Authorize the Metrico store your account is allowed to access.</p></div></li>
            <li><b>4</b><div><strong>Verify tools</strong><p>Confirm the client reports Metrico read tools as available before analysis.</p></div></li>
          </ol>
        </article>
      </section>
    </div>
  );
}
