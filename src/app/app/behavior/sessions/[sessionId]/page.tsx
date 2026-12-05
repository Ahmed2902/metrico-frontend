import {
  redirectWorkspace,
  type WorkspaceSearch,
} from "@/shared/lib/workspace-redirect";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: WorkspaceSearch;
}) {
  const { sessionId } = await params;
  return redirectWorkspace("/app/tracking", searchParams, { tab: "funnel", sessionId });
}
