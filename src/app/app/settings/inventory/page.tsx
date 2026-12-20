import {
  redirectWorkspace,
  type WorkspaceSearch,
} from "@/shared/lib/workspace-redirect";
export default async function Page({
  searchParams,
}: {
  searchParams: WorkspaceSearch;
}) {
  return redirectWorkspace("/app/business", searchParams, { tab: "products", view: "inventory" });
}
