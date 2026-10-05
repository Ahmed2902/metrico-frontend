import { McpConsent } from "@/modules/mcp/McpConsent";
import { McpConnections } from "@/modules/mcp/McpConnections";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { apiBaseUrl } from "@/shared/lib/api-url";

export default async function McpDeveloperPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const requestId = typeof params.request_id === "string" ? params.request_id : "";
  const endpoint = `${apiBaseUrl()}/mcp`;
  return (
    <div className="feature-page developer-page">
      <PageHeader eyebrow="AI assistants" title="Connect your AI assistant"
        description="Ask ChatGPT or Claude about your campaigns, products and store performance using the data you’ve connected to Metrico."
        actions={<StatusBadge status="READ ONLY" tone="good" />} />
      <McpConnections endpoint={endpoint} />
      <McpConsent initialRequestId={requestId} />
      <section className="developer-grid" aria-label="What your assistant can do">
        <article className="developer-card">
          <h2>Questions you can ask</h2>
          <ul className="developer-list"><li>Which products need attention this week?</li><li>What changed in my campaigns?</li><li>Which products are running low on stock?</li><li>Why did Metrico recommend reviewing this campaign?</li></ul>
        </article>
        <article className="developer-card">
          <h2>You stay in control</h2>
          <p>Your assistant can read the same business views your Metrico plan allows for this store. It cannot change campaigns, stock, billing or connection settings.</p>
          <p>Remove the connector in your assistant’s settings when you no longer want to use it. Store access is checked every time it requests information.</p>
        </article>
      </section>
    </div>
  );
}
