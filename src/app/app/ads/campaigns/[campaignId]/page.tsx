import {
  redirectWorkspace,
  type WorkspaceSearch,
} from "@/shared/lib/workspace-redirect";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ campaignId: string }>;
  searchParams: WorkspaceSearch;
}) {
  const value = await params;
  return redirectWorkspace("/app/ads", searchParams, {
    tab: "campaigns",
    campaignId: value.campaignId,
  });
}
