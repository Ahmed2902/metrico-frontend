import {
  redirectWorkspace,
  type WorkspaceSearch,
} from "@/shared/lib/workspace-redirect";
export default async function Page({
  searchParams,
}: {
  searchParams: WorkspaceSearch;
}) {
  return redirectWorkspace("/app/ads/campaigns", searchParams);
}
