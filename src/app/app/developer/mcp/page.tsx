import { McpConsent } from "@/modules/mcp/McpConsent";
import { McpConnections } from "@/modules/mcp/McpConnections";
import { WorkspacePage } from "@/shared/components/merchant/Workspace";
import { apiBaseUrl } from "@/shared/lib/api-url";

export default async function McpDeveloperPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const requestId =
    typeof params.request_id === "string" ? params.request_id : "";
  const endpoint = `${apiBaseUrl()}/mcp`;
  return (
    <WorkspacePage
      title="Connect your AI assistant"
      description="Ask questions using your store’s Metrico reports."
    >
      <McpConnections endpoint={endpoint} />
      <McpConsent initialRequestId={requestId} />
    </WorkspacePage>
  );
}
