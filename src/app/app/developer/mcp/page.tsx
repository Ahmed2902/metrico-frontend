import {
  redirectWorkspace,
  type WorkspaceSearch,
} from "@/shared/lib/workspace-redirect";
export default async function Page({
  searchParams,
}: {
  searchParams: WorkspaceSearch;
}) {
  // request_id and every other parameter are carried over, so MCP sign-in links keep working.
  return redirectWorkspace("/app/integrations", searchParams, { tab: "ai" });
}
